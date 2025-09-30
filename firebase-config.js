// Firebase Configuration
// Replace this with your actual Firebase config from the Firebase Console

const firebaseConfig = {
  apiKey: "AIzaSyDXwzxcmz-gNJv4AzJ3bMlw-BMrh1cZxIY",
  authDomain: "p1-farm-diary-7a62c.firebaseapp.com",
  projectId: "p1-farm-diary-7a62c",
  storageBucket: "p1-farm-diary-7a62c.firebasestorage.app",
  messagingSenderId: "898009270429",
  appId: "1:898009270429:web:d47a9fd6e19cfee250ac74",
  measurementId: "G-DHS2DWEJJN"
};

// Firestore settings
const firestoreSettings = {
  // Enable offline persistence
  enableOfflineSupersistence: true,
  // Sync settings
  syncOnAuth: true,
  syncInterval: 30000, // 30 seconds
  // Collection names
  collections: {
    users: 'users',
    fields: 'fields', 
    areas: 'areas',
    cropInstances: 'cropInstances',
    taskOccurrences: 'taskOccurrences',
    logs: 'logs',
    photos: 'photos',
    notes: 'notes',
    settings: 'settings',
    weatherEvents: 'weatherEvents'
  }
};

// Export the config for use in other modules
export { firebaseConfig, firestoreSettings };
