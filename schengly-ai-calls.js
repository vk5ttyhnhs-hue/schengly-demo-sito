/* SCHENGLY_AI_CALLS_V1 — Modulo 1: AI Bando Parser & Eligibility Matcher.
 * Il PDF del bando (documento pubblico) viene letto dal modello sul Cloud.
 * Il profilo (media, CFU, lingue) resta nella richiesta di idoneità: non viene salvato (né sul Cloud né
 * sul dispositivo, che può essere condiviso) e non viene inviato al modello.
 */
(() => {
  'use strict';
  const panel = document.getElementById('panel-bandi');
  const api = window.SchenglyCloudApi;
  if (!panel || !api || !window.SchenglyBandoViaggio) return;
  const {request, readDocument, esc, date} = api;
  const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const LANGS = [['en', 'Inglese'], ['es', 'Spagnolo'], ['fr', 'Francese'], ['de', 'Tedesco'], ['pt', 'Portoghese']];
  // Il profilo resta solo in memoria per la sessione corrente.
  let memory = {};
  let sessionMark = api.session();
  const STATUS = {eligible: ['Requisiti soddisfatti', 'ok'], check: ['Da verificare', 'warn'], missing: ['Requisito mancante', 'no']};
  const ROW = {yes: '✓', no: '✕', unknown: '?'};
  let current = null;

  const LANG_NAMES = {en: 'Inglese', es: 'Spagnolo', fr: 'Francese', de: 'Tedesco', pt: 'Portoghese', it: 'Italiano', nl: 'Olandese', pl: 'Polacco', sv: 'Svedese'};

  const section = document.createElement('section');
  section.className = 'ai-module bv';
  section.setAttribute('aria-labelledby', 'ai-calls-title');
  section.innerHTML = `
    <div class="bv-intro"><h3 id="ai-calls-title">Dove ti porta il tuo bando?</h3>
      <p>Carica il PDF: l'intelligenza artificiale trova sedi, scadenze, requisiti e borse.</p></div>
    <div class="bv-stage" id="ai-call-stage">
      <div class="bv-sky" id="ai-call-sky"><div id="ai-call-map"></div>
        <div class="bv-desk">
          <div class="bv-sheet"><i class="bv-under"></i>
            <div class="bv-face"><i class="bv-corner"></i><b id="ai-call-filename"></b><span class="bv-lines"><i></i><i></i><i></i><i></i><i></i></span><em aria-hidden="true">+</em></div>
            <svg class="bv-seal" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19"/><path d="M12 20.5l5.5 5.5L28.5 14.5"/></svg>
            <input type="file" id="ai-call-file" form="ai-call-form" accept="application/pdf" aria-label="Scegli il PDF del bando"></div>
          <p id="ai-call-hint"></p>
        </div>
        <div class="bv-wait" id="ai-call-wait" tabindex="-1" hidden><h4>Sto leggendo il bando</h4><p>Può volerci fino a un minuto. Resta su questa pagina.</p></div>
      </div>
      <div class="bv-panel">
        <form id="ai-call-form">
          <div class="bv-go" id="ai-call-go" hidden>
            <label class="bv-check"><input type="checkbox" id="ai-call-public" required><span>È il bando pubblico dell'ateneo, senza graduatorie né dati personali</span></label>
            <button class="bv-main" type="submit">Leggi il bando</button>
          </div>
          <details class="bv-more-box" id="ai-call-paste"><summary>Non hai il PDF? Incolla il testo</summary><textarea id="ai-call-text" rows="5" maxlength="200000" placeholder="Testo del bando" aria-label="Testo del bando"></textarea></details>
        </form>
        <div class="bv-info" id="ai-call-info" hidden></div>
        <p id="ai-call-status" class="bv-status" role="status" aria-live="polite"></p>
      </div>
    </div>
    <p class="bv-honest"><b>L'IA può sbagliare.</b> Controlla sempre scadenze, requisiti e punteggi sul bando ufficiale.</p>
    <details class="bv-more-box bv-how"><summary>Come trattiamo il file</summary><p>Il testo viene estratto sul Cloud di Schengly. Togliamo email, telefoni e codici fiscali e rifiutiamo gli elenchi di persone. Solo il testo ripulito arriva a Claude, il modello di Anthropic.</p></details>
    <div id="ai-call-list" class="bv-saved" aria-label="Bandi analizzati"></div>
    <div id="ai-call-view" class="bv-view"></div>`;
  panel.append(section);
  const $ = id => document.getElementById(id);
  const status = (text, error = false) => { $('ai-call-status').textContent = text; $('ai-call-status').dataset.error = error; };
  const view = window.SchenglyBandoViaggio;
  let trip = null;
  const map = view.createMap($('ai-call-map'), pickStop);

  // Il foglio diventato aereo arriva esattamente sopra quello della mappa, qualunque sia lo schermo.
  function takeOff(plane) {
    const paper = $('ai-call-sky').querySelector('.bv-sheet'), desk = paper.offsetParent.getBoundingClientRect(), scale = plane.width / 32.5 / (paper.offsetWidth / 31);
    paper.style.setProperty('--to-x', plane.left + plane.width * 15.5 / 32.5 - desk.left - paper.offsetLeft - paper.offsetWidth / 2 + 'px');
    paper.style.setProperty('--to-y', plane.top + plane.height / 2 - desk.top - paper.offsetTop - paper.offsetHeight / 2 + 'px');
    paper.style.setProperty('--to-s', scale);
  }

  // Tre momenti: caricamento, lettura, risultato. La mappa resta la stessa.
  function stage(mode) {
    $('ai-call-stage').dataset.mode = mode;
    $('ai-call-form').hidden = mode !== 'idle';
    $('ai-call-wait').hidden = mode !== 'reading';
    $('ai-call-info').hidden = mode !== 'done';
    $('ai-call-list').inert = mode === 'reading';
    if (mode === 'idle') { map.idle(); $('ai-call-view').innerHTML = ''; current = null; }
    if (mode === 'reading') { takeOff(map.reading()); $('ai-call-view').innerHTML = ''; current = null; }
  }
  // Il foglio mostra cosa verrà letto; consenso e pulsante compaiono solo quando c'è un documento.
  const MOUSE = matchMedia('(hover: hover)').matches;
  function sheet() {
    const file = $('ai-call-file').files[0], text = $('ai-call-text').value.trim(), ready = !!(file || text);
    $('ai-call-sky').classList.toggle('ready', ready);
    $('ai-call-filename').textContent = file ? file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, '$&\u200b') : text ? 'Testo incollato' : '';
    $('ai-call-hint').textContent = file ? 'Tocca il foglio per cambiarlo' : text ? 'Useremo il testo incollato' : MOUSE ? 'Tocca il foglio o trascina qui il PDF' : 'Tocca il foglio e scegli il PDF';
    $('ai-call-go').hidden = !ready;
  }
  function checkFile() {
    const file = $('ai-call-file').files[0];
    const problem = !file ? '' : file.type && file.type !== 'application/pdf' ? 'Questo file non è un PDF. Scegline un altro.' : file.size > 10 * 1024 * 1024 ? 'Il PDF supera 10 MB. Scegline uno più leggero.' : '';
    if (problem) $('ai-call-file').value = '';
    status(problem, !!problem);
    sheet();
    // Sul telefono porta consenso e pulsante sopra la barra in basso.
    if (file && !problem) $('ai-call-go').scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }
  $('ai-call-file').onchange = checkFile;
  $('ai-call-text').oninput = sheet;
  $('ai-call-form').addEventListener('reset', () => { $('ai-call-paste').open = false; setTimeout(sheet); });
  const sky = $('ai-call-sky'), idle = () => $('ai-call-stage').dataset.mode === 'idle';
  sky.addEventListener('dragover', e => { if (!idle()) return; e.preventDefault(); sky.classList.add('over'); });
  sky.addEventListener('dragleave', e => { if (!sky.contains(e.relatedTarget)) sky.classList.remove('over'); });
  sky.addEventListener('drop', e => {
    if (!idle()) return;
    e.preventDefault(); sky.classList.remove('over');
    if (e.dataTransfer.files.length) { $('ai-call-file').files = e.dataTransfer.files; checkFile(); }
  });

  function profile() { return memory; }

  function resetIfSessionChanged() {
    const mark = api.session();
    if (mark === sessionMark) return;
    sessionMark = mark;
    memory = {};
    stage('idle');
    $('ai-call-list').innerHTML = '';
    status('');
    loadList();
  }

  const language = x => [LANG_NAMES[x.language] || x.language, x.language_level].filter(Boolean).join(' ');
  const facts = x => [x.places == null ? '' : x.places === 1 ? '1 posto' : x.places + ' posti', x.months == null ? '' : x.months === 1 ? '1 mese' : x.months + ' mesi', language(x)].filter(Boolean).join(', ');

  function pickStop(i) {
    const stop = trip?.list[i];
    if (!stop) return;
    map.pick(i);
    for (const b of $('ai-call-info').querySelectorAll('.bv-picks button')) b.setAttribute('aria-pressed', Number(b.dataset.stop) === i);
    const items = stop.items.map(n => current.data.destinations[n]);
    $('bv-stop').innerHTML = `<div class="bv-swap"><h5>${esc(stop.name)}</h5>${stop.sub ? `<p>${esc(stop.sub)}</p>` : ''}
      <ul>${items.slice(0, 3).map(x => `<li><b>${esc(x.university)}</b><span>${esc([trip.by === 'country' ? x.city : '', facts(x)].filter(Boolean).join(', ') || 'Posti e durata non indicati')}</span></li>`).join('')}</ul>
      ${items.length > 3 ? `<p>${items.length === 4 ? 'Un’altra sede' : 'Altre ' + (items.length - 3) + ' sedi'} nei dettagli</p>` : ''}
      ${stop.at ? '' : '<p>Posizione non disponibile sulla mappa.</p>'}</div>`;
    const chosen = $('ai-profile-form')?.elements.destination_index;
    if (chosen) chosen.value = stop.items.length === 1 ? String(stop.items[0]) : '';
  }

  function renderCall(call) {
    current = call;
    const d = call.data, p = profile(), total = d.destinations.length;
    const list = (items, fn) => items.length ? '<ul>' + items.map(fn).join('') + '</ul>' : '<p class="ai-empty">Non indicato nel bando.</p>';
    trip = view.stops(d.destinations);
    $('ai-call-info').innerHTML = `<p class="bv-small">${esc([d.institution, d.academic_year].filter(Boolean).join(', '))}</p><h4 tabindex="-1">${esc(d.title)}</h4>
      ${total ? `<div class="bv-stop" id="bv-stop"></div><div class="bv-picks" ${trip.list.length < 2 ? 'hidden' : ''} role="group" aria-label="Scegli una destinazione">${trip.list.map((s, i) => `<button type="button" data-stop="${i}" aria-pressed="false">${esc(s.name)}${s.items.length > 1 ? ` <small>${s.items.length}</small>` : ''}</button>`).join('')}</div>`
        : '<p>Nel bando non ho trovato le sedi. Spesso sono in un allegato separato.</p>'}
      <button type="button" class="bv-text" id="ai-call-new">Leggi un altro bando</button>`;
    stage('done');
    $('ai-call-view').innerHTML = `
      <div id="ai-call-deck"></div>
      ${d.uncertainties.length ? `<div class="bv-warn"><b>Da controllare nel bando ufficiale</b>${list(d.uncertainties, x => `<li>${esc(x)}</li>`)}</div>` : ''}
      <form id="ai-profile-form" class="bv-profile">
        <h4>Puoi partecipare?</h4>
        <p>Scrivi quello che sai: confronto i tuoi dati con i requisiti del bando.</p>
        <div class="bv-fields">
          <label>Media (/30)<input name="gpa_30" type="number" inputmode="decimal" min="18" max="31" step="0.01" value="${esc(p.gpa_30 ?? '')}"></label>
          <label>CFU acquisiti<input name="credits" type="number" inputmode="decimal" min="0" max="400" step="0.5" value="${esc(p.credits ?? '')}"></label>
          <label>Ciclo<select name="study_level"><option value="">Scegli</option>${['triennale', 'magistrale', 'ciclo-unico', 'dottorato'].map(v => `<option ${p.study_level === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label>Anno di corso<input name="enrolment_year" type="number" inputmode="numeric" min="1" max="8" value="${esc(p.enrolment_year ?? '')}"></label>
          ${LANGS.map(([code, name]) => `<label>${name}<select name="lang-${code}"><option value="">Nessun livello</option>${LEVELS.map(l => `<option ${p.languages?.[code] === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}
          <label class="bv-wide">Sede che ti interessa<select name="destination_index"><option value="">Nessuna in particolare</option>${d.destinations.map((x, i) => `<option value="${i}">${esc(x.university)}, ${esc(x.country)}</option>`).join('')}</select></label>
        </div>
        <button class="bv-main" type="submit">Verifica se puoi partecipare</button>
        <p class="bv-small">Questi dati servono solo al calcolo: non vengono salvati e non arrivano all'IA.</p>
        <div id="ai-result" aria-live="polite"></div>
      </form>
      <details class="bv-more-box bv-all"><summary>Tutti i dettagli del bando</summary>
        <div class="ai-cols">
          <div><h5>Scadenze</h5>${list(d.deadlines, x => `<li><strong>${esc(date(x.date))}</strong>: ${esc(x.label)}</li>`)}</div>
          <div><h5>Requisiti</h5>${list(d.requirements, x => `<li>${esc(x.description)}</li>`)}</div>
          <div><h5>Borse</h5>${list(d.grants, x => `<li>${esc(x.label)}: ${x.monthly_amount_eur == null ? 'importo non indicato' : view.euro(x.monthly_amount_eur) + ' al mese'}${x.countries.length ? ' (' + esc(x.countries.join(', ')) + ')' : ''}</li>`)}</div>
          <div><h5>Graduatoria</h5>${list(d.scoring, x => `<li>${esc(x.description)}${x.max_points != null ? ', massimo ' + esc(x.max_points) + ' punti' : ''}</li>`)}</div>
        </div>
        <h5>Sedi (${total})</h5>
        ${total ? `<ul class="bv-places">${d.destinations.map(x => `<li><b>${esc(x.university)}</b><span>${esc([x.city, x.country].filter(Boolean).join(', '))}</span><span>${esc(facts(x) || 'Posti e durata non indicati')}</span></li>`).join('')}</ul>` : '<p class="ai-empty">Non indicate nel bando.</p>'}
      </details>
      <button type="button" class="bv-text" id="ai-call-delete">Elimina questo bando</button>`;
    map.show(trip.list);
    view.createDeck($('ai-call-deck'), d, p.gpa_30, value => {
      memory = {...memory, gpa_30: value};
      $('ai-profile-form').elements.gpa_30.value = value;
    });
    if (total) pickStop(0);
    $('ai-call-info').onclick = e => { const b = e.target.closest('[data-stop]'); if (b) pickStop(Number(b.dataset.stop)); };
    $('ai-call-new').onclick = () => { stage('idle'); status(''); $('ai-call-file').focus({preventScroll: true}); };
    $('ai-call-delete').onclick = async () => {
      if (!confirm('Eliminare questo bando analizzato?')) return;
      try { await request('DELETE', '/me/calls/' + encodeURIComponent(call.id)); stage('idle'); status('Bando eliminato.'); loadList(); section.scrollIntoView({block: 'start'}); }
      catch (e) { status(e.message, true); }
    };
    $('ai-profile-form').onsubmit = evaluate;
  }

  // Porta al risultato chi ha appena caricato o scelto un bando.
  function reveal() {
    $('ai-call-info').querySelector('h4').focus({preventScroll: true});
    const top = $('ai-call-stage').getBoundingClientRect().top;
    if (top < parseFloat(getComputedStyle($('ai-call-stage')).scrollMarginTop) - 8 || top > innerHeight * .4) $('ai-call-stage').scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }

  async function evaluate(event) {
    event.preventDefault();
    const f = event.target.elements, number = name => f[name].value === '' ? null : Number(f[name].value);
    const languages = Object.fromEntries(LANGS.map(([c]) => [c, f['lang-' + c].value]).filter(([, v]) => v));
    const body = {gpa_30: number('gpa_30'), credits: number('credits'), study_level: f.study_level.value || null,
      enrolment_year: number('enrolment_year'), languages, destination_index: number('destination_index')};
    memory = {...body, destination_index: undefined};
    try {
      const r = await request('POST', '/me/calls/' + encodeURIComponent(current.id) + '/eligibility', body);
      const [label, tone] = STATUS[r.status];
      const score = r.score;
      const points = !score.estimable ? 'Punteggio non stimabile'
        : 'Punteggio stimato: ' + (score.min === score.max ? esc(score.min) : esc(score.min) + '–' + esc(score.max))
          + (score.max_total ? ' su ' + esc(score.max_total) : '') + ' punti';
      const grant = !r.grant ? ''
        : r.grant.status === 'found' ? `<p class="ai-grant">Borsa per la sede scelta: ${r.grant.monthly_amount_eur == null ? 'importo non indicato' : view.euro(r.grant.monthly_amount_eur) + ' al mese'}${r.grant.estimated_total_eur ? ', circa ' + view.euro(r.grant.estimated_total_eur) + ' per l\u2019intero periodo' : ''} (${esc(r.grant.label)}).</p>`
        : `<p class="ai-grant">${esc(r.grant.note)}</p>`;
      $('ai-result').innerHTML = `
        <div class="ai-verdict ${tone}"><strong>${label}</strong><span>${points}</span></div>
        ${score.consistent === false ? '<div class="ai-warn">I punteggi dei criteri superano il totale del bando: verifica sul testo ufficiale.</div>' : ''}
        <ul class="ai-rows">${r.rows.map(x => `<li class="${x.status}"><span aria-hidden="true">${ROW[x.status]}</span><div><strong>${esc(x.label)}</strong><p>${esc(x.reason)}</p></div></li>`).join('')}</ul>
        ${grant}
        <details><summary>Come è calcolato il punteggio</summary><ul>${score.details.map(x => `<li>${esc(x.description)}: ${x.computed ? esc(x.points) + ' pt' : x.range ? 'da 0 a ' + esc(x.range[1]) + ' pt (non stimabile)' : 'punteggio non indicato'}</li>`).join('')}</ul><p>${esc(score.note)}</p></details>`;
    } catch (e) { status(e.message, true); }
  }

  async function loadList() {
    const box = $('ai-call-list');
    try {
      const calls = await request('GET', '/me/calls');
      box.innerHTML = calls.length ? '<h4>Bandi già letti</h4>' + calls.map(c => `<button type="button" class="ai-item" data-id="${esc(c.id)}">${esc(c.title)}<small>${esc(c.source_name)}</small></button>`).join('') : '';
    } catch (e) { box.innerHTML = `<p class="ai-empty">${esc(e.message)}</p>`; }
  }

  $('ai-call-list').addEventListener('click', async e => {
    const item = e.target.closest('[data-id]');
    if (!item) return;
    try { const mark = sessionMark, call = await request('GET', '/me/calls/' + encodeURIComponent(item.dataset.id)); if (mark !== api.session()) return; renderCall(call); status(''); reveal(); }
    catch (err) { status(err.message, true); }
  });

  $('ai-call-form').onsubmit = async e => {
    e.preventDefault();
    const form = e.target, button = form.querySelector('button[type=submit]'), mark = sessionMark;
    try {
      const doc = await readDocument($('ai-call-file'), $('ai-call-text'));
      button.disabled = true;
      status('');
      stage('reading');
      $('ai-call-wait').focus({preventScroll: true});
      // Il foglio finisce di piegarsi anche se la risposta, o l'errore, arriva subito.
      const answer = request('POST', '/me/calls/extract', doc, {timeout: 240000});
      answer.catch(() => {});
      await new Promise(done => setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2300));
      const result = await answer;
      if (mark !== api.session()) return;
      renderCall(result);
      status(result && result.cached
        ? 'Questo bando era già stato letto: non hai usato le tue analisi di oggi.'
        : 'Bando letto.');
      form.reset();
      reveal();
      loadList();
    } catch (err) { if (mark === api.session()) { stage('idle'); status(err.message, true); $('ai-call-status').scrollIntoView({block: 'nearest'}); } }
    finally { button.disabled = false; }
  };

  api.onPanelShow('bandi', resetIfSessionChanged);
  window.addEventListener('storage', resetIfSessionChanged);
  stage('idle');
  sheet();
  loadList();
})();
