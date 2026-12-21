/* Icone di Schengly al posto delle emoji: tratto sottile, stesso stile delle icone della barra in basso.
   Le emoji restano nel codice delle pagine; questo script le sostituisce quando compaiono. */
(() => {
  const dots = (r, n, cx = 12, cy = 12) => Array.from({length: n}, (_, i) => {
    const a = i / n * Math.PI * 2 - Math.PI / 2;
    return `M${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}h0`;
  }).join('');
  const I = {
    cap: '<path d="M2 9.5 12 4.5l10 5-10 5z"/><path d="M6 11.5v4.8c3.3 2.6 8.7 2.6 12 0v-4.8"/><path d="M22 9.5v5.5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 21H20v-3"/><path d="M8.5 7.5h7"/>',
    ai: '<path d="M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    pen: '<path d="M4 20h4.2L19.4 8.8a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 15.8z"/><path d="M13.5 6.5l4 4"/>',
    chat: '<path d="M20.5 11.5a8 8 0 0 1-11.7 7.1L4 19.8l1.2-4.4a8 8 0 1 1 15.3-3.9z"/><path d="M8.5 11.5h0M12.5 11.5h0M16.5 11.5h0" stroke-width="2.4"/>',
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
    chart: '<path d="M3 20.5h18"/><path d="M6.5 17v-5M12 17V6.5M17.5 17v-8"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 16.5h5"/>',
    map: '<path d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5z"/><path d="M9 4.5v13M15 6.5v13"/>',
    heart: '<path d="M12 20s-7.5-4.6-9.2-9.4A5 5 0 0 1 12 7.3a5 5 0 0 1 9.2 3.3C19.5 15.4 12 20 12 20z"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5v-.8a7.5 7.5 0 0 1 15 0v.8"/>',
    out: '<path d="M14.5 4H19a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4.5"/><path d="m9.5 8-4 4 4 4"/><path d="M5.5 12H15"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3.4 3.2 14.6 0 18M12 3c-3.2 3.4-3.2 14.6 0 18"/>',
    euro: '<path d="M17.5 6.6A7 7 0 1 0 17.5 17.4"/><path d="M4 10h9.5M4 14h9.5"/>',
    eu: `<path d="${dots(8, 12)}" stroke-width="2.3"/>`,
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    idea: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.1v.1h5v-.1c0-.8.4-1.5 1.1-2.1A6 6 0 0 0 12 3z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    link: '<path d="M7 17 17 7M9 7h8v8"/>',
    shield: '<path d="M12 3 19.5 6v5.5c0 4.6-3.2 8.1-7.5 9.5-4.3-1.4-7.5-4.9-7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h0" stroke-width="2.6"/>',
    plane: '<path d="M21 4 10.5 14.5"/><path d="M21 4l-6.5 17-4-6.5L4 10.5z"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    cart: '<path d="M3 4h2.5l2.2 11h10.6l2-8H6.6"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    sync: '<path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5"/><path d="M19.5 4v5h-5M4.5 20v-5h5"/>',
    star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/>',
    alert: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4M12 17h0" stroke-width="2"/>',
    people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5v-.5a6 6 0 0 1 12 0v.5"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.5 13.6A6 6 0 0 1 21 19v.5"/>',
    party: '<path d="M4 20 8.5 8.5l7 7z"/><path d="M13 4.5c0 1.5 1 2 1 3.5M17 7l2-1M19.5 11.5c-1.4 0-2 .8-3.5.8"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    building: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6M9 11h0M15 11h0" stroke-width="1.7"/>',
    hand: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V5a1.5 1.5 0 0 1 3 0v5.5M14 10.5V6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7 6 6 0 0 1-5.2-3L3.5 15a1.5 1.5 0 0 1 2.6-1.5L8 16"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 1.8-1 1.3-2.2-.6-1.4.3-2.8 1.8-2.8H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><path d="M7.5 11.5h0M10 7.5h0M14.5 7.5h0" stroke-width="2.4"/>',
  };
  const MAP = {
    '🎓': 'cap', '📚': 'book', '🤖': 'ai', '📝': 'pen', '💬': 'chat', '🏠': 'home', '📊': 'chart', '✉': 'mail', '📄': 'doc',
    '📋': 'doc', '🗺': 'map', '❤': 'heart', '👤': 'user', '↪': 'out', '🌍': 'globe', '💶': 'euro', '🇪🇺': 'eu', '⏱': 'clock',
    '⏰': 'clock', '💡': 'idea', '✓': 'check', '✅': 'check', '↗': 'link', '◇': 'shield', '🎯': 'target', '✈': 'plane',
    '🔔': 'bell', '📍': 'pin', '🛒': 'cart', '🔄': 'sync', '★': 'star', '⚠': 'alert', '👥': 'people', '🎉': 'party',
    '🔍': 'search', '🏛': 'building', '🏢': 'building', '🙌': 'hand', '👋': 'hand', '🎨': 'palette',
  };
  const RX = new RegExp('(' + Object.keys(MAP).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\uFE0F?', 'gu');
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'TITLE', 'svg', 'SVG', 'CODE']);
  const icon = name => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'sch-ico sch-ico-' + name);
    s.innerHTML = I[name]; return s;
  };
  function swap(node) {
    const text = node.nodeValue; RX.lastIndex = 0;
    if (!RX.test(text)) return; RX.lastIndex = 0;
    const p = node.parentNode; if (!p || SKIP.has(p.nodeName) || p.closest?.('[contenteditable],.sch-ico-keep')) return;
    const frag = document.createDocumentFragment(); let last = 0, m;
    while ((m = RX.exec(text))) {
      if (m.index > last) frag.append(text.slice(last, m.index));
      frag.append(icon(MAP[m[1]])); last = m.index + m[0].length;
    }
    if (last < text.length) frag.append(text.slice(last));
    p.replaceChild(frag, node);
  }
  function walk(root) {
    if (root.nodeType === 3) return swap(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    let n; while ((n = w.nextNode())) list.push(n);
    list.forEach(swap);
  }
  const style = document.createElement('style');
  style.textContent = `
    .sch-ico{width:1.1em;height:1.1em;flex:none;display:inline-block;vertical-align:-.17em;fill:none;stroke:currentColor;
      stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    .rc-ico,.feat-ico,.step-ico,.mc-ico{color:#1f5f6b}
    .rc-ico .sch-ico,.feat-ico .sch-ico,.step-ico .sch-ico,.mc-ico .sch-ico{width:1em;height:1em;vertical-align:middle;stroke-width:1.5}
    html[data-theme="night"] .rc-ico,html[data-theme="night"] .feat-ico,html[data-theme="night"] .step-ico,html[data-theme="night"] .mc-ico{color:#e9cf9b}
    .step-ico{color:#e9cf9b}
    .sidebar .ico{color:#e9cf9b}
    .sidebar .ico .sch-ico{width:1.05em;height:1.05em;vertical-align:-.2em}
    .sch-ico-heart{color:#e0796f;fill:currentColor;stroke:none}`;
  const start = () => {
    document.head.append(style); walk(document.body);
    new MutationObserver(list => {
      for (const r of list) {
        if (r.type === 'characterData') swap(r.target);
        else r.addedNodes.forEach(walk);
      }
    }).observe(document.body, {subtree: true, childList: true, characterData: true});
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();
