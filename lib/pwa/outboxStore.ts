// The outbox on the phone, in IndexedDB. Used by the service worker only.
import type { KeptWrite, Notice, OutboxStore } from "./outbox";

const NAME = "siteops-outbox";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("writes", { keyPath: "id" });
      request.result.createObjectStore("notices", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(store: "writes" | "notices", mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(store, mode);
      const request = work(transaction.objectStore(store));
      // Done when it is written, not when it is asked for.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const outboxStore: OutboxStore = {
  writes: () => run<KeptWrite[]>("writes", "readonly", (store) => store.getAll()),
  keep: async (write) => void (await run("writes", "readwrite", (store) => store.put(write))),
  drop: async (id) => void (await run("writes", "readwrite", (store) => store.delete(id))),
  notices: () => run<Notice[]>("notices", "readonly", (store) => store.getAll()),
  addNotice: async (notice) => void (await run("notices", "readwrite", (store) => store.put(notice))),
  dropNotice: async (id) => void (await run("notices", "readwrite", (store) => store.delete(id))),
};
