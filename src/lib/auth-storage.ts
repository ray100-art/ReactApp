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

export const authStorage =
  typeof window !== 'undefined' && window.localStorage ? window.localStorage : memoryStorage;
