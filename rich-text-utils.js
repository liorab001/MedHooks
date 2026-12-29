(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MedHooksRichText = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'MARK', 'SPAN', 'BR', 'DIV', 'P', 'FONT']);
  const ALLOWED_DIRS = new Set(['auto', 'rtl', 'ltr']);
  const ALLOWED_STYLES = new Set([
    'color',
    'background-color',
    'font-size',
    'font-weight',
    'font-style',
    'text-decoration',
    'text-align'
  ]);
  const SAFE_STYLE_VALUE = /^(?:#[0-9a-f]{3,8}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)|rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*[\d.]+\s*\)|[a-z0-9.\s%-]+)$/i;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hasHebrew(text) {
    return /[\u0590-\u05FF]/.test(String(text || ''));
  }

  function detectTextDir(text) {
    const clean = stripHtmlToText(text);
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (/[\u0590-\u05FF\u0600-\u06FF]/.test(ch)) return 'rtl';
      if (/[A-Za-z]/.test(ch)) return 'ltr';
    }
    return 'auto';
  }

  function stripHtmlToText(html) {
    return String(html == null ? '' : html)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(?:div|p)>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sanitizeStyle(styleStr) {
    if (!styleStr) return '';
    const out = [];
    const parts = String(styleStr).split(';');
    for (const part of parts) {
      const idx = part.indexOf(':');
      if (idx === -1) continue;
      const prop = part.slice(0, idx).trim().toLowerCase();
      const val = part.slice(idx + 1).trim();
      if (!ALLOWED_STYLES.has(prop)) continue;
      if (!val || /url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;
      if (!SAFE_STYLE_VALUE.test(val)) continue;
      out.push(`${prop}:${val}`);
    }
    return out.join(';');
  }

  function sanitizeRichHtml(rawHtml) {
    const input = String(rawHtml == null ? '' : rawHtml);
    if (!input) return '';

    // Fast path for plain text without angle brackets
    if (!/[<>]/.test(input)) {
      return escapeHtml(input);
    }

    if (typeof DOMParser !== 'undefined') {
      const doc = new DOMParser().parseFromString(`<div>${input}</div>`, 'text/html');
      const container = doc.body.firstChild;
      if (!container) return escapeHtml(stripHtmlToText(input));

      const serializeNode = node => {
        if (node.nodeType === 3) return escapeHtml(node.nodeValue || '');
        if (node.nodeType !== 1) return '';
        const tag = node.tagName.toUpperCase();
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
          return '';
        }
        const children = Array.from(node.childNodes).map(serializeNode).join('');
        if (!ALLOWED_TAGS.has(tag)) return children;
        if (tag === 'BR') return '<br />';

        const attrs = [];
        const dirVal = (node.getAttribute('dir') || '').trim().toLowerCase();
        if (ALLOWED_DIRS.has(dirVal)) attrs.push(`dir="${dirVal}"`);

        const safeStyle = sanitizeStyle(node.getAttribute('style') || '');
        if (safeStyle) attrs.push(`style="${escapeHtml(safeStyle)}"`);

        if (tag === 'FONT') {
          const fc = (node.getAttribute('color') || '').trim();
          const fs = (node.getAttribute('size') || '').trim();
          const extraStyles = [];
          if (fc && SAFE_STYLE_VALUE.test(fc)) extraStyles.push(`color:${fc}`);
          if (fs === '2') extraStyles.push('font-size:0.85em');
          if (fs === '3') extraStyles.push('font-size:1em');
          if (fs === '4') extraStyles.push('font-size:1.15em');
          if (fs === '5') extraStyles.push('font-size:1.3em');
          const combined = [safeStyle, ...extraStyles].filter(Boolean).join(';');
          const attrStr = [
            dirVal && ALLOWED_DIRS.has(dirVal) ? `dir="${dirVal}"` : '',
            combined ? `style="${escapeHtml(combined)}"` : ''
          ].filter(Boolean).join(' ');
          return `<span${attrStr ? ` ${attrStr}` : ''}>${children}</span>`;
        }

        const lower = tag.toLowerCase();
        return `<${lower}${attrs.length ? ` ${attrs.join(' ')}` : ''}>${children}</${lower}>`;
      };

      return Array.from(container.childNodes).map(serializeNode).join('');
    }

    // Node/non-DOM fallback: strip dangerous tags and attributes safely
    return input
      .replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (match, tag, rawAttrs) => {
        const upper = tag.toUpperCase();
        if (!ALLOWED_TAGS.has(upper)) return '';
        if (match.startsWith('</')) return `</${upper.toLowerCase()}>`;
        if (upper === 'BR') return '<br />';
        const attrs = [];
        const dirMatch = rawAttrs.match(/\bdir\s*=\s*["']?(auto|rtl|ltr)["']?/i);
        if (dirMatch) attrs.push(`dir="${dirMatch[1].toLowerCase()}"`);
        const styleMatch = rawAttrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (styleMatch) {
          const safeStyle = sanitizeStyle(styleMatch[1] || styleMatch[2] || '');
          if (safeStyle) attrs.push(`style="${escapeHtml(safeStyle)}"`);
        }
        return `<${upper.toLowerCase()}${attrs.length ? ` ${attrs.join(' ')}` : ''}>`;
      });
  }

  return {
    escapeHtml,
    hasHebrew,
    detectTextDir,
    stripHtmlToText,
    sanitizeStyle,
    sanitizeRichHtml
  };
});
