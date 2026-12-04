const CACHE_KEY_PREFIXES = ['tez_cache_', 'tez_notif_cache'];
const EXACT_CACHE_KEYS = new Set(['clearedUntilId', 'lastSeenSongId']);

function isCacheLocalStorageKey(key) {
  if (!key) return false;
  if (EXACT_CACHE_KEYS.has(key)) return true;
  return CACHE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function measureStorageArea(storage) {
  let cacheBytes = 0;
  let appDataBytes = 0;
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      const value = storage.getItem(key) || '';
      const bytes = (key.length + value.length) * 2;
      if (storage === window.sessionStorage || isCacheLocalStorageKey(key)) {
        cacheBytes += bytes;
      } else {
        appDataBytes += bytes;
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
  return { cacheBytes, appDataBytes };
}

async function measureCacheStorageApi() {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  let total = 0;
  try {
    const names = await window.caches.keys();
    for (const name of names) {
      const cache = await window.caches.open(name);
      const requests = await cache.keys();
      for (const req of requests) {
        const res = await cache.match(req);
        if (!res) continue;
        const contentLength = res.headers.get('content-length');
        if (contentLength && Number.isFinite(Number(contentLength))) {
          total += Number(contentLength);
        } else {
          const cloned = res.clone();
          const buf = await cloned.arrayBuffer();
          total += buf.byteLength;
        }
      }
    }
  } catch {
    // Ignore cache inspection failures
  }
  return total;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 10 || exp === 0 ? Math.round(value) : value.toFixed(1)} ${units[exp]}`;
}

export async function getAppStorageStats() {
  const localStats =
    typeof window !== 'undefined' ? measureStorageArea(window.localStorage) : { cacheBytes: 0, appDataBytes: 0 };
  const sessionStats =
    typeof window !== 'undefined' ? measureStorageArea(window.sessionStorage) : { cacheBytes: 0, appDataBytes: 0 };
  const cacheApiBytes = await measureCacheStorageApi();

  const cacheBytes = localStats.cacheBytes + sessionStats.cacheBytes + cacheApiBytes;
  const appDataBytes = localStats.appDataBytes;

  let browserUsageBytes = cacheBytes + appDataBytes;
  let quotaBytes = 5 * 1024 * 1024 * 1024; // Fallback 5 GB display quota

  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      if (typeof estimate.usage === 'number' && estimate.usage > browserUsageBytes) {
        browserUsageBytes = estimate.usage;
      }
      if (typeof estimate.quota === 'number' && estimate.quota > 0) {
        quotaBytes = estimate.quota;
      }
    } catch {
      // Fallback to local calculation
    }
  }

  const persistentBytes = Math.max(appDataBytes, browserUsageBytes - cacheBytes);

  return {
    cacheBytes,
    appDataBytes: persistentBytes,
    totalUsedBytes: browserUsageBytes,
    quotaBytes,
  };
}

export async function clearAppCache() {
  const before = await getAppStorageStats();
  let freedBytes = 0;

  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (isCacheLocalStorageKey(key)) {
        const val = window.localStorage.getItem(key) || '';
        freedBytes += (key.length + val.length) * 2;
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore localStorage errors
  }

  try {
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const key = window.sessionStorage.key(i);
      const val = window.sessionStorage.getItem(key) || '';
      freedBytes += (key.length + val.length) * 2;
    }
    window.sessionStorage.clear();
  } catch {
    // Ignore sessionStorage errors
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const names = await window.caches.keys();
      await Promise.all(names.map((name) => window.caches.delete(name)));
    } catch {
      // Ignore Cache API errors
    }
  }

  const after = await getAppStorageStats();
  const delta = Math.max(freedBytes, before.cacheBytes - after.cacheBytes);

  return {
    freedBytes: Math.max(0, delta),
    stats: after,
  };
}
