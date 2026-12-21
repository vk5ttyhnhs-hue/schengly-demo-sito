/* Menu «Altro» fluido: numera le voci visibili, così entrano una dopo l'altra. */
(() => {
  const number = () => {
    let i = 0;
    for (const el of document.querySelectorAll('.sidebar .sb-logo, .sidebar .sb-user, .sidebar .sb-link'))
      if (getComputedStyle(el).display !== 'none') el.style.setProperty('--smf-i', i++);
  };
  addEventListener('DOMContentLoaded', number);
  addEventListener('load', number);
  new MutationObserver(m => { if (m.some(r => r.attributeName === 'class')) number(); })
    .observe(document.body || document.documentElement, {attributes: true, attributeFilter: ['class']});
})();
