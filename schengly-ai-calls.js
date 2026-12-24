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
    <div class="bv-ready" id="ai-ready" hidden></div>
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
    <p class="bv-honest" id="ai-honest"></p>
    <details class="bv-more-box bv-how"><summary>Come trattiamo il file</summary><p>Il testo viene estratto sul Cloud di Schengly. Togliamo email, telefoni e codici fiscali e rifiutiamo gli elenchi di persone. Solo il testo ripulito arriva a Claude, il modello di Anthropic.</p></details>
    <div id="ai-call-list" class="bv-saved" aria-label="I bandi che hai caricato"></div>
    <div id="ai-call-view" class="bv-view"></div>`;
  panel.append(section);
  const $ = id => document.getElementById(id);
  const status = (text, error = false) => { $('ai-call-status').textContent = text; $('ai-call-status').dataset.error = error; };
  const view = window.SchenglyBandoViaggio;
  let trip = null;
  // Bando unito: indici (nel bando) delle sedi mostrate e area scelta dallo studente (null = tutte).
  let shown = [], area = null;
  const AREA_TITLE = /\bAREA\s+\S/i;
  const inArea = (x, label) => x.subject_area === label || (x.subject_area || '').startsWith(label + ' · ');
  const map = view.createMap($('ai-call-map'), pickStop);

  // Il foglio diventato aereo arriva esattamente sopra quello della mappa, qualunque sia lo schermo.
  function takeOff(plane) {
    const paper = $('ai-call-sky').querySelector('.bv-sheet'), desk = paper.offsetParent.getBoundingClientRect(), scale = plane.width / 32.5 / (paper.offsetWidth / 31);
    paper.style.setProperty('--to-x', plane.left + plane.width * 15.5 / 32.5 - desk.left - paper.offsetLeft - paper.offsetWidth / 2 + 'px');
    paper.style.setProperty('--to-y', plane.top + plane.height / 2 - desk.top - paper.offsetTop - paper.offsetHeight / 2 + 'px');
    paper.style.setProperty('--to-s', scale);
  }

  // Bando UdA già pronto: lo studente scrive il corso, le sedi arrivano dagli elenchi ufficiali senza IA.
  let ready = null, course = '', level = null, fixed = null;
  const LEVEL_NAMES = {triennale: 'Triennale', magistrale: 'Magistrale', 'ciclo-unico': 'Ciclo unico'};
  const words = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const INTRO = [$('ai-calls-title').textContent, section.querySelector('.bv-intro p').textContent];
  function home(on) {
    on = on && !!ready;
    section.classList.toggle('bv-home', on);
    $('ai-ready').hidden = !on;
    const official = on || current?.ready;
    section.querySelector('.bv-how').hidden = !!official;
    $('ai-calls-title').textContent = official ? 'Dove puoi andare in Erasmus?' : INTRO[0];
    section.querySelector('.bv-intro p').textContent = official ? 'Dicci cosa studi. Il bando lo abbiamo già letto noi.' : INTRO[1];
    $('ai-honest').innerHTML = official ? `<b>Controlla sempre sul sito UdA.</b> ${esc(ready.source)}: l'ateneo può aggiornarli.`
      : "<b>L'IA può sbagliare.</b> Controlla sempre scadenze, requisiti e punteggi sul bando ufficiale.";
  }
  function goHome() {
    stage('idle'); status(''); home(true);
    if (ready) { $('ai-ready-q').value = ''; $('ai-ready-hits').hidden = true; $('ai-ready-q').focus({preventScroll: true}); }
    section.scrollIntoView({block: 'start'});
  }
  async function loadReady() {
    try { ready = await request('GET', '/me/calls/ready'); } catch (_) { ready = null; }
    if (!ready) { home(false); return; }
    $('ai-ready').innerHTML = `<h4>${esc(ready.title)}</h4><p>Domande entro il ${esc(date(ready.deadline.date))}, ore 23:59</p>
      <label for="ai-ready-q">Il tuo corso di laurea</label>
      <input id="ai-ready-q" type="search" autocomplete="off" placeholder="Per esempio: psicologia">
      <ul id="ai-ready-hits" hidden></ul>
      <button type="button" class="bv-text" id="ai-ready-other">Hai un altro bando? Carica il PDF</button>`;
    $('ai-ready-q').oninput = () => {
      const w = words($('ai-ready-q').value).split(/\s+/).filter(Boolean), box = $('ai-ready-hits');
      box.hidden = !w.length;
      const found = ready.areas.flatMap(a => a.courses.map(c => ({a, c}))).filter(x => w.every(t => words(x.c + ' ' + x.a.label).includes(t)));
      box.innerHTML = found.length ? found.map(x => `<li><button type="button" data-area="${esc(x.a.id)}" data-course="${esc(x.c)}">${esc(x.c)}<small>Area ${esc(x.a.label)}</small></button></li>`).join('')
        : '<li><p>Questo corso non è negli elenchi del bando. Prova con una parola sola, oppure chiedi all\u2019ufficio Erasmus.</p></li>';
    };
    $('ai-ready-hits').onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      openReady(b.dataset.area, b.dataset.course);
    };
    $('ai-ready-other').onclick = () => { home(false); status(''); section.scrollIntoView({block: 'start'}); };
    if (!current) home(true);
    window.dispatchEvent(new Event('schengly:bandi'));
  }
  // quiet: apre il corso ricordato senza spostare la pagina, e solo se lo studente non ha già iniziato altro (salvo force).
  async function openReady(areaId, name, quiet = false, force = false) {
      const mark = sessionMark, busy = () => quiet && !force && (current || $('ai-ready-q')?.value || $('ai-ready').hidden);
      if (busy()) return;
      try {
        const call = await request('GET', '/me/calls/' + encodeURIComponent(areaId));
        if (mark !== api.session() || busy()) return;
        course = name;
        // «(triennale)» o «(magistrale)» nel nome del corso: il livello è già noto.
        level = fixed = course.match(/\((triennale|magistrale)\)$/)?.[1] || null;
        memory = {...memory, study_level: level};
        renderCall(call); status('');
        if (quiet) return;
        window.dispatchEvent(new CustomEvent('schengly:corso', {detail: {area: areaId, course: name}}));
        reveal();
      } catch (err) { if (!quiet) status(err.message, true); }
  }
  window.SchenglyBandi = {ready: () => ready, open: openReady};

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
    start();
  }

  const language = x => [LANG_NAMES[x.language] || x.language, x.language_level].filter(Boolean).join(' ');
  const tags = x => (x.field ? `<span>Settore: ${esc(x.field)}</span>` : '') + (current.ready && !level ? `<span>${esc(x.study_levels.map(l => LEVEL_NAMES[l]).join(', '))}</span>` : '') + (x.internship ? '<em class="bv-tag">Solo tirocinio, niente esami</em>' : '') + (x.ingenium ? '<em class="bv-tag">INGENIUM: 10 punti in più</em>' : '')
    + (current.ready && !x.language && !/Lingue indicate|TOEFL|IELTS/.test(x.note || '') ? '<span>Lingua da verificare con la sede</span>' : '') + (x.note ? `<span>${esc(x.note)}</span>` : '');
  const facts = x => [x.places == null ? '' : x.places === 1 ? '1 posto' : x.places + ' posti', x.months == null ? '' : x.months === 1 ? '1 mese' : x.months + ' mesi', language(x)].filter(Boolean).join(', ');

  function pickStop(i) {
    const stop = trip?.list[i];
    if (!stop) return;
    map.pick(i);
    for (const b of $('ai-call-info').querySelectorAll('.bv-picks button[data-stop]')) b.setAttribute('aria-pressed', Number(b.dataset.stop) === i);
    const items = stop.items.map(n => current.data.destinations[shown[n]]);
    const pay = current.ready && current.data.grants.find(g => g.countries.includes(items[0].country));
    $('bv-stop').innerHTML = `<div class="bv-swap"><h5>${esc(stop.name)}</h5>${stop.sub ? `<p>${esc(stop.sub)}</p>` : ''}${pay ? `<p class="bv-pay">Borsa: <b>${view.euro(pay.monthly_amount_eur)} al mese</b>${/extra UE/i.test(pay.label) ? ', più il contributo per il viaggio' : ''}</p>` : ''}
      <ul${current.ready ? ' class="bv-long" tabindex="0" aria-label="Sedi"' : ''}>${items.slice(0, current.ready ? items.length : 3).map(x => `<li><b>${esc(x.university)}</b><span>${esc([trip.by === 'country' ? x.city : '', facts(x)].filter(Boolean).join(', ') || 'Posti e durata non indicati')}</span>${tags(x)}</li>`).join('')}</ul>
      ${items.length > 3 && !current.ready ? `<p>${items.length === 4 ? 'Un’altra sede' : 'Altre ' + (items.length - 3) + ' sedi'} in «Tutti i dettagli del bando», più in basso</p>` : ''}
      ${stop.at ? '' : '<p>Posizione non disponibile sulla mappa.</p>'}</div>`;
    const chosen = $('ai-profile-form')?.elements.destination_index;
    if (chosen) chosen.value = stop.items.length === 1 ? String(shown[stop.items[0]]) : '';
    if (chosen && current.ready) { syncForm(); $('ai-result').innerHTML = ''; }
  }

  // Sedi sulla mappa: tutte, oppure solo quelle dell'area scelta nel bando unito.
  function drawStops() {
    const d = current.data, areas = d.areas || [];
    shown = d.destinations.map((x, i) => i).filter(i => !area || i < (d.main_destinations || 0) || inArea(d.destinations[i], area))
      .filter(i => !level || d.destinations[i].study_levels.includes(level));
    for (const b of $('ai-call-info').querySelectorAll('.bv-areas [data-level]')) b.setAttribute('aria-pressed', (b.dataset.level || null) === level);
    trip = view.stops(shown.map(i => d.destinations[i]));
    for (const b of $('ai-call-info').querySelectorAll('[data-area]')) b.setAttribute('aria-pressed', (b.dataset.area || null) === area);
    $('bv-route').innerHTML = shown.length
      ? `<div class="bv-stop" id="bv-stop"></div><div class="bv-picks" ${trip.list.length < 2 ? 'hidden' : ''} role="group" aria-label="Scegli una destinazione">${trip.list.map((s, i) => `<button type="button" data-stop="${i}" aria-pressed="false">${esc(s.name)}${s.items.length > 1 ? ` <small>${s.items.length}</small>` : ''}</button>`).join('')}</div>`
      : areas.length ? '<p>In questo elenco non ho trovato sedi.</p>' : '<p>Nel bando non ho trovato le sedi. Spesso sono in un allegato separato.</p>';
    const rules = areas.filter(a => a.label === area);
    $('bv-area-rules').innerHTML = !areas.length ? ''
      : !rules.length ? '<div class="bv-warn"><b>Ogni area ha le sue regole</b><p>Scegli la tua area per vedere chi può fare domanda per quelle sedi.</p></div>'
      : rules.map(a => `<div class="bv-warn"><b>Regole dell'area ${esc(a.label)}</b>${a.requirements.length || a.uncertainties.length ? '<ul>' + [...a.requirements, ...a.uncertainties].map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '<p>Nell\u2019elenco non ci sono regole in più.</p>'}</div>`).join('');
    map.show(trip.list);
    if (shown.length) pickStop(0);
  }

  function levelButtons(d) {
    const found = Object.keys(LEVEL_NAMES).filter(l => d.destinations.some(x => x.study_levels.includes(l)));
    // Livello già nel nome del corso: niente pulsanti. Chi finisce la triennale può partire da magistrale (art. 2 del bando).
    if (fixed) return fixed === 'triennale' && found.includes('magistrale')
      ? `<button type="button" class="bv-text" data-level="${level === fixed ? 'magistrale' : fixed}">${level === fixed ? 'Parti quando sarai alla magistrale? Vedi quelle sedi' : 'Sedi per la magistrale. Torna a quelle per la triennale'}</button>` : '';
    return found.length < 2 ? '' : `<div class="bv-picks bv-areas" role="group" aria-label="Il tuo livello di studi">${['', ...found].map(l => `<button type="button" data-level="${l}" aria-pressed="false">${l ? LEVEL_NAMES[l] : 'Tutti i livelli'}</button>`).join('')}</div>`;
  }

  // Con il bando pronto la carta della graduatoria segue il livello scelto.
  function drawDeck() {
    view.createDeck($('ai-call-deck'), {...current.data, ready: current.ready, level: fixed || level}, profile().gpa_30, value => {
      memory = {...memory, gpa_30: value};
      $('ai-profile-form').elements.gpa_30.value = value;
      if (current.ready) $('ai-result').innerHTML = '';
    });
  }

  function renderCall(call) {
    current = call;
    if (!call.ready) level = fixed = null;
    home(false);
    const d = call.data, p = profile(), total = d.destinations.length;
    const list = (items, fn) => items.length ? '<ul>' + items.map(fn).join('') + '</ul>' : '<p class="ai-empty">Non indicato nel bando.</p>';
    const areas = d.areas || [];
    area = areas.length === 1 ? areas[0].label : null;
    $('ai-call-info').innerHTML = `<p class="bv-small">${esc(call.ready ? `${d.title}, area ${call.area}` : [d.institution, d.academic_year].filter(Boolean).join(', '))}</p><h4 tabindex="-1">${esc(call.ready ? course : d.title)}</h4>
      ${call.ready && ready?.areas.find(x => x.label === call.area)?.courses.length > 1 ? `<p class="bv-small">I posti sono condivisi con gli altri corsi dell’area ${esc(call.area)}.</p>` : ''}
      <div id="bv-levels">${call.ready ? levelButtons(d) : ''}</div>
      ${areas.length > 1 ? `<div class="bv-picks bv-areas" role="group" aria-label="La tua area"><button type="button" data-area="" aria-pressed="false">Tutte le aree</button>${areas.map(a => `<button type="button" data-area="${esc(a.label)}" aria-pressed="false">${esc(a.label)}</button>`).join('')}</div>` : ''}
      <div id="bv-route"></div>
      <button type="button" class="bv-text" id="ai-call-new">${call.ready ? 'Cambia corso' : ready ? 'Torna all\u2019inizio' : 'Leggi un altro bando'}</button>`;
    stage('done');
    $('ai-call-view').innerHTML = `
      <div id="ai-call-deck"></div>
      <div id="bv-area-rules"></div>
      ${d.uncertainties.length ? `<div class="bv-warn"><b>Da controllare nel bando ufficiale</b>${list(d.uncertainties, x => `<li>${esc(x)}</li>`)}</div>` : ''}
      <form id="ai-profile-form" class="bv-profile">${call.ready ? readyForm(d, call.area) : `
        <h4>Puoi partecipare?</h4>
        <p>Scrivi quello che sai: confronto i tuoi dati con i requisiti del bando.</p>
        <div class="bv-fields">
          <label>Media (/30)<input name="gpa_30" type="number" inputmode="decimal" min="18" max="31" step="0.01" value="${esc(p.gpa_30 ?? '')}"></label>
          <label>CFU acquisiti<input name="credits" type="number" inputmode="decimal" min="0" max="400" step="0.5" value="${esc(p.credits ?? '')}"></label>
          <label>Ciclo<select name="study_level"><option value="">Scegli</option>${['triennale', 'magistrale', 'ciclo-unico', 'dottorato'].map(v => `<option ${p.study_level === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label>Anno di corso<input name="enrolment_year" type="number" inputmode="numeric" min="1" max="8" value="${esc(p.enrolment_year ?? '')}"></label>
          ${LANGS.map(([code, name]) => `<label>${name}<select name="lang-${code}"><option value="">Nessun livello</option>${LEVELS.map(l => `<option ${p.languages?.[code] === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}
          <label class="bv-wide">Sede che ti interessa<select name="destination_index"><option value="">Nessuna in particolare</option>${d.destinations.map((x, i) => `<option value="${i}">${esc(x.university)}, ${esc(x.country)}${x.field ? ' (' + esc(x.field) + ')' : ''}</option>`).join('')}</select></label>
        </div>
        <button class="bv-main" type="submit">Verifica se puoi partecipare</button>
        <p class="bv-small">Questi dati servono solo al calcolo: non vengono salvati e non arrivano all'IA.</p>
        <div id="ai-result" aria-live="polite"></div>`}
      </form>
      <details class="bv-more-box bv-all"><summary>Tutti i dettagli del bando</summary>
        <div class="ai-cols">
          <div><h5>Scadenze</h5>${list(d.deadlines, x => `<li><strong>${esc(date(x.date))}</strong>: ${esc(x.label)}</li>`)}</div>
          <div><h5>Requisiti</h5>${list(d.requirements, x => `<li>${esc(x.description)}</li>`)}</div>
          <div><h5>Borse</h5>${list(d.grants, x => `<li>${esc(x.label)}${x.monthly_amount_eur == null ? (call.ready ? '' : ': importo non indicato') : ': ' + view.euro(x.monthly_amount_eur) + ' al mese'}${x.countries.length ? ' (' + esc(x.countries.join(', ')) + ')' : ''}</li>`)}</div>
          <div><h5>Graduatoria</h5>${list(d.scoring, x => `<li>${esc(x.description)}${x.max_points != null ? ', massimo ' + esc(x.max_points) + ' punti' : ''}</li>`)}</div>
        </div>
        <h5>Sedi (${total})</h5>
        ${total ? `<ul class="bv-places">${d.destinations.map(x => `<li><b>${esc(x.university)}</b>${areas.length && x.subject_area ? `<span>Area ${esc(x.subject_area)}</span>` : ''}<span>${esc([x.city, x.country].filter(Boolean).join(', '))}</span><span>${esc(facts(x) || 'Posti e durata non indicati')}</span>${tags(x)}</li>`).join('')}</ul>` : '<p class="ai-empty">Non indicate nel bando.</p>'}
      </details>
      ${call.ready ? '' : '<button type="button" class="bv-text" id="ai-call-delete">Elimina questo bando</button>'}`;
    drawDeck();
    drawStops();
    $('ai-call-info').onclick = e => {
      const a = e.target.closest('[data-area]');
      if (a) { area = a.dataset.area || null; drawStops(); return; }
      const l = e.target.closest('[data-level]');
      if (l) { level = l.dataset.level || null; if (level && !fixed) { memory = {...memory, study_level: level}; $('ai-profile-form').elements.study_level.value = level; }
        if (current.ready) { fillSeats(); syncForm(); $('ai-result').innerHTML = ''; }
        if (fixed) { $('bv-levels').innerHTML = levelButtons(d); $('bv-levels').querySelector('button').focus({preventScroll: true}); } else drawDeck(); drawStops(); return; }
      const b = e.target.closest('[data-stop]'); if (b) pickStop(Number(b.dataset.stop));
    };
    $('ai-call-new').onclick = () => { if (ready) { goHome(); return; } stage('idle'); status(''); $('ai-call-file').focus({preventScroll: true}); };
    if (!call.ready) $('ai-call-delete').onclick = async () => {
      if (!confirm('Eliminare questo bando analizzato?')) return;
      try { await request('DELETE', '/me/calls/' + encodeURIComponent(call.id)); stage('idle'); home(true); status('Bando eliminato.'); loadList(); section.scrollIntoView({block: 'start'}); }
      catch (e) { status(e.message, true); }
    };
    $('ai-profile-form').onsubmit = call.ready ? evaluateReady : evaluate;
    if (call.ready) {
      $('ai-profile-form').oninput = () => { remember(); syncForm(); $('ai-result').innerHTML = ''; };
      fillSeats(); syncForm();
    }
  }

  // Porta al risultato chi ha appena caricato o scelto un bando.
  function reveal() {
    $('ai-call-info').querySelector('h4').focus({preventScroll: true});
    const top = $('ai-call-stage').getBoundingClientRect().top;
    if (top < parseFloat(getComputedStyle($('ai-call-stage')).scrollMarginTop) - 8 || top > innerHeight * .4) $('ai-call-stage').scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }

  // Modulo del bando pronto: solo domande che servono al punteggio (art. 10) o ai requisiti (art. 2, 5 e 11).
  const ASKS = [['erasmus', 'Hai già fatto un Erasmus in questo ciclo di studi?'], ['refund', 'Devi ancora restituire una vecchia borsa Erasmus?'],
    ['italy', 'Sei residente in Italia?'], ['withdrew', 'Nel 2026/27 hai rinunciato a un Erasmus dopo aver firmato il contratto?']];
  function readyForm(d, areaName) {
    const p = profile(), a = p.asks || {}, med = areaName === 'Medicina', now = fixed || (med ? 'ciclo-unico' : p.study_level) || '';
    return `
        <h4>Puoi partecipare?</h4>
        <p>Rispondi a poche domande: ti dico se puoi fare domanda e calcolo il tuo punteggio.</p>
        <div class="bv-fields">
          <label class="bv-wide">Sede che ti interessa<select name="destination_index"></select></label>
          <label class="bv-wide" data-when="language"><span id="ai-lang-label"></span><select name="language"><option value="">Scegli il tuo livello</option><option value="A1">Nessuno o A1</option>${LEVELS.slice(1).map(l => `<option>${l}</option>`).join('')}</select></label>
          ${fixed || med ? `<input type="hidden" name="study_level" value="${now}">` : `<label class="bv-wide">Sei iscritto a<select name="study_level"><option value="">Scegli</option>${Object.entries(LEVEL_NAMES).map(([v, n]) => `<option value="${v}" ${now === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}
          <label>Media pesata sui CFU<input name="gpa_30" type="number" inputmode="decimal" min="18" max="31" step="0.01" placeholder="Es. 27" value="${esc(p.gpa_30 ?? '')}"></label>
          <label><span id="ai-cfu-label">CFU registrati</span><input name="credits" type="number" inputmode="decimal" min="0" max="400" step="0.5" placeholder="Es. 60" value="${esc(p.credits ?? '')}"></label>
          <label class="bv-wide">${med ? 'Anno in cui ti sei iscritto a Medicina' : 'Anno in cui ti sei iscritto all’università la prima volta'}<input name="first_year" type="number" inputmode="numeric" min="1980" max="2026" placeholder="Es. 2025" value="${esc(p.first_year ?? '')}"></label>
          <label data-when="magistrale">Voto di laurea triennale<input name="degree_grade" type="number" inputmode="numeric" min="66" max="110" placeholder="Es. 100" value="${esc(p.degree_grade ?? '')}"></label>
          <label class="bv-check" data-when="magistrale"><input name="degree_honours" type="checkbox" ${p.degree_honours ? 'checked' : ''}><span>Con lode</span></label>
        </div>
        <p class="bv-small">Media e CFU li trovi su ESSE3. Per la media, 30 e lode vale 31. Le idoneità contano nei CFU, non nella media.${med ? ' Non contare i CFU di un corso precedente riconosciuti a Medicina.' : ''}</p>
        <p class="bv-warn" data-when="magistrale"><b>Quali CFU scrivere?</b> Solo quelli della magistrale, senza i 180 della triennale.</p>
        <div class="bv-asks">${ASKS.map(([k, text]) => `<fieldset ${k === 'erasmus' ? 'data-when="cycle"' : ''}><legend>${text}</legend>${[['no', 'No'], ['yes', 'Sì']].map(([v, n]) => `<label><input type="radio" name="ask-${k}" value="${v}" ${a[k] === v ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>${k === 'erasmus' ? `<label class="bv-months" data-when="months">Quanti mesi in tutto?<input name="erasmus_months" type="number" inputmode="numeric" min="1" max="24" value="${esc(p.erasmus_months ?? '')}"></label>` : ''}`).join('')}</div>
        <button class="bv-main" type="submit">Calcola</button>
        <p class="bv-small">${areaName === 'Economia' ? 'Questi dati servono al calcolo e non arrivano all’IA. Salviamo il punteggio solo se scegli di partecipare al matching.' : 'Questi dati servono solo al calcolo: non vengono salvati e non arrivano all’IA.'}</p>
        <div id="ai-result" tabindex="-1" role="region" aria-label="Risultato"></div>`;
  }
  const number = (f, name) => f[name].value === '' ? null : Number(f[name].value);
  const moving = () => fixed === 'triennale' && level === 'magistrale';
  function remember() {
    const f = $('ai-profile-form').elements;
    memory = {...memory, gpa_30: number(f, 'gpa_30'), credits: number(f, 'credits'), first_year: number(f, 'first_year'), degree_grade: number(f, 'degree_grade'),
      degree_honours: f.degree_honours.checked, erasmus_months: number(f, 'erasmus_months'), study_level: f.study_level.value || null,
      asks: Object.fromEntries(ASKS.map(([k]) => [k, f['ask-' + k].value]))};
  }
  // Sedi divise per Paese; con un livello scelto restano solo quelle che lo accettano.
  function fillSeats() {
    const box = $('ai-profile-form').elements.destination_index, keep = box.value, by = new Map();
    current.data.destinations.forEach((x, i) => { if (!level || x.study_levels.includes(level)) by.set(x.country, [...(by.get(x.country) || []), [x, i]]); });
    box.innerHTML = '<option value="">Nessuna in particolare</option>' + [...by].sort((a, b) => a[0].localeCompare(b[0], 'it')).map(([country, items]) => `<optgroup label="${esc(country)}">${items.map(([x, i]) => `<option value="${i}">${esc(x.university)}${x.field ? ' (' + esc(x.field) + ')' : ''}${x.months ? `, ${x.months} mesi` : ''}${x.internship ? ', solo tirocinio' : ''}</option>`).join('')}</optgroup>`).join('');
    box.value = keep; if (box.selectedIndex < 0) box.value = '';
  }
  function syncForm() {
    const f = $('ai-profile-form').elements, seat = f.destination_index.value === '' ? null : current.data.destinations[f.destination_index.value];
    const show = {language: !!(seat?.language && seat.language_level), magistrale: f.study_level.value === 'magistrale', cycle: !moving(), months: !moving() && f['ask-erasmus'].value === 'yes'};
    for (const x of $('ai-profile-form').querySelectorAll('[data-when]')) {
      x.hidden = !show[x.dataset.when];
      for (const e of x.querySelectorAll('input,select')) e.disabled = x.hidden;
    }
    if (show.language) $('ai-lang-label').textContent = `Il tuo livello di ${(LANG_NAMES[seat.language] || seat.language).toLowerCase()} (la sede chiede ${seat.language_level})`;
    $('ai-cfu-label').textContent = show.magistrale ? 'CFU della magistrale' : 'CFU registrati';
  }

  const comma = n => Number(n).toLocaleString('it-IT', {maximumFractionDigits: 2});
  const MARK = {yes: '✓', no: '✕', unknown: '?', warn: '!'};
  async function evaluateReady(event) {
    event.preventDefault();
    remember();
    const f = event.target.elements, seat = f.destination_index.value === '' ? null : current.data.destinations[f.destination_index.value];
    const answer = k => ({yes: true, no: false}[f['ask-' + k].value] ?? null), master = f.study_level.value === 'magistrale', done = answer('erasmus');
    const body = {gpa_30: number(f, 'gpa_30'), credits: number(f, 'credits'), first_year: number(f, 'first_year'), study_level: f.study_level.value || null,
      degree_grade: master ? number(f, 'degree_grade') : null, degree_honours: master && f.degree_honours.checked, departure_level: moving() ? 'magistrale' : null,
      erasmus_months: done ? number(f, 'erasmus_months') : done === false ? 0 : null, owes_refund: answer('refund'), lives_in_italy: answer('italy'), withdrew: answer('withdrew'),
      languages: seat?.language && f.language.value ? {[seat.language]: f.language.value} : {}, destination_index: number(f, 'destination_index')};
    const button = event.target.querySelector('.bv-main');
    button.disabled = true;
    try {
      const r = await request('POST', '/me/calls/' + encodeURIComponent(current.id) + '/eligibility', body), score = r.score;
      const [title, tone] = r.status === 'missing' ? [r.blocked === 'destination' ? 'Non puoi scegliere questa sede' : 'Così non puoi fare domanda', 'no']
        : r.status === 'check' ? ['Manca qualche risposta', 'warn'] : r.warning ? ['Puoi fare domanda, ma leggi l’avviso', 'warn'] : ['Puoi fare domanda', 'ok'];
      const order = ['no', 'warn', 'unknown', 'yes'], rows = [...r.rows].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
      const away = seat && r.grant?.status === 'found' && /extra UE/i.test(r.grant.label);
      $('ai-result').innerHTML = `
        <div class="ai-verdict ${tone}"><strong>${title}</strong>${seat ? `<span>${esc(seat.university)}, ${esc(seat.country)}</span>` : ''}</div>
        <div class="bv-score">${score.estimable
          ? `<p>Il tuo punteggio</p><b>${comma(score.total)}</b>${score.parts.length ? `<ul>${score.parts.map(x => `<li><span>${esc(x.label)}</span><b>${comma(x.points)}</b></li>`).join('')}</ul>` : ''}
             ${score.zero ? '' : '<p class="bv-rank">UdA ordina gli studenti con questo numero: più è alto, più sei avanti in graduatoria.</p>'}
             ${master && !score.zero ? '<p class="bv-warn"><b>Questo punteggio può essere più alto.</b> Abbiamo contato solo i CFU della magistrale. Il bando non spiega se si aggiungono anche i 180 della triennale: chiedilo all’ufficio Erasmus.</p>' : ''}
             <p class="bv-small">${score.zero ? 'È la penalità prevista dal bando per chi ha rinunciato.' : `${!score.ingenium && current.data.destinations.some(x => x.ingenium && (!level || x.study_levels.includes(level))) ? 'Con una sede INGENIUM avresti 10 punti in più. ' : ''}Da solo non dice se sarai preso: dipende da chi altro chiede la stessa sede. UdA conta solo gli esami registrati su ESSE3.`}</p>`
          : `<p>Il tuo punteggio</p><p>Per calcolarlo ${score.missing.length === 1 ? 'manca' : 'mancano'}: <b>${esc(score.missing.join(', '))}</b>.</p>`}</div>
        <ul class="ai-rows">${rows.map(x => `<li class="${x.status === 'warn' ? 'unknown' : x.status}"><span aria-hidden="true">${MARK[x.status]}</span><div><strong>${esc(x.label)}</strong><p>${esc(x.reason)}</p></div></li>`).join('')}</ul>
        ${r.grant?.status === 'found' ? `<p class="ai-grant">Borsa per questa sede: ${view.euro(r.grant.monthly_amount_eur)} al mese${r.grant.estimated_total_eur ? `, circa ${view.euro(r.grant.estimated_total_eur)} per ${seat.months} mesi` : ''}${away ? ', più il contributo per il viaggio' : seat.ingenium ? `, più ${/^(Irlanda|Finlandia)$/.test(seat.country) ? 395 : 309} € per il viaggio` : ''}.</p>` : ''}
        <div class="bv-notes"><strong>Da ricordare</strong><ul>${r.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
      // SCHENGLY_MATCHING_PONTE: il punteggio calcolato qui passa al matching, senza riscriverlo.
      window.dispatchEvent(new CustomEvent('schengly:punteggio', {detail: {area: current.id, course, level: level || f.study_level.value, seat: number(f, 'destination_index'), result: r}}));
      $('ai-result').focus({preventScroll: true});
      $('ai-result').scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    } catch (e) { $('ai-result').innerHTML = `<div class="ai-verdict no"><strong>${esc(e.message)}</strong></div>`; }
    finally { button.disabled = false; }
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
      // Si uniscono un bando con le regole e uno o più elenchi di sedi per area (nessuna lettura dell'IA).
      const mains = calls.filter(c => !AREA_TITLE.test(c.title) && !c.source_name.startsWith('Bando unito')), lists = calls.filter(c => AREA_TITLE.test(c.title));
      const option = (c, type) => `<label class="bv-join-opt"><input type="${type}" name="${type === 'radio' ? 'join-main' : 'join-area'}" value="${esc(c.id)}" ${type === 'radio' && c === mains[0] ? 'checked' : ''}><span>${esc(type === 'radio' ? c.title : 'Area ' + c.title.match(/\bAREA\s+(.+)$/i)[1].trim().toLowerCase().replace(/^./, l => l.toUpperCase()))}<small>${esc(c.source_name)}</small></span></label>`;
      const join = !ready && mains.length && lists.length ? `<button type="button" class="bv-join" id="ai-join-open" aria-expanded="false">＋ Unisci bando e aree <span>gratis, senza IA</span></button>
        <form class="bv-join-panel" id="ai-join" hidden>
          <fieldset><legend>1 · Il bando con le regole</legend><p>Scadenze, requisiti, borse e punteggi.</p>${mains.map(c => option(c, 'radio')).join('')}</fieldset>
          <fieldset><legend>2 · Gli elenchi delle sedi</legend><p>Scegli l'elenco della tua area. Puoi sceglierne più di uno.</p>${lists.map(c => option(c, 'checkbox')).join('')}</fieldset>
          <div class="bv-join-row"><button class="bv-main" type="submit" disabled>Unisci</button><button class="bv-text" type="button" id="ai-join-close">Annulla</button><span id="ai-join-count"></span></div>
        </form>` : '';
      box.innerHTML = calls.length ? '<h4>I bandi che hai caricato</h4><p class="bv-small">Li vedi solo tu.</p>' + join + calls.map(c => `<button type="button" class="ai-item" data-id="${esc(c.id)}">${esc(c.title)}<small>${esc(c.source_name)}</small></button>`).join('') : '';
    } catch (e) { box.innerHTML = `<p class="ai-empty">${esc(e.message)}</p>`; }
  }

  function toggleJoin(open) {
    $('ai-join').hidden = !open;
    $('ai-join-open').hidden = open;
    $('ai-join-open').setAttribute('aria-expanded', open);
    (open ? $('ai-join').querySelector('input') : $('ai-join-open')).focus();
  }

  $('ai-call-list').addEventListener('change', e => {
    const form = e.target.closest('#ai-join');
    if (!form) return;
    const n = form.querySelectorAll('[name=join-area]:checked').length;
    form.querySelector('[type=submit]').disabled = !n;
    $('ai-join-count').textContent = n ? `${n} ${n === 1 ? 'elenco' : 'elenchi'} · nessuna lettura in più` : '';
  });

  $('ai-call-list').addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target, button = form.querySelector('[type=submit]'), mark = sessionMark;
    const body = {main_id: form.elements['join-main'].value, area_ids: [...form.querySelectorAll('[name=join-area]:checked')].map(i => i.value)};
    button.disabled = true;
    try {
      const call = await request('POST', '/me/calls/merge', body);
      if (mark !== api.session()) return;
      renderCall(call); status('Bando unito: trovi le sedi della tua area sulla mappa.'); reveal(); loadList();
    } catch (err) { button.disabled = false; status(err.message, true); }
  });

  $('ai-call-list').addEventListener('click', async e => {
    if (e.target.closest('#ai-join-open')) return toggleJoin(true);
    if (e.target.closest('#ai-join-close')) return toggleJoin(false);
    const item = e.target.closest('.ai-item[data-id]');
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
  async function start() { await loadReady(); loadList(); }
  stage('idle');
  sheet();
  home(false);
  start();
})();
