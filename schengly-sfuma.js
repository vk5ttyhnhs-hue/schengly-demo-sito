/* Passaggio «Sfuma» v3: uscita verso il colore di fondo, arrivo appena la pagina è pronta.
   Va caricato nel <head> senza defer, così la nuova pagina parte già trasparente. */
(() => {
  const KEY = 'schengly_sfuma_v3', root = document.documentElement;
  const PAGES = /\/(?:index|dashboard_studente|accesso-uda|registrazione)\.html$|\/$/;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state = null;
  try { state = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (_) {}

  // Arrivo: stesso colore di fondo della pagina lasciata, poi la nuova emerge.
  if (state && Date.now() - state.t < 4000 && !reduced()) {
    if (state.bg) root.style.backgroundColor = state.bg;
    root.classList.add('sch-in');
    let done = false;
    const reveal = () => {
      if (done) return; done = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        root.classList.add('sch-in-go');
        setTimeout(() => { root.classList.remove('sch-in', 'sch-in-go'); root.style.backgroundColor = ''; }, 420);
      }));
    };
    addEventListener('DOMContentLoaded', reveal);
    setTimeout(reveal, 1500);
  }

  // Uscita: la pagina sfuma, poi si cambia pagina.
  function go(url, replace) {
    if (reduced() || root.classList.contains('sch-out')) { replace ? location.replace(url) : (location.href = url); return; }
    const bg = getComputedStyle(document.body).backgroundColor;
    root.style.backgroundColor = bg;
    try { sessionStorage.setItem(KEY, JSON.stringify({t: Date.now(), bg})); } catch (_) {}
    root.classList.add('sch-out');
    setTimeout(() => { replace ? location.replace(url) : (location.href = url); }, 200);
  }
  window.schenglySfuma = go;

  addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !PAGES.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) return; // stessa pagina: solo il #
    e.preventDefault();
    go(url.href);
  });

  // Ritorno con il gesto indietro dalla cache: la pagina non deve restare trasparente.
  addEventListener('pageshow', e => {
    if (e.persisted) { root.classList.remove('sch-out', 'sch-in', 'sch-in-go'); root.style.backgroundColor = ''; }
  });
})();
