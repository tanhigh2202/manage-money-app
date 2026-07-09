import type { ExpensePost } from './types';

const DB_NAME = 'spend-locket-db';
const DB_VERSION = 1;
const POST_STORE = 'posts';

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(POST_STORE)) {
        db.createObjectStore(POST_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const transaction = async (mode: IDBTransactionMode) => {
  const db = await openDatabase();
  return {
    store: db.transaction(POST_STORE, mode).objectStore(POST_STORE),
    db,
  };
};

export const loadPosts = async (): Promise<ExpensePost[]> => {
  const { store, db } = await transaction('readonly');

  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => {
      db.close();
      resolve((request.result as ExpensePost[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
};

export const savePost = async (post: ExpensePost): Promise<void> => {
  const { store, db } = await transaction('readwrite');

  return new Promise((resolve, reject) => {
    const request = store.put(post);
    request.onsuccess = () => {
      db.close();
      resolve();
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
};

export const deletePost = async (id: string): Promise<void> => {
  const { store, db } = await transaction('readwrite');

  return new Promise((resolve, reject) => {
    const request = store.delete(id);
    request.onsuccess = () => {
      db.close();
      resolve();
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
};
