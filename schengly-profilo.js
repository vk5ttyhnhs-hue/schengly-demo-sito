/* SCHENGLY_PROFILO_V1 — profilo studente della versione pubblica.
 * Disegna la pagina e usa i comandi già esistenti (foto, esportazione, uscita, eliminazione).
 * Il corso scelto resta solo su questo dispositivo, legato all'account che lo ha scelto.
 */
(() => {
  'use strict';
  const panel = document.getElementById('panel-profilo');
  if (!panel || !document.documentElement.classList.contains('schengly-rollout')) return;
  const KEY = 'schengly_corso_v1', $ = id => document.getElementById(id);
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const root = document.createElement('div');
  root.className = 'pf';
  root.innerHTML = `
    <section class="pf-me"><button type="button" class="pf-photo" id="pf-photo" aria-label="Cambia la foto. Resta solo su questo dispositivo"><span class="pf-face" id="pf-face"></span><i>${icon('<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.400"/>')}</i></button>
      <div><h2>Il tuo profilo</h2><p id="pf-email">Un momento…</p><button type="button" class="pf-link" id="pf-nophoto" hidden>Togli la foto</button></div></section>
    <section class="pf-trip" id="pf-trip" hidden><div class="pf-course"><h3 id="pf-course"></h3><button type="button" class="pf-link" data-pick>Cambia</button></div>
      <div class="pf-days"><b id="pf-n"></b><span id="pf-nl"></span></div><p id="pf-due"></p><button type="button" class="pf-main" id="pf-go">Vedi le tue sedi</button></section>
    <section class="pf-trip pf-ask" id="pf-ask" hidden><h3>Cosa studi?</h3><p>Scegli il tuo corso: ti mostriamo subito dove puoi andare in Erasmus.</p><button type="button" class="pf-main" data-pick>Scegli il corso</button></section>
    <p class="pf-say" id="pf-say" role="status"></p><button type="button" class="pf-link" id="pf-retry" hidden>Riprova</button>
    <ul class="pf-rows">
      <li><button type="button" id="pf-export" disabled>${icon('<path d="M12 4v11m-4.500-4.500L12 15l4.500-4.500M5 19.500h14"/>')}<span><strong>Scarica i miei dati</strong><small>Una copia dei dati del tuo account</small></span></button></li>
      <li><button type="button" id="pf-privacy">${icon('<path d="M12 3.500 5 6v5.500c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6z"/>')}<span><strong>Privacy</strong><small>Come usiamo i tuoi dati</small></span></button></li>
      <li><button type="button" id="pf-exit">${icon('<path d="M10 4.500H5v15h5M14 8l4 4-4 4m4-4H9.500"/>')}<span><strong>Esci</strong><small>Per rientrare ti mandiamo un codice via email</small></span></button></li></ul>
    <button type="button" class="pf-link pf-del" id="pf-del" hidden>Elimina il mio account</button>`;
  panel.prepend(root);
  const pick = document.createElement('dialog');
  pick.className = 'pf-pick';
  pick.setAttribute('aria-labelledby', 'pf-pick-t');
  pick.innerHTML = '<h3 id="pf-pick-t">Il tuo corso</h3><input type="search" id="pf-q" autocomplete="off" placeholder="Per esempio: psicologia" aria-label="Cerca il tuo corso"><ul id="pf-list"></ul><button type="button" class="pf-close">Chiudi</button>';
  document.body.append(pick);

  // Corso: vale solo per l'account che lo ha scelto, anche se il dispositivo è condiviso.
  let account = null, chosen = null, opened = false;
  const bandi = () => window.SchenglyBandi, ready = () => bandi()?.ready() || null;
  const exists = c => !!ready()?.areas.some(a => a.id === c.area && a.courses.includes(c.course));
  function load() {
    try { const c = JSON.parse(localStorage.getItem(KEY)); return c && account && c.id === account.id && exists(c) ? c : null; } catch (_) { return null; }
  }
  function save(c) {
    chosen = c;
    if (account) try { localStorage.setItem(KEY, JSON.stringify({id: account.id, area: c.area, course: c.course})); } catch (_) { /* resta fino alla chiusura */ }
    draw();
  }
  function draw() {
    const r = ready(), c = chosen;
    $('pf-trip').hidden = !r || !account || !c;
    $('pf-ask').hidden = !r || !account || !!c;
    if (!r || !c) return;
    $('pf-course').textContent = c.course;
    const now = new Date(), [y, m, d] = r.deadline.date.split('-').map(Number);
    const left = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    $('pf-n').textContent = left < 0 ? '' : left || 'Oggi';
    $('pf-nl').textContent = left < 0 ? 'Le domande sono chiuse' : left === 0 ? 'è l’ultimo giorno' : left === 1 ? 'giorno per fare domanda' : 'giorni per fare domanda';
    $('pf-due').textContent = `${left < 0 ? 'La scadenza era il' : 'Domande entro il'} ${window.SchenglyCloudApi.date(r.deadline.date)}, ore 23:59`;
  }
  function sync() {
    if (account && ready()) {
      if (chosen) save(chosen); else chosen = load();
      // Alla prima apertura si riparte dal corso già scelto, senza cercarlo di nuovo.
      if (chosen && !opened) { opened = true; bandi().open(chosen.area, chosen.course, true); }
    }
    draw();
  }
  // Foto salvata sul dispositivo, altrimenti l'iniziale dell'email.
  function face() {
    let data = '';
    try { data = localStorage.getItem('schengly_profile_photo_v1') || ''; } catch (_) { /* archivio non disponibile */ }
    const el = $('pf-face'), img = data && new Image();
    if (img) { img.src = data; img.alt = ''; }
    el.replaceChildren(img || (account ? account.email[0].toUpperCase() : ''));
    $('pf-nophoto').hidden = !data;
  }
  function onAccount(p) {
    if (p && account && p.id !== account.id || !p) { chosen = null; opened = false; }
    account = p || null;
    $('pf-email').textContent = p ? p.email : 'Non riesco a leggere il tuo account';
    face();
    $('pf-export').disabled = !p; $('pf-del').hidden = !p; $('pf-retry').hidden = !!p;
    sync();
  }
  window.addEventListener('schengly:account', e => onAccount(e.detail));
  window.addEventListener('schengly:bandi', sync);
  window.addEventListener('schengly:corso', e => { opened = true; save(e.detail); });

  function list() {
    const w = plain($('pf-q').value).split(/\s+/).filter(Boolean), ul = $('pf-list');
    const found = (ready()?.areas || []).flatMap(a => a.courses.map(c => ({a, c}))).filter(x => w.every(t => plain(x.c + ' ' + x.a.label).includes(t)))
      .sort((x, y) => x.c.localeCompare(y.c, 'it'));
    ul.replaceChildren(...found.map(x => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = x.c;
      b.onclick = () => { pick.close(); save({area: x.a.id, course: x.c}); opened = true; bandi().open(x.a.id, x.c, true, true); };
      li.append(b); return li;
    }));
    if (!found.length) { const li = document.createElement('li'); li.textContent = 'Questo corso non è negli elenchi del bando. Prova con una parola sola, oppure chiedi all’ufficio Erasmus.'; ul.append(li); }
  }
  for (const b of root.querySelectorAll('[data-pick]')) b.onclick = () => { $('pf-q').value = ''; list(); pick.showModal(); };
  $('pf-q').oninput = list;
  pick.querySelector('.pf-close').onclick = () => pick.close();
  $('pf-go').onclick = () => {
    window.showPanel('bandi', document.querySelector('.sb-link[onclick*="\'bandi\'"]'));
    bandi().open(chosen.area, chosen.course);
  };
  $('pf-privacy').onclick = () => window.showPanel('privacy', null);
  $('pf-export').onclick = () => $('sca-export').click();
  $('pf-retry').onclick = () => $('sca-refresh').click();
  $('pf-del').onclick = () => $('sca-delete-open').click();
  $('pf-exit').onclick = () => panel.querySelector('.logout-button')?.click();
  $('pf-photo').onclick = () => $('choose-avatar').click();
  $('pf-nophoto').onclick = () => $('remove-avatar').click();

  // I messaggi dei comandi esistenti arrivano qui, tranne quelli di servizio.
  const say = (id, skip) => { const el = $(id); if (el) new MutationObserver(() => { const t = el.textContent; $('pf-say').textContent = skip.includes(t) ? '' : t; }).observe(el, {childList: true, characterData: true, subtree: true}); };
  say('sca-status', ['Verifica in corso…', 'Profilo Cloud verificato.']);
  // La sezione della foto può caricarsi dopo questo file.
  const photo = () => { say('avatar-status', ['Preparo la foto…', 'Nessuna modifica alla foto.']); if ($('remove-avatar')) new MutationObserver(face).observe($('remove-avatar'), {attributes: true}); if ($('avatar-status')) new MutationObserver(face).observe($('avatar-status'), {childList: true}); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', photo, {once: true}); else photo();
  window.addEventListener('pageshow', face);
  window.addEventListener('storage', face);

  // Il profilo si apre sempre dall'inizio, anche arrivando da metà di un'altra pagina.
  let shown = panel.classList.contains('active');
  new MutationObserver(() => {
    const now = panel.classList.contains('active');
    if (now && !shown && $('mainContent')) { $('pf-say').textContent = ''; $('mainContent').scrollTop = 0; }
    shown = now;
  }).observe(panel, {attributes: true, attributeFilter: ['class']});

  // Conferma di eliminazione: stessi controlli, parole più semplici.
  const set = (sel, text) => { const el = document.querySelector('#sca-dialog ' + sel); if (el) el.textContent = text; };
  set('#sca-dialog-title', 'Vuoi eliminare l’account?');
  set('#sca-dialog-title + p', 'Cancelliamo la tua registrazione, i bandi che hai caricato e i dati Schengly salvati su questo dispositivo, anche quelli di altre persone che lo usano. Restano le copie di sicurezza, le email già ricevute e i file che hai scaricato. Non si può annullare.');
  set('.sca-otp-block p', 'Per sicurezza ti mandiamo un codice alla tua email universitaria. Vale 5 minuti e hai 5 tentativi.');
  set('#sca-send-code', 'Mandami il codice');
  set('.sca-check span', 'Ho capito: i miei dati vengono cancellati, anche da questo dispositivo.');
  set('#sca-confirm-submit', 'Elimina l’account');
  set('#sca-cancel', 'Tieni l’account');

  if (window.SchenglyAccount !== undefined) onAccount(window.SchenglyAccount);
})();
