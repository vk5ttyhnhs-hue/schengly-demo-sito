/* SCHENGLY_PULIZIA_V1 — nessuna parte dimostrativa visibile, nessun dato inventato presentato come vero.
 * - La registrazione dimostrativa (codice finto) porta all'accesso vero con email, o al portale docente.
 * - Community, Alloggi, Mercatino e Convalide mostravano contenuti inventati: ora dicono «In arrivo».
 * - Notifiche, canali chat, «persone online» e «+ Pubblica» erano finti: nascosti.
 * Va caricato nel <head>, senza defer.
 */
(() => {
  'use strict';
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  if (page === 'registrazione.html') {
    const role = new URLSearchParams(location.search).get('role');
    location.replace(role === 'universita' ? 'dashboard_coordinatore.html' : 'accesso-uda.html');
    return;
  }
  if (page !== 'dashboard_studente.html') return;

  const COMING = {
    community: ['Community', 'Feed e canali con gli studenti Erasmus della tua città.'],
    alloggi: ['Alloggi', 'Residenze e stanze nella tua città Erasmus, con filtri per budget e quartiere.'],
    mercatino: ['Mercatino', 'Compra e vendi oggetti tra studenti Erasmus.'],
    convalidhe: ['Convalide', 'Gli esami riconosciuti ai Learning Agreement approvati dai docenti compariranno qui.'],
  };

  const style = document.createElement('style');
  style.textContent = `
    ${Object.keys(COMING).map(id => `#panel-${id} > :not(.schengly-in-arrivo)`).join(',\n    ')},
    .nwrap, .tb-btn.p, .sb-geo, .ch-item, .sb-sec[data-pulizia="chat"], .sb-badge[data-pulizia="finto"] { display: none !important; }
    .schengly-in-arrivo { max-width: 560px; margin: 48px auto; padding: 32px 28px; border-radius: 18px; text-align: center;
      background: var(--surface, #fff); border: 1px solid rgba(24, 52, 79, .12); color: var(--heading, #17344c); }
    .schengly-in-arrivo .sia-pill { display: inline-block; font-size: .72rem; letter-spacing: .08em; text-transform: uppercase;
      padding: 4px 12px; border-radius: 999px; background: rgba(201, 168, 76, .16); color: #8a6a17; font-weight: 700; }
    .schengly-in-arrivo h3 { margin: 14px 0 8px; font-size: 1.35rem; }
    .schengly-in-arrivo p { margin: 0; line-height: 1.5; opacity: .8; }`;
  document.head.append(style);

  function apply() {
    for (const [id, [title, text]] of Object.entries(COMING)) {
      const panel = document.getElementById('panel-' + id);
      if (!panel || panel.querySelector('.schengly-in-arrivo')) continue;
      const card = document.createElement('section');
      card.className = 'schengly-in-arrivo';
      card.innerHTML = '<span class="sia-pill">In arrivo</span><h3></h3><p></p>';
      card.querySelector('h3').textContent = title;
      card.querySelector('p').textContent = text;
      panel.prepend(card);
    }
    for (const sec of document.querySelectorAll('.sb-sec')) if (/Canali Chat/i.test(sec.textContent)) sec.dataset.pulizia = 'chat';
    // Contatore inventato nel menu (community «LIVE»; quello dei bandi lo aggiorna calls.js).
    for (const badge of document.querySelectorAll('.sb-link .sb-badge')) {
      if (/^LIVE$/.test(badge.textContent.trim())) badge.dataset.pulizia = 'finto';
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, {once: true});
  else apply();
})();
