import { isEnglish, LANG, localUrl } from './i18n';
/**
 * Prepared timelines, kept in the browser's IndexedDB so reopening one skips
 * the loading and preparation. Entries are keyed by build: a new deploy has
 * new data, so old entries are simply never read again (and are cleared).
 */

declare const __BUILD_ID__: string;

const DB = 'timelines';
const STORE = 'prepared';

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (!('indexedDB' in globalThis)) return resolve(null);
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    // Private browsing and storage limits: carry on without a cache.
    req.onerror = () => resolve(null);
  });
}

const key = (name: string) => `${name}@${__BUILD_ID__}`;

export async function cacheGet<T>(name: string): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key(name));
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => resolve(null);
  });
}

export async function cachePut(name: string, value: unknown): Promise<void> {
  const db = await open();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    // Drop entries from earlier builds of this same item.
    const scan = store.openCursor();
    scan.onsuccess = () => {
      const cursor = scan.result;
      if (!cursor) return;
      const k = String(cursor.key);
      if (k.startsWith(`${name}@`) && k !== key(name)) cursor.delete();
      cursor.continue();
    };
    store.put(value, key(name));
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
}

/**
 * Fetch JSON, from the cache when this build already stored it. `report`
 * hears whether it came from the cache.
 */
export async function cachedJson<T>(name: string, englishUrl: string, report?: (cached: boolean) => void): Promise<T> {
  // Content with a translation comes from the language's own copy, cached apart.
  const url = localUrl(englishUrl);
  if (!isEnglish) name = `${name}@${LANG}`;
  const hit = await cacheGet<T>(name);
  if (hit) {
    report?.(true);
    return hit;
  }
  report?.(false);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const value = (await res.json()) as T;
  void cachePut(name, value);
  return value;
}
