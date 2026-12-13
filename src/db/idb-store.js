/**
 * IndexedDB binary persistence for SQLite database Uint8Array snapshot.
 * Stores ONLY SQLite database bytes (not JSON/localStorage).
 */

const IDB_NAME = 'vietjet_demo_sqlite_store';
const IDB_VERSION = 1;
const STORE_NAME = 'snapshots';
const DB_KEY = 'sqlite_main_bytes';

function openIdb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB để lưu dữ liệu SQLite.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở IndexedDB.'));
  });
}

export async function loadDbBytes() {
  const db = await openIdb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(DB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof Uint8Array) {
          resolve(val);
        } else if (val instanceof ArrayBuffer) {
          resolve(new Uint8Array(val));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error || new Error('Lỗi đọc snapshot từ IndexedDB.'));
    });
  } finally {
    db.close();
  }
}

export async function saveDbBytes(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new Error('Dữ liệu lưu IndexedDB phải là Uint8Array.');
  }
  const db = await openIdb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(bytes, DB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Lỗi lưu snapshot vào IndexedDB.'));
      tx.onabort = () => reject(tx.error || new Error('Giao dịch lưu IndexedDB bị hủy.'));
    });
  } finally {
    db.close();
  }
}

export async function clearDbBytes() {
  const db = await openIdb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(DB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Không thể xóa IndexedDB snapshot.'));
    });
  } finally {
    db.close();
  }
}
