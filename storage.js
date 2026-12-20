import { validateStatePayload } from '../core/models.js';

const STORE_NAME = 'portfolio_states';
const STATE_KEY = 'latest_state';

export class StorageManager {
  constructor(dbName = 'sad_bodiva_db') {
    this.dbName = dbName;
    this.db = null;
    this.useFallbackLocalStorage = false;
  }

  async init() {
    if (typeof indexedDB === 'undefined') {
      this.useFallbackLocalStorage = true;
      return;
    }

    try {
      this.db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(this.dbName, 1);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Falha ao abrir IndexedDB.'));
      });
    } catch {
      this.useFallbackLocalStorage = true;
    }
  }

  async saveState(state) {
    const validated = validateStatePayload(state);
    const record = {
      id: STATE_KEY,
      updatedAt: new Date().toISOString(),
      payload: validated
    };

    try {
      localStorage.setItem(`${this.dbName}_${STATE_KEY}`, JSON.stringify(record));
    } catch {
      // Ignora erro de quota se o IndexedDB estiver disponível
    }

    if (this.useFallbackLocalStorage || !this.db) {
      return;
    }

    await new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Falha ao guardar no IndexedDB.'));
    });
  }

  async loadLatestState() {
    if (!this.useFallbackLocalStorage && this.db) {
      try {
        const record = await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(STATE_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        if (record && record.payload) {
          return validateStatePayload(record.payload);
        }
      } catch {
        // Fallback para localStorage
      }
    }

    try {
      const raw = localStorage.getItem(`${this.dbName}_${STATE_KEY}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.payload ? validateStatePayload(parsed.payload) : null;
    } catch {
      return null;
    }
  }

  async clearState() {
    try {
      localStorage.removeItem(`${this.dbName}_${STATE_KEY}`);
    } catch {
      // Ignora
    }

    if (this.useFallbackLocalStorage || !this.db) {
      return;
    }

    await new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  downloadJsonFile(state, filename = 'carteira-bodiva.json') {
    const validated = validateStatePayload(state);
    const jsonText = JSON.stringify(validated, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async importJsonFile(file) {
    if (!file) {
      throw new Error('Nenhum ficheiro selecionado.');
    }
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('Ficheiro JSON malformado.');
    }
    return validateStatePayload(parsed);
  }
}