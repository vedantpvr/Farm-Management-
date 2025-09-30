// Authentication Guard Service
// This module provides authentication protection for pages

class AuthGuard {
  constructor() {
    this.authService = null;
    this.isInitialized = false;
    this.callbacks = [];
  }

  // Initialize the auth guard with Firebase auth service
  async init() {
    try {
      const authModule = await import('./auth.js');
      this.authService = authModule.default;
      
      // Wait for the auth service to initialize
      const initialized = await this.authService.initialize();
      
      this.isInitialized = true;
      
      if (initialized) {
        // Set up auth state listener only if Firebase is available
        await this.authService.addAuthStateListener((user) => {
          this.handleAuthStateChange(user);
        });
        console.log('AuthGuard initialized successfully with Firebase');
      } else {
        console.log('AuthGuard initialized in demo mode');
        // In demo mode, simulate having a user
        setTimeout(() => this.handleAuthStateChange({ demo: true }), 100);
      }
      
      return initialized;
    } catch (error) {
      console.warn('Firebase Auth not available, running in demo mode:', error);
      this.isInitialized = true;
      // In demo mode, simulate having a user
      setTimeout(() => this.handleAuthStateChange({ demo: true }), 100);
      return false;
    }
  }

  // Handle authentication state changes
  handleAuthStateChange(user) {
    this.callbacks.forEach(callback => callback(user));
  }

  // Add callback for auth state changes
  onAuthStateChange(callback) {
    this.callbacks.push(callback);
    return () => {
      const index = this.callbacks.indexOf(callback);
      if (index > -1) this.callbacks.splice(index, 1);
    };
  }

  // Protect a page - redirect to auth if not authenticated
  async protectPage(options = {}) {
    const {
      redirectUrl = 'auth.html',
      allowDemo = true,
      onAuthenticated = null,
      onUnauthenticated = null
    } = options;

    if (!this.isInitialized) {
      await this.init();
    }

    return new Promise((resolve) => {
      const unsubscribe = this.onAuthStateChange((user) => {
        if (user) {
          // User is authenticated (or in demo mode)
          if (onAuthenticated) onAuthenticated(user);
          unsubscribe();
          resolve({ authenticated: true, user });
        } else {
          // User is not authenticated
          if (allowDemo) {
            // Show option to continue in demo mode or sign in
            this.showDemoModeOption(redirectUrl, onUnauthenticated);
          } else {
            // Force redirect to auth page
            if (onUnauthenticated) onUnauthenticated();
            window.location.href = redirectUrl;
          }
          unsubscribe();
          resolve({ authenticated: false, user: null });
        }
      });
    });
  }

  // Show demo mode option
  showDemoModeOption(authUrl, onUnauthenticated) {
    // Check if user has explicitly chosen demo mode
    const demoMode = localStorage.getItem('app:demoMode');
    if (demoMode === 'true') {
      // User already chose demo mode, continue
      return;
    }

    // Check if this is the first visit
    const hasSeenAuthPrompt = localStorage.getItem('app:hasSeenAuthPrompt');
    if (!hasSeenAuthPrompt) {
      // First visit - show the choice
      this.showAuthChoiceModal(authUrl);
      localStorage.setItem('app:hasSeenAuthPrompt', 'true');
    }
  }

  // Show modal for auth choice
  showAuthChoiceModal(authUrl) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
    modal.innerHTML = `
      <div class="bg-white rounded-lg p-6 max-w-md mx-4 shadow-xl">
        <div class="text-center mb-6">
          <div class="mx-auto h-12 w-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
            <svg class="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
            </svg>
          </div>
          <h3 class="text-lg font-medium text-gray-900 mb-2">Welcome to Farm Diary</h3>
          <p class="text-sm text-gray-500">Choose how you'd like to use the app</p>
        </div>
        
        <div class="space-y-3">
          <button id="signInBtn" class="w-full bg-green-500 hover:bg-green-600 text-white px-4 py-3 rounded-lg font-medium transition-colors duration-200">
            Sign In / Create Account
          </button>
          <button id="demoBtn" class="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-3 rounded-lg font-medium transition-colors duration-200">
            Try Demo Mode
          </button>
        </div>
        
        <p class="mt-4 text-xs text-gray-400 text-center">
          Demo mode uses sample data. Sign in to save your real farm data.
        </p>
      </div>
    `;

    document.body.appendChild(modal);

    // Handle sign in button
    modal.querySelector('#signInBtn').addEventListener('click', () => {
      window.location.href = authUrl;
    });

    // Handle demo button
    modal.querySelector('#demoBtn').addEventListener('click', () => {
      localStorage.setItem('app:demoMode', 'true');
      modal.remove();
      // Continue with demo mode
    });
  }

  // Check if running in demo mode
  isDemoMode() {
    return localStorage.getItem('app:demoMode') === 'true';
  }

  // Exit demo mode
  exitDemoMode() {
    localStorage.removeItem('app:demoMode');
    localStorage.removeItem('app:hasSeenAuthPrompt');
    window.location.href = 'auth.html';
  }

  // Get current authentication status
  getAuthStatus() {
    if (this.isDemoMode()) {
      return { authenticated: true, demo: true, user: { demo: true, displayName: 'Demo User' } };
    }
    
    if (this.authService && this.authService.isAuthenticated()) {
      return { authenticated: true, demo: false, user: this.authService.getCurrentUser() };
    }
    
    return { authenticated: false, demo: false, user: null };
  }
}

// Create and export singleton instance
const authGuard = new AuthGuard();
export default authGuard;