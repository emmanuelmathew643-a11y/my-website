import { useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { dictionaries } from './translations';

// Tags whose text content should never be machine-translated.
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT']);

// Each entry remembers the English source (`src`) and the value we last wrote
// into the DOM (`out`), so we can tell a React re-render apart from a stale
// translation when the language changes.
const originalText = new WeakMap(); // Text node -> { src, out }
const originalAttrs = new WeakMap(); // Element -> { [attr]: { src, out } }

const ATTRS = ['placeholder', 'title', 'aria-label'];

function dictFor(lang) {
  return lang === 'en' ? null : dictionaries[lang] || null;
}

// Translate the trimmed core of a string while preserving surrounding whitespace.
function render(src, dict) {
  if (!dict || src == null) return src;
  const match = src.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return src;
  const [, lead, core, trail] = match;
  if (!core) return src;
  const translated = dict[core];
  return translated != null ? lead + translated + trail : src;
}

// Reconcile a DOM value with its stored record. Handles React re-renders
// (which reset the value to English) and language switches transparently.
function sync(current, getRec, setRec, apply, dict) {
  if (current == null) return;
  let rec = getRec();
  if (!rec) {
    rec = { src: current, out: current };
    setRec(rec);
  } else if (current !== rec.out && current !== rec.src) {
    // Neither our last output nor the known source: React rendered a new value.
    rec.src = current;
    rec.out = current;
  }
  const next = render(rec.src, dict);
  if (next !== current) apply(next);
  rec.out = next;
}

function isSkipped(el) {
  if (!el) return false;
  if (SKIP_TAGS.has(el.tagName)) return true;
  // Allow opt-out with a data attribute anywhere up the tree.
  return !!(el.closest && el.closest('[data-i18n-skip]'));
}

function processTextNode(node, dict) {
  if (isSkipped(node.parentElement)) return;
  sync(
    node.nodeValue,
    () => originalText.get(node),
    (rec) => originalText.set(node, rec),
    (v) => { node.nodeValue = v; },
    dict
  );
}

function processElementAttrs(el, dict) {
  if (isSkipped(el)) return;
  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    let store = originalAttrs.get(el);
    if (!store) { store = {}; originalAttrs.set(el, store); }
    sync(
      el.getAttribute(attr),
      () => store[attr],
      (rec) => { store[attr] = rec; },
      (v) => { el.setAttribute(attr, v); },
      dict
    );
  }
}

// Walk a subtree, translating text nodes and translatable attributes.
function translateTree(root, dict) {
  if (!root) return;
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root, dict);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  if (isSkipped(root)) return;

  processElementAttrs(root, dict);

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          return SKIP_TAGS.has(node.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
        if (isSkipped(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    }
  );

  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeType === Node.TEXT_NODE) processTextNode(node, dict);
    else processElementAttrs(node, dict);
  }
}

/**
 * Translates the whole application at runtime by observing the DOM. Any string
 * present as a key in the active language's dictionary is swapped in place, so
 * pages that hardcode English text are translated without editing each file.
 */
export default function AutoTranslate() {
  const { language } = useTheme();

  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return undefined;

    let scheduled = false;
    let queue = [];

    const flush = () => {
      scheduled = false;
      const roots = queue;
      queue = [];
      const dict = dictFor(language);
      for (const r of roots) {
        try { translateTree(r, dict); } catch { /* node likely detached */ }
      }
    };

    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(flush);
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => queue.push(n));
        } else if (m.type === 'characterData') {
          queue.push(m.target);
        } else if (m.type === 'attributes' && ATTRS.includes(m.attributeName)) {
          queue.push(m.target);
        }
      }
      if (queue.length) schedule();
    });

    // Initial full pass for the current language.
    translateTree(document.body, dictFor(language));

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });

    return () => observer.disconnect();
  }, [language]);

  return null;
}
