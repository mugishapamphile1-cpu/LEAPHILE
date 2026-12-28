/* LEAPHILE offline scan queue. A scan stays pending until the server confirms it. */
window.LP = window.LP || {};
(() => {
  const DB_NAME = "leaphile-offline";
  const STORE = "pending-scans";
  let opening = null;
  function openDB() {
    if (!opening) opening = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Local offline storage is unavailable."));
    }).catch(error => { opening = null; throw error; });
    return opening;
  }
  async function enqueue(body) {
    const database = await openDB();
    const item = { id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + "-" + Math.random()), body, createdAt: new Date().toISOString() };
    await new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, "readwrite");
      tx.objectStore(STORE).add(item);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Could not save the scan locally."));
      tx.onabort = () => reject(tx.error || new Error("Local scan storage was interrupted."));
    });
    return item;
  }
  async function list() {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const request = database.transaction(STORE, "readonly").objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      request.onerror = () => reject(request.error);
    });
  }
  async function remove(id) {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  let syncing = false;
  async function sync() {
    if (syncing || !navigator.onLine) return { synced: 0, remaining: (await list()).length };
    syncing = true;
    let synced = 0;
    try {
      const items = await list();
      for (const item of items) {
        let response;
        try {
          response = await fetch("/api/scans", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.body)
          });
        } catch (_) { break; }
        if (!response.ok) break;
        await remove(item.id);
        synced++;
      }
      return { synced, remaining: (await list()).length };
    } finally {
      syncing = false;
    }
  }
  window.LP.offlineQueue = { enqueue, list, sync };
})();
