/* SCHENGLY_ROLLOUT_V1 — prima versione pubblica: accesso, «l'IA legge il bando», guida e account.
 * Si attiva da solo quando il Cloud risponde /health con "rollout": true (SCHENGLY_ROLLOUT=1).
 * Con il Cloud normale non cambia niente. Va caricato nel <head>, senza defer, per evitare lampi.
 */
(() => {
  'use strict';
  const KEY = 'schengly_rollout_v1';
  const DEFAULT_BACKEND = 'http://127.0.0.1:8787';
  const BACKEND = /^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/(?:www\.)?schengly\.it)$/;
  const PANELS = ['bandi', 'guida', 'profilo', 'privacy'];
  const root = document.documentElement;
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  // SCHENGLY_HOST_MIGRATION: il Mac ora si chiama «schengly»; chi aveva salvato il vecchio indirizzo resta collegato.
  try {
    if (localStorage.getItem('schengly_cloud_backend_v1') === 'http://0.invalid') {
      localStorage.setItem('schengly_cloud_backend_v1', 'http://127.0.0.1:8787');
    }
  } catch (_) { /* archivio non disponibile */ }
  // SCHENGLY_SITO_PUBBLICO: aperta da schengly.it, l'app usa lo stesso indirizzo per il Cloud.
  try { if (/^https:\/\/(?:www\.)?schengly\.it$/.test(location.origin)) localStorage.setItem('schengly_cloud_backend_v1', location.origin); } catch (_) { /* archivio non disponibile */ }
  const on = read(KEY) === '1';

  if (on) {
    root.classList.add('schengly-rollout');
    if (page === 'registrazione.html') { location.replace('accesso-uda.html'); return; }
  }

  // SCHENGLY_ROLLOUT_GATE: l'area studente si apre solo con una sessione del Cloud, non con i vecchi segnali della demo.
  const TOKEN = 'schengly_cloud_token_v1';
  const clearAccess = () => {
    for (const store of [localStorage, sessionStorage]) {
      try { for (const key of ['schengly_demo_access', 'schengly_role']) store.removeItem(key); } catch (_) { /* archivio non disponibile */ }
    }
  };
  const gate = () => {
    if (read(TOKEN)) return true;
    clearAccess();
    if (page !== 'dashboard_studente.html') return true;
    root.style.visibility = 'hidden';
    location.replace('accesso-uda.html');
    return false;
  };
  if (on) {
    if (!gate()) return;
    window.addEventListener('pageshow', event => { if (event.persisted) gate(); });
  }

  // Lo stato vero arriva dal Cloud; se cambia, la pagina si ricarica una volta con quello giusto.
  const saved = read('schengly_cloud_backend_v1');
  const base = saved && BACKEND.test(saved) ? saved : DEFAULT_BACKEND;
  fetch(base + '/health', {cache: 'no-store'})
    .then(r => r.ok ? r.json() : null)
    .then(health => {
      if (!health || health.status !== 'ok') return;
      const now = health.rollout === true;
      try { localStorage.setItem(KEY, now ? '1' : '0'); } catch (_) { return; }
      if (now !== on) location.reload();
    })
    .catch(() => {});

  if (!on) return;

  // Sessione scaduta o revocata: solo un 401 del Cloud chiude l'area, non l'assenza di rete.
  const token = read(TOKEN);
  if (token && (page === 'dashboard_studente.html' || page === 'index.html' || page === '')) {
    fetch(base + '/me', {cache: 'no-store', headers: {Authorization: 'Bearer ' + token}})
      .then(r => {
        if (r.status !== 401 || read(TOKEN) !== token) return;
        try { localStorage.removeItem(TOKEN); } catch (_) { return; }
        if (page === 'dashboard_studente.html') gate(); else { clearAccess(); location.reload(); }
      })
      .catch(() => {});
  }

  const css = `
    html.schengly-rollout #schengly-motion-lab-test,
    html.schengly-rollout .recensioni-esempio,
    html.schengly-rollout a[href*="role=universita"],
    html.schengly-rollout .sb-sec, html.schengly-rollout .ch-item, html.schengly-rollout .sb-geo,
    html.schengly-rollout .demo-note, html.schengly-rollout .nwrap, html.schengly-rollout .tb-btn.p, html.schengly-rollout .profile-header,
    html.schengly-rollout .smv2-bottom button[data-target="home"],
    html.schengly-rollout .smv2-bottom button[data-target="libretto"],
    html.schengly-rollout .smv2-bottom button[data-target="la"],
    html.schengly-rollout .sb-link[data-rollout="off"],
    /* Prima versione: nella pagina Bandi resta solo «l'IA legge il bando», senza il catalogo dei bandi. */
    html.schengly-rollout #panel-bandi > :not(.ai-module),
    html.schengly-rollout [data-rollout-hidden] { display: none !important; }
    html.schengly-rollout .schengly-rollout-note { font-size: .78rem; line-height: 1.45; opacity: .78; margin-top: 10px; }`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const text = (selector, value) => { const el = document.querySelector(selector); if (el && el.textContent !== value) el.textContent = value; };
  const hide = el => el && el.setAttribute('data-rollout-hidden', '');

  function index() {
    // Tutti i «registrati» portano all'accesso con l'email universitaria.
    for (const a of document.querySelectorAll('a[href^="registrazione.html"]')) {
      // L'area università non fa parte della prima versione: il collegamento sparisce, non cambia indirizzo.
      if (a.getAttribute('href').includes('role=universita')) hide(a);
      else a.setAttribute('href', read(TOKEN) ? 'dashboard_studente.html#bandi' : 'accesso-uda.html');
    }
    const reviews = document.querySelector('.recensioni-esempio');
    if (reviews) hide(reviews.closest('section') || reviews);
  }

  function access() {
    text('header h1', 'Accedi a Schengly');
    text('header p', 'Usa la tua email @studenti.unich.it: ti mandiamo un codice di 6 cifre.');
    const back = document.querySelector('header a');
    if (back) { back.textContent = '← Indietro'; back.setAttribute('href', 'index.html'); }
    hide(document.getElementById('modeHelp'));
    hide(document.getElementById('server')?.closest('section'));
    const email = document.getElementById('email');
    if (email && /^(prova|test|demo|esempio)@/.test(email.value)) email.value = '';
    if (email) email.placeholder = 'nome.cognome@studenti.unich.it';
    for (const option of document.querySelectorAll('#course option')) {
      if (/dimostrazione/i.test(option.textContent)) option.textContent = 'Altro corso';
    }
    text('label[for="course"]', 'Corso di laurea');
    const titles = {'2 · Inserisci l\'email': 'La tua email', '3 · Verifica il codice': 'Il codice'};
    for (const h2 of document.querySelectorAll('main h2')) if (titles[h2.textContent]) h2.textContent = titles[h2.textContent];
    const fix = () => {
      text('#emailLabel', 'Email universitaria');
      text('#send', 'Invia il codice');
      text('#verifyIntro', 'Controlla la tua email universitaria (anche Spam). Il codice scade dopo 5 minuti.');
    };
    fix();
    new MutationObserver(fix).observe(document.body, {subtree: true, childList: true, characterData: true});
    const success = document.getElementById('successPane');
    if (success) for (const p of success.querySelectorAll('p:not(:first-of-type), button, a')) hide(p);
    text('.tiny', 'Schengly è un progetto di studenti, non un servizio ufficiale dell’Università G. d’Annunzio. ' +
                  'La lettura dei bandi è fatta da un’intelligenza artificiale: verifica sempre sul bando ufficiale.');
  }

  function dashboard() {
    // «Indietro» dalla prima schermata riporta alla pagina iniziale, con lo stesso passaggio Sfuma.
    document.addEventListener('click', e => {
      if (!e.target.closest?.('#student-back')) return;
      if (history.state?.schengly && history.state.depth > 0) return;
      e.preventDefault(); e.stopImmediatePropagation();
      (window.schenglySfuma || (u => { location.href = u; }))('index.html');
    }, true);
    for (const link of document.querySelectorAll('.sb-link')) {
      const match = (link.getAttribute('onclick') || '').match(/showPanel\('([^']+)'/);
      if (match && !PANELS.includes(match[1])) link.dataset.rollout = 'off';
      if (match && match[1] === 'bandi') link.querySelector('.sb-badge')?.remove();
    }
    // «L'IA legge il bando» è la funzione principale: in cima alla pagina Bandi.
    const bandi = document.getElementById('panel-bandi');
    const ai = bandi?.querySelector('.ai-module');
    if (ai && bandi.firstElementChild !== ai) bandi.prepend(ai);
    for (const b of document.querySelectorAll('#panel-profilo > button'))
      if (b.textContent.trim() === 'Modifica università e facoltà') b.dataset.rolloutHidden = '';
    text('.sb-urole', '🎓 Profilo studente');
    text('#sca-title', 'Il mio account');
    const intro = document.querySelector('#sca-title + p');
    if (intro) intro.textContent = 'I dati del tuo account Schengly, salvati sul Cloud.';
    text('#sca-delete-title', 'Elimina il tuo account');
    for (const p of document.querySelectorAll('.sca-danger p')) {
      if (p.textContent.includes('funzione di prova')) p.textContent = p.textContent.replace(/\s*È una funzione di prova[^.]*\./, '');
    }
    // Solo le sezioni della prima versione: qualunque altro pannello riporta ai Bandi.
    const toBandi = () => {
      const active = document.querySelector('#mainContent > .panel.active');
      const id = active?.id.replace(/^panel-/, '');
      if (id && !PANELS.includes(id) && typeof window.showPanel === 'function') {
        window.showPanel('bandi', document.querySelector('.sb-link[onclick*="\'bandi\'"]'));
      }
    };
    toBandi();
    for (const panel of document.querySelectorAll('#mainContent > .panel')) {
      new MutationObserver(toBandi).observe(panel, {attributes: true, attributeFilter: ['class']});
    }
  }

  function apply() {
    if (page === 'index.html' || page === '') index();
    else if (page === 'accesso-uda.html') access();
    else if (page === 'dashboard_studente.html') dashboard();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, {once: true});
  else apply();
})();
