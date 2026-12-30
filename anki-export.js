(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MedHooksAnki = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const SQL_JS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3';
  let sqlPromise = null;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeAnkiTags(tags) {
    const out = [];
    const seen = new Set();
    const list = Array.isArray(tags) ? tags : [];
    for (const raw of list) {
      const cleaned = String(raw || '')
        .trim()
        .replace(/^#+/, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}_.:-]+/gu, '_')
        .replace(/^_+|_+$/g, '');
      if (!cleaned || seen.has(cleaned)) continue;
      seen.add(cleaned);
      out.push(cleaned);
    }
    if (!seen.has('medhooks')) {
      out.push('medhooks');
    }
    return out;
  }

  function sanitizeFilename(name, fallback = 'medhooks-card') {
    const base = String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    return base || fallback;
  }

  function extFromMime(mime) {
    const m = String(mime || '').toLowerCase();
    if (m === 'image/jpeg' || m === 'image/jpg') return 'jpg';
    if (m === 'image/webp') return 'webp';
    if (m === 'image/gif') return 'gif';
    if (m === 'image/png') return 'png';
    return null;
  }

  function dataUrlToBytes(dataUrl) {
    const match = String(dataUrl || '').match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
    if (!match) return null;
    const mime = match[1].toLowerCase();
    const ext = extFromMime(mime);
    if (!ext) return null;
    const b64 = match[2];
    if (typeof atob === 'function') {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { bytes, ext, mime };
    }
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(b64, 'base64');
      return { bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), ext, mime };
    }
    return null;
  }

  async function resolvePostMedia(post, options = {}) {
    if (!post) return null;

    // 1. Direct data URL (newly uploaded or localStorage fallback)
    if (post.imageData && /^data:image\//i.test(post.imageData)) {
      return dataUrlToBytes(post.imageData);
    }

    // 2. Optional resolver callback (e.g. reading record.blob or record.dataUrl from IndexedDB)
    if (typeof options.resolveMedia === 'function') {
      try {
        const resolved = await options.resolveMedia(post);
        if (resolved) {
          if (resolved.bytes instanceof Uint8Array && resolved.ext) {
            return resolved;
          }
          if (typeof Blob !== 'undefined' && resolved instanceof Blob) {
            const ext = extFromMime(resolved.type);
            if (ext) {
              const buf = await resolved.arrayBuffer();
              return { bytes: new Uint8Array(buf), ext, mime: resolved.type };
            }
          }
          if (typeof resolved === 'string' && /^data:image\//i.test(resolved)) {
            return dataUrlToBytes(resolved);
          }
        }
      } catch (err) {
        // Fall through to blob: fetch attempt below
      }
    }

    // 3. blob: object URL (reloaded from IndexedDB)
    if (post.imageData && /^blob:/i.test(post.imageData) && typeof fetch === 'function') {
      try {
        const res = await fetch(post.imageData);
        if (res.ok) {
          const blob = await res.blob();
          const ext = extFromMime(blob.type);
          if (ext) {
            const buf = await blob.arrayBuffer();
            return { bytes: new Uint8Array(buf), ext, mime: blob.type };
          }
        }
      } catch (err) {
        return null;
      }
    }

    return null;
  }

  function detectFieldDir(text) {
    const clean = String(text || '').replace(/<[^>]+>/g, '');
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (/[\u0590-\u05FF\u0600-\u06FF]/.test(ch)) return 'rtl';
      if (/[A-Za-z]/.test(ch)) return 'ltr';
    }
    return 'auto';
  }

  function getRichTextApi() {
    if (typeof globalThis !== 'undefined' && globalThis.MedHooksRichText) return globalThis.MedHooksRichText;
    if (typeof require === 'function') {
      try { return require('./rich-text-utils.js'); } catch (err) { return null; }
    }
    return null;
  }

  function decodeHtmlEntities(str) {
    return String(str == null ? '' : str)
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&');
  }

  // Keeps safe formatting (bold, italics, text color, highlight) from the rich editor so it
  // shows up in Anki, instead of escaping tags into literal "<span style=...>" text.
  function renderRichField(value) {
    const str = String(value == null ? '' : value);
    if (!/<[a-z][\s\S]*>/i.test(str)) {
      const decoded = /&(?:quot|#0*39|apos|amp|lt|gt|nbsp);/i.test(str) ? decodeHtmlEntities(str) : str;
      return escapeHtml(decoded);
    }
    const api = getRichTextApi();
    if (api && typeof api.sanitizeRichHtml === 'function') return api.sanitizeRichHtml(str);
    return escapeHtml(decodeHtmlEntities(str.replace(/<[^>]+>/g, '')));
  }

  function buildAnkiNoteFields(post, options = {}) {
    const title = String(post.title || 'MedHooks Mnemonic').trim();
    const hook = String(post.hook || '').trim();
    const explanation = String(post.explanation || '').trim();
    const id = String(post.id || '').trim();
    const tags = normalizeAnkiTags(post.tags);
    const mediaFilename = options.mediaFilename || null;

    const titleDir = detectFieldDir(title);
    const hookDir = detectFieldDir(hook);
    const expDir = detectFieldDir(explanation);
    const hookAlign = hookDir === 'rtl' ? 'right' : 'left';
    const expAlign = expDir === 'rtl' ? 'right' : 'left';

    const frontHtml = [
      `<div style="font-family:system-ui,-apple-system,sans-serif;text-align:center;">`,
      `<div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0f766e;margin-bottom:8px;">MedHooks${id ? ` · ${escapeHtml(id)}` : ''}</div>`,
      `<div dir="${titleDir}" style="font-size:22px;font-weight:800;line-height:1.3;unicode-bidi:isolate;">${escapeHtml(title)}</div>`,
      `</div>`
    ].join('');

    const backParts = [
      `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;">`,
      `<div dir="${hookDir}" style="padding:12px 14px;border-radius:10px;background:#f0fdfa;border:1px solid #99f6e4;color:#134e4a;font-size:17px;font-weight:700;margin-bottom:12px;text-align:${hookAlign};unicode-bidi:isolate;">${renderRichField(hook)}</div>`
    ];
    if (explanation) {
      backParts.push(`<div dir="${expDir}" style="font-size:14px;color:#ffffff;margin-bottom:10px;text-align:${expAlign};unicode-bidi:isolate;">${renderRichField(explanation)}</div>`);
    }
    if (mediaFilename) {
      backParts.push(`<div style="text-align:center;margin-top:10px;"><img src="${escapeHtml(mediaFilename)}" style="max-width:100%;max-height:280px;border-radius:8px;" /></div>`);
    }
    backParts.push(`</div>`);

    return {
      front: frontHtml,
      back: backParts.join(''),
      tags,
      id
    };
  }

  function buildAnkiTxtExport(posts) {
    const rows = [
      '#separator:tab',
      '#html:true',
      '#tags column:3'
    ];
    for (const post of posts) {
      const fields = buildAnkiNoteFields(post);
      const front = fields.front.replace(/\t|\r?\n/g, ' ');
      const back = fields.back.replace(/\t|\r?\n/g, ' ');
      rows.push(`${front}\t${back}\t${fields.tags.join(' ')}`);
    }
    return rows.join('\n') + '\n';
  }

  // CRC-32 table for pure-JS ZIP generation
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function utf8Bytes(str) {
    return new TextEncoder().encode(String(str));
  }

  // Spec-compliant uncompressed (STORE) ZIP writer — zero external dependencies
  function buildZipArchive(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = utf8Bytes(entry.name);
      const dataBytes = entry.data instanceof Uint8Array ? entry.data : utf8Bytes(entry.data);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // STORE (uncompressed)
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      // Central directory header (46 bytes + name)
      const cdHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cdHeader.set(nameBytes, 46);

      centralParts.push(cdHeader);
      offset += localHeader.length + dataBytes.length;
    }

    const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + cdSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of localParts) {
      out.set(part, pos);
      pos += part.length;
    }
    for (const part of centralParts) {
      out.set(part, pos);
      pos += part.length;
    }
    out.set(eocd, pos);
    return out;
  }

  function simpleHashId(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h >>> 0) % 1000000000 + 1000000000;
  }

  function buildAnkiApkgBytes(posts, SQL, deckName = 'MedHook', resolvedMedia = null) {
    const db = new SQL.Database();
    const nowSec = Math.floor(Date.now() / 1000);
    const nowMs = Date.now();
    const deckId = simpleHashId(`deck:${deckName}`);
    const modelId = 1712345678901;

    db.run(`
      CREATE TABLE col (
        id integer primary key,
        crt integer not null,
        mod integer not null,
        scm integer not null,
        ver integer not null,
        dty integer not null,
        usn integer not null,
        ls integer not null,
        conf text not null,
        models text not null,
        decks text not null,
        dconf text not null,
        tags text not null
      );
      CREATE TABLE notes (
        id integer primary key,
        guid text not null,
        mid integer not null,
        mod integer not null,
        usn integer not null,
        tags text not null,
        flds text not null,
        sfld text not null,
        csum integer not null,
        flags integer not null,
        data text not null
      );
      CREATE TABLE cards (
        id integer primary key,
        nid integer not null,
        did integer not null,
        ord integer not null,
        mod integer not null,
        usn integer not null,
        type integer not null,
        queue integer not null,
        due integer not null,
        ivl integer not null,
        factor integer not null,
        reps integer not null,
        lapses integer not null,
        left integer not null,
        odue integer not null,
        odid integer not null,
        flags integer not null,
        data text not null
      );
      CREATE TABLE revlog (
        id integer primary key,
        cid integer not null,
        usn integer not null,
        ease integer not null,
        ivl integer not null,
        lastIvl integer not null,
        factor integer not null,
        time integer not null,
        type integer not null
      );
      CREATE TABLE graves (
        usn integer not null,
        oid integer not null,
        type integer not null
      );
    `);

    const conf = {
      nextPos: 1,
      estTimes: true,
      activeDecks: [deckId],
      sortType: 'noteFld',
      timeLim: 0,
      sortBackwards: false,
      addToCur: true,
      curDeck: deckId,
      newBury: true,
      newSpread: 0,
      dueCounts: true,
      curModel: String(modelId),
      collapseTime: 1200
    };

    const models = {
      [String(modelId)]: {
        id: modelId,
        name: 'MedHooks Basic',
        type: 0,
        mod: nowSec,
        usn: -1,
        sortf: 0,
        did: deckId,
        tmpls: [{
          name: 'Card 1',
          ord: 0,
          qfmt: '{{Front}}',
          afmt: '{{FrontSide}}<hr id=answer>{{Back}}',
          bqfmt: '',
          bafmt: '',
          did: null
        }],
        flds: [
          { name: 'Front', ord: 0, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] },
          { name: 'Back', ord: 1, sticky: false, rtl: false, font: 'Arial', size: 16, media: [] }
        ],
        css: '.card { font-family: system-ui, -apple-system, sans-serif; font-size: 16px; text-align: center; color: #0f172a; background-color: #ffffff; padding: 16px; }',
        latexPre: '',
        latexPost: '',
        req: [[0, 'all', [0]]],
        tags: [],
        vers: []
      }
    };

    const decks = {
      '1': {
        id: 1,
        name: 'Default',
        mod: nowSec,
        usn: 0,
        lrnToday: [0, 0],
        revToday: [0, 0],
        newToday: [0, 0],
        timeToday: [0, 0],
        collapsed: false,
        browserCollapsed: false,
        desc: '',
        dyn: 0,
        conf: 1,
        extendNew: 0,
        extendRev: 0
      },
      [String(deckId)]: {
        id: deckId,
        name: deckName,
        mod: nowSec,
        usn: -1,
        lrnToday: [0, 0],
        revToday: [0, 0],
        newToday: [0, 0],
        timeToday: [0, 0],
        collapsed: false,
        browserCollapsed: false,
        desc: 'Exported from MedHooks — student-run medical mnemonics library',
        dyn: 0,
        conf: 1,
        extendNew: 0,
        extendRev: 0
      }
    };

    const dconf = {
      '1': {
        id: 1,
        mod: nowSec,
        name: 'Default',
        usn: 0,
        maxTaken: 60,
        autoplay: true,
        timer: 0,
        replayq: true,
        new: { bury: false, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 0], order: 1, perDay: 20 },
        rev: { bury: false, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2 },
        lapse: { delays: [10], leeAction: 1, leeFails: 8, minInt: 1, mult: 0 }
      }
    };

    db.run(
      'INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, -1, 0, ?, ?, ?, ?, ?)',
      [nowSec, nowMs, nowMs, JSON.stringify(conf), JSON.stringify(models), JSON.stringify(decks), JSON.stringify(dconf), '{}']
    );

    const mediaMap = {};
    const zipEntries = [];
    let mediaIndex = 0;

    posts.forEach((post, idx) => {
      let mediaFilename = null;
      const decoded = Array.isArray(resolvedMedia) && resolvedMedia[idx]
        ? resolvedMedia[idx]
        : (post.imageData ? dataUrlToBytes(post.imageData) : null);
      if (decoded && decoded.bytes && decoded.ext) {
        mediaFilename = `medhooks-${sanitizeFilename(post.id || idx)}.${decoded.ext}`;
        mediaMap[String(mediaIndex)] = mediaFilename;
        zipEntries.push({ name: String(mediaIndex), data: decoded.bytes });
        mediaIndex += 1;
      }

      const fields = buildAnkiNoteFields(post, { mediaFilename });
      const noteId = nowMs + idx * 2;
      const cardId = noteId + 1;
      const guid = `mh-${sanitizeFilename(post.id || idx)}-${noteId.toString(36)}`.slice(0, 24);
      const tagStr = ` ${fields.tags.join(' ')} `;
      const flds = `${fields.front}\x1f${fields.back}`;
      const sfld = String(post.title || 'MedHooks Mnemonic').trim();
      const csum = simpleHashId(sfld);

      db.run(
        'INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, ?, 0, ?)',
        [noteId, guid, modelId, nowSec, tagStr, flds, sfld, csum, '']
      );
      db.run(
        'INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, 0, 0, ?, 0, 2500, 0, 0, 0, 0, 0, 0, ?)',
        [cardId, noteId, deckId, nowSec, idx + 1, '']
      );
    });

    const sqliteBytes = db.export();
    db.close();

    zipEntries.unshift(
      { name: 'collection.anki2', data: sqliteBytes },
      { name: 'media', data: JSON.stringify(mediaMap) }
    );

    return buildZipArchive(zipEntries);
  }

  function loadSqlJs() {
    if (typeof window === 'undefined') return Promise.reject(new Error('No browser window'));
    if (typeof window.initSqlJs === 'function') {
      return window.initSqlJs({ locateFile: f => `${SQL_JS_CDN}/${f}` });
    }
    if (!sqlPromise) {
      sqlPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${SQL_JS_CDN}/sql-wasm.js`;
        script.async = true;
        script.onload = () => {
          if (typeof window.initSqlJs === 'function') {
            window.initSqlJs({ locateFile: f => `${SQL_JS_CDN}/${f}` }).then(resolve, reject);
          } else {
            reject(new Error('initSqlJs unavailable'));
          }
        };
        script.onerror = () => reject(new Error('Failed to load sql.js'));
        document.head.appendChild(script);
      });
    }
    return sqlPromise;
  }

  function triggerDownload(bytesOrText, filename, mimeType) {
    const blob = new Blob([bytesOrText], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function exportPostsToAnki(posts, options = {}) {
    const list = Array.isArray(posts) ? posts.filter(Boolean) : [];
    if (list.length === 0) {
      throw new Error('No cards to export.');
    }
    const baseName = sanitizeFilename(options.filename || (list.length === 1 ? `${list[0].id || 'card'}-${list[0].title || ''}` : 'medhooks-saved-deck'));
    const deckName = options.deckName || 'MedHook';
    const resolvedMedia = await Promise.all(list.map(post => resolvePostMedia(post, options)));
    const mediaCount = resolvedMedia.filter(Boolean).length;

    try {
      const SQL = await loadSqlJs();
      const apkgBytes = buildAnkiApkgBytes(list, SQL, deckName, resolvedMedia);
      triggerDownload(apkgBytes, `${baseName}.apkg`, 'application/apkg');
      return { format: 'apkg', filename: `${baseName}.apkg`, count: list.length, mediaCount };
    } catch (err) {
      // Offline / blocked-CDN fallback: Anki's native tab-separated import with tags
      const txt = buildAnkiTxtExport(list);
      triggerDownload(txt, `${baseName}-anki.txt`, 'text/tab-separated-values;charset=utf-8');
      return { format: 'txt', filename: `${baseName}-anki.txt`, count: list.length, mediaCount: 0 };
    }
  }

  return {
    escapeHtml,
    normalizeAnkiTags,
    sanitizeFilename,
    extFromMime,
    dataUrlToBytes,
    resolvePostMedia,
    buildAnkiNoteFields,
    buildAnkiTxtExport,
    buildZipArchive,
    crc32,
    buildAnkiApkgBytes,
    exportPostsToAnki
  };
});
