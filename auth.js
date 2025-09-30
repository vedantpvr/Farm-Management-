// Firebase Authentication Service
// This version uses Firebase CDN for browser compatibility

class FirebaseAuthService {
  constructor() {
    this.app = null;
    this.auth = null;
    this.currentUser = null;
    this.authStateListeners = [];
    this.isInitialized = false;
    this.initializationPromise = null;
    
    // Don't initialize immediately - wait for explicit call
  }

  // Wait for Firebase to be available
  waitForFirebase() {
    return new Promise((resolve) => {
      if (typeof firebase !== 'undefined') {
        resolve(true);
        return;
      }
      
      // Check every 100ms for Firebase to be available
      const checkFirebase = setInterval(() => {
        if (typeof firebase !== 'undefined') {
          clearInterval(checkFirebase);
          resolve(true);
        }
      }, 100);
      
      // Timeout after 10 seconds
      setTimeout(() => {
        clearInterval(checkFirebase);
        console.error('Firebase not loaded. Make sure to include Firebase scripts in your HTML.');
        resolve(false);
      }, 10000);
    });
  }

  // Initialize Firebase
  async initialize() {
    // If already initialized or in process, return the existing promise
    if (this.isInitialized) {
      return true;
    }
    
    if (this.initializationPromise) {
      return this.initializationPromise;
    }
    
    this.initializationPromise = this._doInitialize();
    return this.initializationPromise;
  }
  
  async _doInitialize() {
    try {
      // Wait for Firebase to be loaded from CDN
      const firebaseLoaded = await this.waitForFirebase();
      if (!firebaseLoaded) {
        return false;
      }

      // Import config
      const configModule = await import('./firebase-config.js');
      const firebaseConfig = configModule.firebaseConfig;

      // Initialize Firebase only if an app isn't already initialized.
      if (!firebase.apps || !firebase.apps.length) {
        this.app = firebase.initializeApp(firebaseConfig);
        console.log('Firebase app created by Auth service');
      } else {
        this.app = firebase.app();
        console.log('Reusing existing Firebase app in Auth service');
      }
      this.auth = firebase.auth();
      
      // Set up auth state listener
      this.setupAuthStateListener();
      
      this.isInitialized = true;
      console.log('Firebase Auth Service initialized');
      return true;
    } catch (error) {
      console.error('Firebase initialization failed:', error);
      return false;
    }
  }

  // Set up authentication state listener
  setupAuthStateListener() {
    if (!this.auth) return;
    
    this.auth.onAuthStateChanged((user) => {
      this.currentUser = user;
      
      // Store user info in localStorage for compatibility with existing system
      if (user) {
        const userData = {
          uid: user.uid,
          id: user.uid, // For compatibility with existing UserUtils
          email: user.email,
          firstName: user.displayName ? user.displayName.split(' ')[0] : '',
          lastName: user.displayName ? user.displayName.split(' ').slice(1).join(' ') : '',
          role: 'farmer', // Default role for new users
          createdAt: user.metadata.creationTime,
          lastSignInTime: user.metadata.lastSignInTime,
          photoURL: user.photoURL
        };
        
        // Store current user ID
        localStorage.setItem('localDB:currentUserId', user.uid);
        localStorage.setItem('app:currentUserId', user.uid);
        
        // Store user in users collection for compatibility
        this.updateUsersCollection(userData);
        
        console.log('User signed in:', userData);
      } else {
        // Clear user data
        localStorage.removeItem('localDB:currentUserId');
        localStorage.removeItem('app:currentUserId');
        console.log('User signed out');
      }
      
      // Notify listeners
      this.authStateListeners.forEach(callback => callback(user));
    });
  }

  // Update the users collection in localStorage for compatibility
  updateUsersCollection(userData) {
    try {
      const usersKey = 'localDB:users';
      const existingUsers = JSON.parse(localStorage.getItem(usersKey) || '[]');
      
      // Remove existing user with same ID
      const filteredUsers = existingUsers.filter(u => u.id !== userData.id && u.uid !== userData.uid);
      
      // Add updated user
      filteredUsers.push(userData);
      
      localStorage.setItem(usersKey, JSON.stringify(filteredUsers));
    } catch (error) {
      console.error('Error updating users collection:', error);
    }
  }

  // Sign up new user
  async signUp(email, password, firstName = '', lastName = '') {
    try {
      // Ensure Firebase is initialized
      await this.initialize();
      
      if (!this.auth) {
        throw new Error('Firebase Auth not initialized');
      }
      
      const userCredential = await this.auth.createUserWithEmailAndPassword(email, password);
      const user = userCredential.user;
      
      // Update user profile with name
      if (firstName || lastName) {
        await user.updateProfile({
          displayName: `${firstName} ${lastName}`.trim()
        });
      }
      
      return {
        success: true,
        user: user,
        message: 'Account created successfully!'
      };
    } catch (error) {
      console.error('Sign up error:', error);
      return {
        success: false,
        error: error,
        message: this.getErrorMessage(error.code)
      };
    }
  }

  // Sign in existing user
  async signIn(email, password) {
    try {
      // Ensure Firebase is initialized
      await this.initialize();
      
      if (!this.auth) {
        throw new Error('Firebase Auth not initialized');
      }
      
      const userCredential = await this.auth.signInWithEmailAndPassword(email, password);
      return {
        success: true,
        user: userCredential.user,
        message: 'Signed in successfully!'
      };
    } catch (error) {
      console.error('Sign in error:', error);
      return {
        success: false,
        error: error,
        message: this.getErrorMessage(error.code)
      };
    }
  }

  // Sign out current user
  async signOut() {
    try {
      // Ensure Firebase is initialized
      await this.initialize();
      
      if (!this.auth) {
        throw new Error('Firebase Auth not initialized');
      }
      
      await this.auth.signOut();
      return {
        success: true,
        message: 'Signed out successfully!'
      };
    } catch (error) {
      console.error('Sign out error:', error);
      return {
        success: false,
        error: error,
        message: 'Error signing out'
      };
    }
  }

  // Get current user
  getCurrentUser() {
    return this.currentUser;
  }

  // Check if user is authenticated
  isAuthenticated() {
    return this.currentUser !== null;
  }

  // Add authentication state listener
  async addAuthStateListener(callback) {
    // Ensure Firebase is initialized
    await this.initialize();
    
    this.authStateListeners.push(callback);
    
    // Immediately call with current state
    callback(this.currentUser);
    
    // Return unsubscribe function
    return () => {
      const index = this.authStateListeners.indexOf(callback);
      if (index > -1) {
        this.authStateListeners.splice(index, 1);
      }
    };
  }

  // Get user-friendly error messages
  getErrorMessage(errorCode) {
    const errorMessages = {
      'auth/email-already-in-use': 'This email is already registered. Please sign in instead.',
      'auth/weak-password': 'Password should be at least 6 characters long.',
      'auth/invalid-email': 'Please enter a valid email address.',
      'auth/user-not-found': 'No account found with this email address.',
      'auth/wrong-password': 'Incorrect password. Please try again.',
      'auth/invalid-credential': 'Invalid email or password. Please check and try again.',
      'auth/too-many-requests': 'Too many failed attempts. Please try again later.',
      'auth/network-request-failed': 'Network error. Please check your internet connection.',
      'auth/operation-not-allowed': 'Email/password sign-in is not enabled.',
      'default': 'An unexpected error occurred. Please try again.'
    };

    return errorMessages[errorCode] || errorMessages['default'];
  }

  // Update user profile
  async updateUserProfile(updates) {
    try {
      if (!this.currentUser) {
        throw new Error('No user signed in');
      }

      await this.currentUser.updateProfile(updates);
      
      // Update localStorage data
      if (updates.displayName) {
        const [firstName, ...lastNameParts] = updates.displayName.split(' ');
        const userData = {
          uid: this.currentUser.uid,
          id: this.currentUser.uid,
          email: this.currentUser.email,
          firstName: firstName || '',
          lastName: lastNameParts.join(' ') || '',
          role: 'farmer',
          photoURL: updates.photoURL || this.currentUser.photoURL
        };
        this.updateUsersCollection(userData);
      }

      return { success: true, message: 'Profile updated successfully!' };
    } catch (error) {
      console.error('Profile update error:', error);
      return { success: false, error: error, message: 'Failed to update profile' };
    }
  }
}

// Create and export a single instance
const authService = new FirebaseAuthService();

// Make it available globally for compatibility with existing UserUtils
window.Auth = {
  getCurrentUser: () => authService.getCurrentUser(),
  signOut: () => authService.signOut(),
  signIn: (email, password) => authService.signIn(email, password),
  signUp: (email, password, firstName, lastName) => authService.signUp(email, password, firstName, lastName),
  isAuthenticated: () => authService.isAuthenticated(),
  addAuthStateListener: (callback) => authService.addAuthStateListener(callback),
  updateUserProfile: (updates) => authService.updateUserProfile(updates),
  initialize: () => authService.initialize()
};

export default authService;