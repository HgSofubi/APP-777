// Shim that mimics the `window.storage` API available inside Claude artifacts,
// backed by real browser localStorage so the app works standalone as a PWA.

const PREFIX = 'bitacora_storage_';

function readRaw(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? null : raw;
  } catch (e) {
    return null;
  }
}

export const storage = {
  async get(key) {
    const value = readRaw(key);
    if (value === null) return null;
    return { key, value, shared: false };
  },
  async set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, value);
      return { key, value, shared: false };
    } catch (e) {
      console.error('No se pudo guardar en localStorage', e);
      return null;
    }
  },
  async delete(key) {
    try {
      const existed = readRaw(key) !== null;
      localStorage.removeItem(PREFIX + key);
      return { key, deleted: existed, shared: false };
    } catch (e) {
      return null;
    }
  },
  async list(prefix = '') {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX + prefix)) keys.push(k.slice(PREFIX.length));
      }
      return { keys, prefix, shared: false };
    } catch (e) {
      return null;
    }
  },
};

if (typeof window !== 'undefined' && !window.storage) {
  window.storage = storage;
}
