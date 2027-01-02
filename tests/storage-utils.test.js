const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isAllowedImageDataUrl,
  createMediaId,
  buildPersistableSnapshot,
  validateBackupPayload,
  createStorageClient
} = require("../storage-utils.js");

const SAMPLE_PNG_DATA_URL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b0AAAAASUVORK5CYII=";

function createMemoryLocalStorage() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) { map.delete(key); }
  };
}

function createFakeIndexedDB({ failClear = false } = {}) {
  const stores = {
    state: new Map(),
    media: new Map()
  };

  function makeReq(executor) {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        req.result = executor();
        if (typeof req.onsuccess === "function") req.onsuccess({ target: req });
      } catch (err) {
        req.error = err;
        if (typeof req.onerror === "function") req.onerror({ target: req });
      }
    });
    return req;
  }

  const fakeDb = {
    objectStoreNames: {
      contains(name) { return Object.prototype.hasOwnProperty.call(stores, name); }
    },
    createObjectStore(name) {
      if (!stores[name]) stores[name] = new Map();
      return stores[name];
    },
    transaction(storeName) {
      const storeMap = stores[storeName];
      const tx = { oncomplete: null, onerror: null, onabort: null };
      const finish = () => queueMicrotask(() => {
        if (typeof tx.oncomplete === "function") tx.oncomplete();
      });
      tx.objectStore = () => ({
        put(val, key) {
          const req = makeReq(() => {
            const k = key !== undefined ? key : val.id;
            storeMap.set(k, val);
            return k;
          });
          finish();
          return req;
        },
        get(key) {
          const req = makeReq(() => storeMap.get(key));
          finish();
          return req;
        },
        getAll() {
          const req = makeReq(() => Array.from(storeMap.values()));
          finish();
          return req;
        },
        delete(key) {
          const req = makeReq(() => storeMap.delete(key));
          finish();
          return req;
        },
        clear() {
          const req = makeReq(() => {
            if (failClear) throw new Error("Synthetic IndexedDB clear failure");
            return storeMap.clear();
          });
          finish();
          return req;
        }
      });
      return tx;
    }
  };

  return {
    open() {
      const req = { result: fakeDb, onupgradeneeded: null, onsuccess: null, onerror: null };
      queueMicrotask(() => {
        if (typeof req.onupgradeneeded === "function") req.onupgradeneeded({ target: req });
        if (typeof req.onsuccess === "function") req.onsuccess({ target: req });
      });
      return req;
    }
  };
}

test("isAllowedImageDataUrl accepts PNG/JPEG/WebP and rejects SVG or scripts", () => {
  assert.equal(isAllowedImageDataUrl(SAMPLE_PNG_DATA_URL), true);
  assert.equal(isAllowedImageDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="), false);
  assert.equal(isAllowedImageDataUrl("javascript:alert(1)"), false);
});

test("buildPersistableSnapshot strips inline imageData when imageId is stored separately and preserves isAnonymous", () => {
  const snapshot = buildPersistableSnapshot({
    activeTab: "submit",
    mnemonics: [
      {
        id: "MH-109",
        title: "Test",
        hook: "Hook",
        explanation: "Explanation",
        tags: ["renal"],
        author: "@lior",
        isAnonymous: true,
        upvotes: 3,
        upvoted: true,
        imageId: "media-MH-109-1",
        imageName: "diagram.png",
        imageData: SAMPLE_PNG_DATA_URL,
        updatedAt: "2026-12-29T12:00:00.000Z",
        inaccuracyFlag: {
          active: true,
          markedTerms: ["alpha-2", "alpha-2"],
          explanation: "Clarify presynaptic receptor action.",
          editWindowDays: 7,
          flaggedAt: "2026-12-29T12:05:00.000Z",
          editDueAt: "2027-01-05T12:05:00.000Z",
          flaggedBy: "Demo moderator",
          studentRevisedAt: ""
        }
      }
    ],
    reports: [],
    auditLog: [],
    authorStrikes: { "@lior": 0 },
    blockedAuthors: {},
    authorWarnings: {},
    authorNotices: []
  }, ["renal", "cardiology"]);

  assert.equal(snapshot.mnemonics.length, 1);
  assert.equal(snapshot.mnemonics[0].isAnonymous, true);
  assert.equal(snapshot.mnemonics[0].updatedAt, "2026-12-29T12:00:00.000Z");
  assert.deepEqual(snapshot.mnemonics[0].inaccuracyFlag.markedTerms, ["alpha-2"]);
  assert.equal(snapshot.mnemonics[0].inaccuracyFlag.editWindowDays, 7);
  assert.equal(snapshot.mnemonics[0].imageId, "media-MH-109-1");
  assert.equal(snapshot.mnemonics[0].imageData, undefined);
  assert.deepEqual(snapshot.tags, ["renal", "cardiology"]);
});

test("validateBackupPayload keeps valid media and drops unsafe or dangling references", () => {
  const result = validateBackupPayload({
    tags: ["renal"],
    mnemonics: [
      { id: "MH-200", title: "A", hook: "H", explanation: "E", tags: ["renal"], author: "@lior", isAnonymous: true, imageId: "m1" },
      { id: "MH-201", title: "B", hook: "H", explanation: "E", tags: ["renal"], author: "@lior", imageId: "m-svg" }
    ],
    media: {
      m1: { id: "m1", dataUrl: SAMPLE_PNG_DATA_URL, fileName: "sketch.png", mimeType: "image/png", size: 68 },
      "m-svg": { id: "m-svg", dataUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", fileName: "bad.svg", mimeType: "image/svg+xml" }
    }
  });

  assert.equal(result.ok, true);
  assert.equal(Boolean(result.media.m1), true);
  assert.equal(Boolean(result.media["m-svg"]), false);
  assert.equal(result.snapshot.mnemonics[0].imageId, "m1");
  assert.equal(result.snapshot.mnemonics[1].imageId, undefined);
});

test("storage client persists and reloads state and image media via IndexedDB", async () => {
  const client = createStorageClient({
    indexedDB: createFakeIndexedDB(),
    localStorage: null
  });

  const mediaId = createMediaId("MH-110");
  const mediaSaved = await client.saveMedia({
    id: mediaId,
    dataUrl: SAMPLE_PNG_DATA_URL,
    fileName: "nephron.png",
    mimeType: "image/png",
    size: 68
  });
  assert.equal(mediaSaved.persisted, true);

  const saved = await client.saveState({
    mnemonics: [
      {
        id: "MH-110",
        title: "Nephron sketch",
        hook: "Loop hook",
        explanation: "Explained",
        tags: ["renal"],
        author: "@lior",
        isAnonymous: true,
        upvotes: 1,
        upvoted: true,
        imageId: mediaId,
        imageName: "nephron.png"
      }
    ],
    reports: [],
    auditLog: [],
    authorStrikes: {},
    blockedAuthors: {},
    authorWarnings: {},
    authorNotices: []
  }, ["renal"]);
  assert.equal(saved.persisted, true);
  assert.equal(saved.backend, "indexeddb");

  const loaded = await client.loadState();
  assert.equal(loaded.backend, "indexeddb");
  assert.equal(loaded.snapshot.mnemonics[0].id, "MH-110");
  assert.equal(loaded.snapshot.mnemonics[0].isAnonymous, true);
  assert.equal(loaded.snapshot.mnemonics[0].imageId, mediaId);

  const mediaRecord = await client.getMedia(mediaId);
  assert.ok(mediaRecord);
  assert.equal(mediaRecord.fileName, "nephron.png");

  const deleted = await client.deleteMedia(mediaId);
  assert.equal(deleted, true);
  assert.equal(await client.getMedia(mediaId), null);
});

test("storage client falls back to localStorage when IndexedDB is unavailable", async () => {
  const localStore = createMemoryLocalStorage();
  const client = createStorageClient({
    indexedDB: null,
    localStorage: localStore
  });

  const saved = await client.saveState({
    mnemonics: [{ id: "MH-111", title: "Fallback", hook: "H", explanation: "E", tags: ["renal"], author: "@lior" }],
    reports: [],
    auditLog: [],
    authorStrikes: {},
    blockedAuthors: {},
    authorWarnings: {},
    authorNotices: []
  }, ["renal"]);
  assert.equal(saved.persisted, true);
  assert.equal(saved.backend, "localStorage");

  const loaded = await client.loadState();
  assert.equal(loaded.backend, "localStorage");
  assert.equal(loaded.snapshot.mnemonics[0].id, "MH-111");
  await client.clearAll();
  assert.equal(localStore.getItem("medhooks_state_v1"), null);
  assert.equal((await client.loadState()).snapshot, null);
});


test("clearAll empties IndexedDB state/media and localStorage fallback", async () => {
  const localStore = createMemoryLocalStorage();
  const client = createStorageClient({
    indexedDB: createFakeIndexedDB(),
    localStorage: localStore
  });

  await client.saveState({
    mnemonics: [{ id: "MH-CLEAR", title: "Private", hook: "H", explanation: "E", author: "Moderator" }],
    reports: [{ id: "R-1", reporterEmail: "private@example.test" }],
    auditLog: [{ action: "moderation" }],
    authorStrikes: { "@private": 1 },
    blockedAuthors: {},
    authorWarnings: {},
    authorNotices: []
  }, []);
  await client.saveMedia({
    id: "media-clear",
    dataUrl: SAMPLE_PNG_DATA_URL,
    fileName: "private.png",
    mimeType: "image/png",
    size: 68
  });

  localStore.setItem("medhooks_state_v1", JSON.stringify({ mnemonics: [{ id: "legacy-private" }] }));
  assert.notEqual(localStore.getItem("medhooks_state_v1"), null);
  await client.clearAll();
  assert.equal(localStore.getItem("medhooks_state_v1"), null);
  const loaded = await client.loadState();
  assert.equal(loaded.snapshot, null);
  assert.deepEqual(await client.getAllMedia(), []);
});

test("clearAll reports IndexedDB failures instead of claiming secure cleanup succeeded", async () => {
  const localStore = createMemoryLocalStorage();
  const client = createStorageClient({
    indexedDB: createFakeIndexedDB({ failClear: true }),
    localStorage: localStore
  });

  await assert.rejects(
    client.clearAll(),
    /Could not clear all local persistence stores: Synthetic IndexedDB clear failure/
  );
  assert.equal(localStore.getItem("medhooks_state_v1"), null);
});
