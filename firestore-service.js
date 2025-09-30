// LocalStorage-only Firestore Service
// Provides a compatible API for the app but stores everything in localStorage.

class FirestoreServiceLocal {
  constructor() {
    this.isInitialized = false;
    this.isOnline = false; // local-only
    this.syncQueue = [];
    this.userId = localStorage.getItem('app:currentUserId') || null;
    this.settings = { collections: {
      users: 'users', fields: 'fields', areas: 'areas', cropInstances: 'cropInstances',
      taskOccurrences: 'taskOccurrences', logs: 'logs', photos: 'photos', notes: 'notes', settings: 'settings', weatherEvents: 'weatherEvents'
    }};
  }

  async initialize() {
    this.isInitialized = true;
    try {
      const q = localStorage.getItem('firestore:syncQueue');
      this.syncQueue = q ? JSON.parse(q) : [];
    } catch (e) { this.syncQueue = []; }
    this.userId = (window.authService && window.authService.getCurrentUser && window.authService.getCurrentUser()?.uid) || localStorage.getItem('app:currentUserId') || null;
    return true;
  }

  async saveToFirestore(collection, docId, data) {
    try {
      const key = `localDB:${collection}`;
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];

      const id = docId || data?.id || data?.uid || (Date.now() + Math.random()).toString();
      const now = new Date().toISOString();
      const doc = { ...(data || {}), id, updatedAt: now, createdAt: data?.createdAt || now, userId: this.userId };

      const idx = arr.findIndex(item => (item.id || item.uid) === id);
      if (idx >= 0) arr[idx] = { ...arr[idx], ...doc };
      else arr.push(doc);

      localStorage.setItem(key, JSON.stringify(arr));
      return { success: true };
    } catch (e) {
      console.error('Local save failed', e);
      return { success: false, error: e.message };
    }
  }

  async getFromFirestore(collection, docId) {
    try {
      const key = `localDB:${collection}`;
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      const doc = arr.find(d => (d.id || d.uid) === docId);
      if (doc) return { success: true, data: doc };
      return { success: false, error: 'Document not found' };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  async getUserCollection(collection) {
    try {
      const key = `localDB:${collection}`;
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      // Filter by userId when available
      const filtered = this.userId ? arr.filter(d => d.userId === this.userId) : arr;
      return { success: true, data: filtered };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  async deleteFromFirestore(collection, docId) {
    try {
      const key = `localDB:${collection}`;
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      const filtered = arr.filter(d => (d.id || d.uid) !== docId);
      localStorage.setItem(key, JSON.stringify(filtered));
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  queueForSync() { /* noop - local-only */ }
  async processOfflineQueue() { return; }

  async syncCollection(collectionName) {
    try {
      const localKey = `localDB:${collectionName}`;
      const raw = localStorage.getItem(localKey);
      const arr = raw ? JSON.parse(raw) : [];
      return { success: true, summary: { toFirestore: 0, toLocal: arr.length }, data: arr };
    } catch (e) { return { success: false, error: e.message }; }
  }

  async syncAllUserData() {
    const results = {};
    for (const col of Object.values(this.settings.collections || {})) {
      results[col] = await this.syncCollection(col);
    }
    return { success: true, results };
  }

  startPeriodicSync() { /* noop */ }
  stopPeriodicSync() { /* noop */ }

  async manualSync() { return { success: true }; }

  getSyncStatus() {
    return {
      isInitialized: this.isInitialized,
      isOnline: false,
      userId: this.userId,
      queueLength: this.syncQueue.length,
      isPeriodicSyncActive: false
    };
  }

  loadOfflineQueue() {
    try {
      const q = localStorage.getItem('firestore:syncQueue');
      this.syncQueue = q ? JSON.parse(q) : [];
    } catch (e) { this.syncQueue = []; }
  }
}

const firestoreService = new FirestoreServiceLocal();
firestoreService.loadOfflineQueue();
window.firestoreService = firestoreService;
export default firestoreService;
