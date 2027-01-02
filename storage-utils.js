/* MedHooks browser persistence helper (IndexedDB for state + media, localStorage fallback).
 * Kept dependency-free so the static prototype and Node regression tests share this code.
 */
(function attachMedHooksStorage(root) {
  const DB_NAME = "MedHooksDB";
  const DB_VERSION = 1;
  const STATE_STORE = "state";
  const MEDIA_STORE = "media";
  const STATE_KEY = "appState";
  const FALLBACK_KEY = "medhooks_state_v1";
  const SCHEMA_VERSION = 1;
  const ALLOWED_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

  function isAllowedImageDataUrl(value) {
    return typeof value === "string" && ALLOWED_DATA_URL_RE.test(value);
  }

  function createMediaId(postId) {
    const safePost = String(postId || "post").replace(/[^A-Za-z0-9_-]/g, "");
    const rand = Math.random().toString(36).slice(2, 8);
    return `media-${safePost}-${Date.now()}-${rand}`;
  }

  function sanitizeMnemonicForStorage(post) {
    const copy = {
      id: String(post.id || ""),
      createdAt: post.createdAt || new Date().toISOString(),
      title: String(post.title || ""),
      hook: String(post.hook || ""),
      explanation: String(post.explanation || ""),
      tags: Array.isArray(post.tags) ? post.tags.map(t => String(t)) : [],
      author: String(post.author || ""),
      isAnonymous: Boolean(post.isAnonymous),
      upvotes: Math.max(0, Number(post.upvotes) || 0),
      upvoted: Boolean(post.upvoted),
      savesCount: Math.max(0, Math.floor(Number(post.savesCount) || 0)),
      sharesCount: Math.max(0, Math.floor(Number(post.sharesCount) || 0)),
      ankiExportsCount: Math.max(0, Math.floor(Number(post.ankiExportsCount) || 0)),
      status: post.status || "published"
    };
    if (post.updatedAt) copy.updatedAt = String(post.updatedAt);
    if (post.automatedLanguageFlag) copy.automatedLanguageFlag = true;
    if (Array.isArray(post.automatedLanguageTerms) && post.automatedLanguageTerms.length > 0) {
      copy.automatedLanguageTerms = post.automatedLanguageTerms.map(t => String(t));
    }
    if (post.inaccuracyFlag && typeof post.inaccuracyFlag === "object") {
      copy.inaccuracyFlag = {
        active: Boolean(post.inaccuracyFlag.active),
        markedTerms: Array.isArray(post.inaccuracyFlag.markedTerms)
          ? Array.from(new Set(post.inaccuracyFlag.markedTerms.map(t => String(t).trim()).filter(Boolean)))
          : [],
        explanation: String(post.inaccuracyFlag.explanation || ""),
        editWindowDays: Math.max(1, Number(post.inaccuracyFlag.editWindowDays) || 7),
        flaggedAt: String(post.inaccuracyFlag.flaggedAt || ""),
        editDueAt: String(post.inaccuracyFlag.editDueAt || ""),
        flaggedBy: String(post.inaccuracyFlag.flaggedBy || "Moderator"),
        studentRevisedAt: post.inaccuracyFlag.studentRevisedAt ? String(post.inaccuracyFlag.studentRevisedAt) : ""
      };
    }
    if (post.imageId) {
      copy.imageId = String(post.imageId);
      if (post.imageName) copy.imageName = String(post.imageName);
      if (post.imageMimeType) copy.imageMimeType = String(post.imageMimeType);
    } else if (isAllowedImageDataUrl(post.imageData)) {
      copy.imageData = post.imageData;
    }
    return copy;
  }

  function buildPersistableSnapshot(state, tags) {
    const mnemonics = Array.isArray(state && state.mnemonics)
      ? state.mnemonics.map(sanitizeMnemonicForStorage)
      : [];
    return {
      schemaVersion: SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      tags: Array.isArray(tags) ? Array.from(new Set(tags.map(t => String(t)).filter(Boolean))) : [],
      mnemonics,
      reports: Array.isArray(state && state.reports) ? state.reports : [],
      auditLog: Array.isArray(state && state.auditLog) ? state.auditLog : [],
      authorStrikes: state && state.authorStrikes && typeof state.authorStrikes === "object" ? { ...state.authorStrikes } : {},
      blockedAuthors: state && state.blockedAuthors && typeof state.blockedAuthors === "object" ? { ...state.blockedAuthors } : {},
      authorWarnings: state && state.authorWarnings && typeof state.authorWarnings === "object" ? { ...state.authorWarnings } : {},
      authorNotices: Array.isArray(state && state.authorNotices) ? state.authorNotices : []
    };
  }

  function validateBackupPayload(payload) {
    if (!payload || typeof payload !== "object") {
      return { ok: false, error: "Backup file must be a JSON object." };
    }
    if (!Array.isArray(payload.mnemonics)) {
      return { ok: false, error: "Backup file is missing a mnemonics list." };
    }

    const media = {};
    if (payload.media && typeof payload.media === "object") {
      for (const [id, entry] of Object.entries(payload.media)) {
        if (!entry || typeof entry !== "object") continue;
        if (!isAllowedImageDataUrl(entry.dataUrl)) continue;
        media[String(id)] = {
          id: String(id),
          dataUrl: entry.dataUrl,
          fileName: typeof entry.fileName === "string" ? entry.fileName : "diagram",
          mimeType: typeof entry.mimeType === "string" ? entry.mimeType : "image/png",
          size: Math.max(0, Number(entry.size) || 0),
          createdAt: entry.createdAt || new Date().toISOString()
        };
      }
    }

    const snapshot = buildPersistableSnapshot(payload, payload.tags);
    // Drop imageId references that have no matching media record in the backup.
    snapshot.mnemonics.forEach(post => {
      if (post.imageId && !media[post.imageId]) {
        delete post.imageId;
      }
    });

    return { ok: true, snapshot, media };
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      if (typeof FileReader === "undefined") {
        reject(new Error("FileReader is not available"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("Failed to read media blob"));
      reader.readAsDataURL(blob);
    });
  }

  function dataUrlToBlob(dataUrl) {
    if (!isAllowedImageDataUrl(dataUrl) || typeof Blob === "undefined" || typeof atob !== "function") {
      return null;
    }
    const commaIdx = dataUrl.indexOf(",");
    const header = dataUrl.slice(0, commaIdx);
    const mimeMatch = header.match(/^data:(image\/(?:png|jpeg|webp));base64$/);
    if (!mimeMatch) return null;
    const binary = atob(dataUrl.slice(commaIdx + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeMatch[1] });
  }

  function createStorageClient(options = {}) {
    const idb = options.indexedDB !== undefined
      ? options.indexedDB
      : (typeof indexedDB !== "undefined" ? indexedDB : null);
    const localStore = options.localStorage !== undefined
      ? options.localStorage
      : (typeof localStorage !== "undefined" ? localStorage : null);
    const dbName = options.dbName || DB_NAME;

    let dbPromise = null;

    function openDb() {
      if (!idb) return Promise.resolve(null);
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(resolve => {
        try {
          const req = idb.open(dbName, DB_VERSION);
          req.onupgradeneeded = ev => {
            const db = ev.target.result;
            if (!db.objectStoreNames.contains(STATE_STORE)) {
              db.createObjectStore(STATE_STORE);
            }
            if (!db.objectStoreNames.contains(MEDIA_STORE)) {
              db.createObjectStore(MEDIA_STORE, { keyPath: "id" });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch (err) {
          resolve(null);
        }
      });
      return dbPromise;
    }

    function runTx(db, storeName, mode, fn) {
      return new Promise((resolve, reject) => {
        try {
          const tx = db.transaction(storeName, mode);
          const store = tx.objectStore(storeName);
          const request = fn(store);
          let result;
          if (request && typeof request === "object" && "onsuccess" in request) {
            request.onsuccess = () => { result = request.result; };
            request.onerror = () => reject(request.error);
          }
          tx.oncomplete = () => resolve(result);
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error || new Error("Transaction aborted"));
        } catch (err) {
          reject(err);
        }
      });
    }

    async function saveState(state, tags) {
      const snapshot = buildPersistableSnapshot(state, tags);
      const db = await openDb();
      if (db) {
        try {
          await runTx(db, STATE_STORE, "readwrite", store => store.put(snapshot, STATE_KEY));
          return { persisted: true, backend: "indexeddb", savedAt: snapshot.savedAt };
        } catch (err) {
          // Fall through to localStorage
        }
      }
      if (localStore) {
        try {
          localStore.setItem(FALLBACK_KEY, JSON.stringify(snapshot));
          return { persisted: true, backend: "localStorage", savedAt: snapshot.savedAt };
        } catch (err) {
          return { persisted: false, backend: "none", error: err && err.message ? err.message : "Storage quota exceeded" };
        }
      }
      return { persisted: false, backend: "none" };
    }

    async function loadState() {
      const db = await openDb();
      if (db) {
        try {
          const snapshot = await runTx(db, STATE_STORE, "readonly", store => store.get(STATE_KEY));
          if (snapshot) return { snapshot, backend: "indexeddb" };
        } catch (err) {
          // Fall through to localStorage
        }
      }
      if (localStore) {
        try {
          const raw = localStore.getItem(FALLBACK_KEY);
          if (raw) return { snapshot: JSON.parse(raw), backend: "localStorage" };
        } catch (err) {
          return { snapshot: null, backend: "none" };
        }
      }
      return { snapshot: null, backend: db ? "indexeddb" : (localStore ? "localStorage" : "none") };
    }

    async function saveMedia(record) {
      if (!record || !record.id) return { persisted: false };
      const db = await openDb();
      if (!db) return { persisted: false, backend: "none" };
      const entry = {
        id: String(record.id),
        fileName: String(record.fileName || "diagram"),
        mimeType: String(record.mimeType || (record.blob && record.blob.type) || "image/png"),
        size: Math.max(0, Number(record.size) || (record.blob && record.blob.size) || 0),
        createdAt: record.createdAt || new Date().toISOString()
      };
      if (typeof Blob !== "undefined" && record.blob instanceof Blob) {
        entry.blob = record.blob;
      } else if (isAllowedImageDataUrl(record.dataUrl)) {
        const converted = dataUrlToBlob(record.dataUrl);
        if (converted) entry.blob = converted;
        else entry.dataUrl = record.dataUrl;
      } else {
        return { persisted: false };
      }

      try {
        await runTx(db, MEDIA_STORE, "readwrite", store => store.put(entry));
        return { persisted: true, backend: "indexeddb", id: entry.id };
      } catch (err) {
        return { persisted: false, backend: "indexeddb", error: err && err.message ? err.message : "Failed to save image" };
      }
    }

    async function getMedia(id) {
      if (!id) return null;
      const db = await openDb();
      if (!db) return null;
      try {
        return await runTx(db, MEDIA_STORE, "readonly", store => store.get(String(id))) || null;
      } catch (err) {
        return null;
      }
    }

    async function deleteMedia(id) {
      if (!id) return false;
      const db = await openDb();
      if (!db) return false;
      try {
        await runTx(db, MEDIA_STORE, "readwrite", store => store.delete(String(id)));
        return true;
      } catch (err) {
        return false;
      }
    }

    async function getAllMedia() {
      const db = await openDb();
      if (!db) return [];
      try {
        const items = await runTx(db, MEDIA_STORE, "readonly", store => store.getAll());
        return Array.isArray(items) ? items : [];
      } catch (err) {
        return [];
      }
    }

    async function clearAll() {
      const db = await openDb();
      const errors = [];

      if (db) {
        for (const storeName of [STATE_STORE, MEDIA_STORE]) {
          try {
            await runTx(db, storeName, "readwrite", store => store.clear());
          } catch (err) {
            errors.push(err);
          }
        }
      } else if (idb) {
        errors.push(new Error("IndexedDB could not be opened for secure cache cleanup"));
      }

      if (localStore) {
        try {
          localStore.removeItem(FALLBACK_KEY);
        } catch (err) {
          errors.push(err);
        }
      }

      if (errors.length) {
        const detail = errors.map(err => String(err && err.message || err)).join("; ");
        throw new Error("Could not clear all local persistence stores: " + detail);
      }
      return true;
    }

    async function exportBackup(state, tags) {
      const snapshot = buildPersistableSnapshot(state, tags);
      const mediaRecords = await getAllMedia();
      const media = {};
      for (const item of mediaRecords) {
        let dataUrl = item.dataUrl || "";
        if (!dataUrl && item.blob) {
          try {
            dataUrl = await blobToDataUrl(item.blob);
          } catch (err) {
            continue;
          }
        }
        if (isAllowedImageDataUrl(dataUrl)) {
          media[item.id] = {
            id: item.id,
            fileName: item.fileName || "diagram",
            mimeType: item.mimeType || "image/png",
            size: item.size || 0,
            createdAt: item.createdAt || new Date().toISOString(),
            dataUrl
          };
        }
      }
      return {
        ...snapshot,
        media
      };
    }

    async function importBackup(payload) {
      const validated = validateBackupPayload(payload);
      if (!validated.ok) return validated;

      await clearAll();
      for (const entry of Object.values(validated.media)) {
        await saveMedia(entry);
      }
      await saveState(validated.snapshot, validated.snapshot.tags);
      return { ok: true, snapshot: validated.snapshot, mediaCount: Object.keys(validated.media).length };
    }

    async function getStorageStats(state) {
      const mediaRecords = await getAllMedia();
      const totalMediaBytes = mediaRecords.reduce((sum, item) => {
        const size = Number(item.size) || (item.blob && item.blob.size) || (item.dataUrl ? item.dataUrl.length : 0);
        return sum + size;
      }, 0);
      const db = await openDb();
      return {
        backend: db ? "IndexedDB" : (localStore ? "localStorage" : "Memory only"),
        mnemonicCount: Array.isArray(state && state.mnemonics) ? state.mnemonics.length : 0,
        mediaCount: mediaRecords.length,
        totalMediaBytes
      };
    }

    return Object.freeze({
      saveState,
      loadState,
      saveMedia,
      getMedia,
      deleteMedia,
      getAllMedia,
      clearAll,
      exportBackup,
      importBackup,
      getStorageStats
    });
  }

  const api = Object.freeze({
    DB_NAME,
    SCHEMA_VERSION,
    isAllowedImageDataUrl,
    createMediaId,
    buildPersistableSnapshot,
    validateBackupPayload,
    createStorageClient
  });

  root.MedHooksStorage = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
