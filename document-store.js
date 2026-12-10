/* Keep selected demonstration files in this browser so the analyst can open them. */
(() => {
  'use strict';
  const DB_NAME = 'pravida-prototype-documents-v2';
  const STORE = 'files';

  // Remove files attached to protocols from the retired demonstration dataset.
  if (window.indexedDB) indexedDB.deleteDatabase('pravida-prototype-documents-v1');

  function connect() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('IndexedDB indisponível')); return; }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'key' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function save(recordId, groups) {
    if (!groups.some(group => group.files.length)) return;
    const db = await connect();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readwrite');
        const store = transaction.objectStore(STORE);
        for (const group of groups.filter(item => item.files.length)) {
          const range = IDBKeyRange.bound(`${recordId}::${group.name}::`, `${recordId}::${group.name}::\uffff`);
          store.openCursor(range).onsuccess = event => {
            const cursor = event.target.result;
            if (cursor) { cursor.delete(); cursor.continue(); }
            else group.files.forEach((file, index) => store.put({ key: `${recordId}::${group.name}::${String(index).padStart(4, '0')}`, name: file.name, type: file.type, blob: file }));
          };
        }
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally { db.close(); }
  }

  async function get(recordId, groupName) {
    const db = await connect();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readonly');
        const request = transaction.objectStore(STORE).getAll(IDBKeyRange.bound(`${recordId}::${groupName}::`, `${recordId}::${groupName}::\uffff`));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  }

  window.PravidaDocumentStore = { save, get };
})();
