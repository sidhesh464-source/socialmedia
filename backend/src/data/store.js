import { db, isFirebaseConfigured } from '../config/firebase.js';

// In-memory store used only when Firebase Admin SDK is not configured
const memoryDb = {
  users: new Map(),
  datasets: new Map(),
  socialMediaPosts: new Map(),
  processingJobs: new Map(),
  sentimentResults: new Map(),
  storageLogs: new Map(),
  activityLogs: new Map(),
};

function sortDesc(arr, field = 'createdAt') {
  return [...arr].sort((a, b) => {
    const da = new Date(a[field] || 0).getTime();
    const dbVal = new Date(b[field] || 0).getTime();
    return dbVal - da;
  });
}

export const dataStore = {
  async setDoc(collection, id, data) {
    const payload = { id, ...data };
    if (isFirebaseConfigured && db) {
      await db.collection(collection).doc(id).set(payload, { merge: true });
      return payload;
    }
    memoryDb[collection].set(id, payload);
    return payload;
  },

  async getDoc(collection, id) {
    if (isFirebaseConfigured && db) {
      const snap = await db.collection(collection).doc(id).get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    }
    return memoryDb[collection].get(id) || null;
  },

  async updateDoc(collection, id, updates) {
    if (isFirebaseConfigured && db) {
      await db.collection(collection).doc(id).set(updates, { merge: true });
      const snap = await db.collection(collection).doc(id).get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    }
    const existing = memoryDb[collection].get(id) || {};
    const merged = { ...existing, ...updates, id };
    memoryDb[collection].set(id, merged);
    return merged;
  },

  async listCollection(collection, filters = {}, limitCount = 5000) {
    if (isFirebaseConfigured && db) {
      let query = db.collection(collection);
      for (const [key, val] of Object.entries(filters)) {
        if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
          query = query.where(key, '==', val);
        }
      }
      const snap = await query.limit(limitCount).get();
      const rows = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      return sortDesc(rows, 'createdAt');
    }

    let rows = Array.from(memoryDb[collection].values());
    for (const [key, val] of Object.entries(filters)) {
      if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
        rows = rows.filter((r) => r[key] === val);
      }
    }
    return sortDesc(rows, 'createdAt').slice(0, limitCount);
  },

  async batchInsert(collection, items) {
    if (!items.length) return [];
    if (isFirebaseConfigured && db) {
      // Firestore batch limit is 500 operations
      const chunkSize = 400;
      for (let i = 0; i < items.length; i += chunkSize) {
        const batch = db.batch();
        const chunk = items.slice(i, i + chunkSize);
        for (const item of chunk) {
          const ref = db.collection(collection).doc(item.id);
          batch.set(ref, item);
        }
        await batch.commit();
      }
      return items;
    }

    for (const item of items) {
      memoryDb[collection].set(item.id, item);
    }
    return items;
  },

  async deleteDoc(collection, id) {
    if (isFirebaseConfigured && db) {
      await db.collection(collection).doc(id).delete();
      return true;
    }
    return memoryDb[collection].delete(id);
  },

  async deleteByField(collection, field, value) {
    const items = await this.listCollection(collection, { [field]: value }, 5000);
    if (!items.length) return 0;
    if (isFirebaseConfigured && db) {
      const chunkSize = 400;
      for (let i = 0; i < items.length; i += chunkSize) {
        const batch = db.batch();
        for (const item of items.slice(i, i + chunkSize)) {
          batch.delete(db.collection(collection).doc(item.id));
        }
        await batch.commit();
      }
      return items.length;
    }
    for (const item of items) {
      memoryDb[collection].delete(item.id);
    }
    return items.length;
  },

  async clearAllData() {
    const collections = [
      'datasets',
      'socialMediaPosts',
      'processingJobs',
      'sentimentResults',
      'storageLogs',
    ];
    if (isFirebaseConfigured && db) {
      for (const col of collections) {
        const items = await this.listCollection(col, {}, 5000);
        const chunkSize = 400;
        for (let i = 0; i < items.length; i += chunkSize) {
          const batch = db.batch();
          for (const item of items.slice(i, i + chunkSize)) {
            batch.delete(db.collection(col).doc(item.id));
          }
          await batch.commit();
        }
      }
      return true;
    }
    for (const col of collections) {
      memoryDb[col].clear();
    }
    return true;
  },

  async logActivity({ uid, userEmail, action, module, details }) {
    const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    return this.setDoc('activityLogs', id, {
      id,
      uid: uid || 'system',
      userEmail: userEmail || 'system',
      action,
      module,
      details,
      createdAt: new Date().toISOString(),
    });
  },
};
