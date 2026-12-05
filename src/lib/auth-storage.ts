// Where Supabase keeps the signed-in session on the web.
// In the browser that's the normal `localStorage`. But our web pages are
// first drawn on a server (app.json: "output": "server"), where there is no
// browser and no localStorage, so there we use a throwaway in-memory store.
// (The phone version of this file is auth-storage.native.ts.)

const memory = new Map<string, string>();

const memoryStorage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
};

// Look storage up on each call, and fall back to memory when the browser has
// no localStorage or blocks it (e.g. storage disabled, sandboxed iframe): even
// reading `window.localStorage` can throw then. The person stays signed in
// until the page closes, instead of the app getting stuck at start-up.
function getStorage() {
  if (typeof window === 'undefined') return memoryStorage;
  try {
    return window.localStorage ?? memoryStorage;
  } catch {
    return memoryStorage;
  }
}

// Run one storage call; if the browser refuses it, use memory instead
function withStorage<T>(action: (storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) => T): T {
  try {
    return action(getStorage());
  } catch {
    return action(memoryStorage);
  }
}

export const authStorage = {
  getItem: (key: string) => withStorage((storage) => storage.getItem(key)),
  setItem: (key: string, value: string) => withStorage((storage) => storage.setItem(key, value)),
  removeItem: (key: string) => withStorage((storage) => storage.removeItem(key)),
};
