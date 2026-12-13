import { openDB, type IDBPDatabase } from "idb";

/**
 * Local-only favorites and browsing history, persisted in IndexedDB.
 * No backend involvement; records store the Relay global album id plus a
 * title snapshot for offline rendering of the lists.
 */
export interface FavoriteRecord {
  albumId: string;
  title: string;
  addedAt: number;
}

export interface HistoryRecord {
  albumId: string;
  title: string;
  visitedAt: number;
}

const DB_NAME = "album-favorites";
const FAVORITES_STORE = "favorites";
const HISTORY_STORE = "history";
const DB_VERSION = 1;
const HISTORY_LIMIT = 200;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(FAVORITES_STORE)) {
          db.createObjectStore(FAVORITES_STORE, { keyPath: "albumId" });
        }
        if (!db.objectStoreNames.contains(HISTORY_STORE)) {
          const store = db.createObjectStore(HISTORY_STORE, {
            keyPath: "albumId",
          });
          store.createIndex("byVisitedAt", "visitedAt");
        }
      },
    });
  }
  return dbPromise;
}

export async function isFavorite(albumId: string): Promise<boolean> {
  const db = await getDB();
  return (await db.get(FAVORITES_STORE, albumId)) !== undefined;
}

export async function setFavorite(
  albumId: string,
  title: string,
  favorite: boolean,
): Promise<void> {
  const db = await getDB();
  if (favorite) {
    const existing = await db.get(FAVORITES_STORE, albumId);
    await db.put(FAVORITES_STORE, {
      albumId,
      title,
      addedAt: existing?.addedAt ?? Date.now(),
    });
  } else {
    await db.delete(FAVORITES_STORE, albumId);
  }
}

export async function listFavorites(): Promise<FavoriteRecord[]> {
  const db = await getDB();
  const all = await db.getAll(FAVORITES_STORE);
  return all.sort((a, b) => b.addedAt - a.addedAt);
}

export async function addHistory(albumId: string, title: string): Promise<void> {
  const db = await getDB();
  await db.put(HISTORY_STORE, {
    albumId,
    title,
    visitedAt: Date.now(),
  });
  const count = await db.count(HISTORY_STORE);
  if (count > HISTORY_LIMIT) {
    const oldest = await db
      .getAllFromIndex(HISTORY_STORE, "byVisitedAt")
      .then((all) => all.slice(0, count - HISTORY_LIMIT));
    for (const record of oldest) {
      await db.delete(HISTORY_STORE, record.albumId);
    }
  }
}

export async function listHistory(limit = 50): Promise<HistoryRecord[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex(HISTORY_STORE, "byVisitedAt");
  return all.reverse().slice(0, limit);
}

export async function removeHistory(albumId: string): Promise<void> {
  const db = await getDB();
  await db.delete(HISTORY_STORE, albumId);
}

export async function clearHistory(): Promise<void> {
  const db = await getDB();
  await db.clear(HISTORY_STORE);
}
