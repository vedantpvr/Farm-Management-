// Data Sync Utilities
// Helper functions to sync data between localStorage and Firestore

class DataSyncUtils {
  constructor() {
    this.authService = null;
  }

  // Initialize with services
  initialize(authService) {
    // Accept authService for user checks; operate local-only (localStorage)
    this.authService = authService;
  }

  // Enhanced localStorage setter that also syncs to Firestore
  async setItem(key, value, options = {}) {
    try {
      // Always save to localStorage first (offline-first approach)
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      
      // Local-only: no cloud sync. Data stored in localStorage is authoritative.
      
      return { success: true };
    } catch (error) {
      console.error('Error in setItem:', error);
      return { success: false, error: error.message };
    }
  }

  // Enhanced localStorage getter that can fallback to Firestore
  async getItem(key, options = {}) {
    try {
      // Try localStorage first
      let value = localStorage.getItem(key);
      // Local-only: do not attempt remote fallback
      
      return value;
    } catch (error) {
      console.error('Error in getItem:', error);
      return null;
    }
  }

  // Get Firestore collection name from localStorage key
  getCollectionFromKey(key) {
    const keyMappings = {
      'localDB:users': 'users',
      'localDB:fields': 'fields',
      'localDB:areas': 'areas',
      'localDB:cropInstances': 'cropInstances',
      'localDB:taskOccurrences': 'taskOccurrences',
      'localDB:logs': 'logs',
      'localDB:photos': 'photos',
      'localDB:notes': 'notes',
      'localDB:settings': 'settings',
      'localDB:weatherEvents': 'weatherEvents'
    };
    
    return keyMappings[key] || null;
  }

  // Sync specific collection manually
  async syncCollection(collectionName) {
    try {
      const key = `localDB:${collectionName}`;
      const existingData = localStorage.getItem(key);
      const items = existingData ? JSON.parse(existingData) : [];
      return { success: true, data: items };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // Add new item with auto-sync
  async addItem(collection, item) {
    try {
      const key = `localDB:${collection}`;
      const existingData = localStorage.getItem(key);
      const items = existingData ? JSON.parse(existingData) : [];
      
      // Add timestamp if not present
      if (!item.createdAt) {
        item.createdAt = new Date().toISOString();
      }
      if (!item.updatedAt) {
        item.updatedAt = new Date().toISOString();
      }
      
      // Add to local array
      items.push(item);
      
      // Save with auto-sync
      return await this.setItem(key, items);
    } catch (error) {
      console.error('Error adding item:', error);
      return { success: false, error: error.message };
    }
  }

  // Update existing item with auto-sync
  async updateItem(collection, itemId, updates) {
    try {
      const key = `localDB:${collection}`;
      const existingData = localStorage.getItem(key);
      const items = existingData ? JSON.parse(existingData) : [];
      
      // Find and update item
      const itemIndex = items.findIndex(item => item.id === itemId || item.uid === itemId);
      if (itemIndex === -1) {
        return { success: false, error: 'Item not found' };
      }
      
      // Update item with timestamp
      items[itemIndex] = {
        ...items[itemIndex],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      
      // Save with auto-sync
      return await this.setItem(key, items);
    } catch (error) {
      console.error('Error updating item:', error);
      return { success: false, error: error.message };
    }
  }

  // Delete item with auto-sync
  async deleteItem(collection, itemId) {
    try {
      const key = `localDB:${collection}`;
      const existingData = localStorage.getItem(key);
      const items = existingData ? JSON.parse(existingData) : [];
      
      // Remove item from local array
      const filteredItems = items.filter(item => item.id !== itemId && item.uid !== itemId);
      
      // Save updated array
      await this.setItem(key, filteredItems);
      // Local-only: no remote delete
      
      return { success: true };
    } catch (error) {
      console.error('Error deleting item:', error);
      return { success: false, error: error.message };
    }
  }

  // Get sync status for UI
  getSyncStatus() {
    // Local-only status
    const user = this.authService?.getCurrentUser ? this.authService.getCurrentUser() : null;
    return {
      status: 'local-only',
      message: 'Data persisted to localStorage only',
      userId: user?.id || user?.uid || null
    };
  }

  // Manual sync trigger
  async triggerManualSync() {
    // Local-only: nothing to sync remotely
    return { success: true, message: 'Local storage only - nothing to sync' };
  }

  // Create enhanced UserUtils methods that use Firestore sync
  async enhanceUserUtils() {
    // Wait for UserUtils to be available (up to 10 seconds)
    let attempts = 0;
    const maxAttempts = 100; // 10 seconds at 100ms intervals
    
    while (!window.UserUtils && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 100));
      attempts++;
    }
    
    const originalUserUtils = window.UserUtils;
    if (!originalUserUtils) {
      console.warn('UserUtils not found after waiting - cannot enhance with sync capabilities');
      return;
    }

    console.log('Enhancing UserUtils with sync capabilities');

    // Override methods to include sync
    const enhancedUserUtils = {
      ...originalUserUtils,
      
      // Enhanced user creation with sync
      createUser: async (userData) => {
        const result = originalUserUtils.createUser(userData);
        if (result) {
          await this.syncCollection('users');
        }
        return result;
      },
      
      // Enhanced user update with sync
      updateUser: async (userId, updates) => {
        const result = originalUserUtils.updateUser(userId, updates);
        if (result) {
          await this.updateItem('users', userId, updates);
        }
        return result;
      }
    };

    // Replace global UserUtils
    window.UserUtils = enhancedUserUtils;
  }
}

// Create and export instance
const dataSyncUtils = new DataSyncUtils();

// Make available globally
window.dataSyncUtils = dataSyncUtils;

export default dataSyncUtils;