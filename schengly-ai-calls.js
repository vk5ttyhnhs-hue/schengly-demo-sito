/* SCHENGLY_AI_CALLS_V1 — Modulo 1: AI Bando Parser & Eligibility Matcher.
 * Il PDF del bando (documento pubblico) viene letto dal modello sul Cloud.
 * Il profilo (media, CFU, lingue) resta nella richiesta di idoneità: non viene salvato (né sul Cloud né
 * sul dispositivo, che può essere condiviso) e non viene inviato al modello.
 */
(() => {
  'use strict';
  const panel = document.getElementById('panel-bandi');
  const api = window.SchenglyCloudApi;
  if (!panel || !api) return;
  const {request, readDocument, esc, date} = api;
  const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const LANGS = [['en', 'Inglese'], ['es', 'Spagnolo'], ['fr', 'Francese'], ['de', 'Tedesco'], ['pt', 'Portoghese']];
  // Il profilo resta solo in memoria per la sessione corrente.
  let memory = {};
  let sessionMark = api.session();
  const STATUS = {eligible: ['Requisiti soddisfatti', 'ok'], check: ['Da verificare', 'warn'], missing: ['Requisito mancante', 'no']};
  const ROW = {yes: '✓', no: '✕', unknown: '?'};
  let current = null;

  const section = document.createElement('section');
  section.className = 'ai-module';
  section.setAttribute('aria-labelledby', 'ai-calls-title');
  section.innerHTML = `
    <div class="ai-hero"><div><span class="ai-kicker">MODULO 1 · AI</span><h3 id="ai-calls-title">Analizza un bando con l'AI</h3>
      <p>Carica il PDF del bando: Schengly estrae requisiti, scadenze, sedi e borse, poi confronta il tuo profilo e stima il tuo punteggio.</p></div></div>
    <div class="ai-grid">
      <form class="ai-card" id="ai-call-form">
        <h4>1 · Il bando</h4>
        <label>PDF del bando<input type="file" id="ai-call-file" accept="application/pdf"></label>
        <label>oppure incolla il testo<textarea id="ai-call-text" rows="4" maxlength="200000" placeholder="Testo del bando"></textarea></label>
        <label class="ai-check"><input type="checkbox" id="ai-call-public" required> È il bando pubblico dell'ateneo, senza graduatorie né dati personali</label>
        <button class="ai-primary" type="submit">Analizza il bando</button>
        <p class="ai-note">Il Cloud estrae il testo sul Mac, rimuove email, telefoni e codici fiscali e rifiuta gli elenchi di persone; solo il testo ripulito arriva al modello Claude di Anthropic.</p>
        <div id="ai-call-list" class="ai-list" aria-label="Bandi analizzati"></div>
      </form>
      <div class="ai-card ai-wide" id="ai-call-view"><p class="ai-empty">Nessun bando selezionato. Analizzane uno o scegline uno dall'elenco.</p></div>
    </div>
    <p id="ai-call-status" class="ai-status" role="status" aria-live="polite"></p>`;
  panel.append(section);
  const $ = id => document.getElementById(id);
  const status = (text, error = false) => { $('ai-call-status').textContent = text; $('ai-call-status').dataset.error = error; };

  function profile() { return memory; }

  function resetIfSessionChanged() {
    const mark = api.session();
    if (mark === sessionMark) return;
    sessionMark = mark;
    memory = {};
    current = null;
    $('ai-call-view').innerHTML = '<p class="ai-empty">Nessun bando selezionato. Analizzane uno o scegline uno dall\u2019elenco.</p>';
    $('ai-call-list').innerHTML = '';
    status('');
    loadList();
  }

  function renderCall(call) {
    current = call;
    const d = call.data, p = profile();
    const list = (items, fn) => items.length ? '<ul>' + items.map(fn).join('') + '</ul>' : '<p class="ai-empty">Non indicato nel bando.</p>';
    $('ai-call-view').innerHTML = `
      <div class="ai-head"><div><span class="ai-kicker">${esc(d.institution)} · ${esc(d.academic_year || 'anno non indicato')}</span><h4>${esc(d.title)}</h4></div>
        <button type="button" class="ai-secondary" id="ai-call-delete">Elimina</button></div>
      <div class="ai-cols">
        <div><h5>Scadenze</h5>${list(d.deadlines, x => `<li><strong>${esc(date(x.date))}</strong> · ${esc(x.label)}</li>`)}</div>
        <div><h5>Requisiti</h5>${list(d.requirements, x => `<li>${esc(x.description)}</li>`)}</div>
        <div><h5>Borse</h5>${list(d.grants, x => `<li>${esc(x.label)}: ${x.monthly_amount_eur == null ? 'importo non indicato' : '€' + esc(x.monthly_amount_eur) + '/mese'}${x.countries.length ? ' · ' + esc(x.countries.join(', ')) : ''}</li>`)}</div>
        <div><h5>Graduatoria</h5>${list(d.scoring, x => `<li>${esc(x.description)}${x.max_points != null ? ' · max ' + esc(x.max_points) + ' pt' : ''}</li>`)}</div>
      </div>
      <h5>Sedi (${d.destinations.length})</h5>
      <div class="ai-table-wrap"><table class="ai-table"><thead><tr><th>Università</th><th>Paese</th><th>Posti</th><th>Mesi</th><th>Lingua</th></tr></thead><tbody>
        ${d.destinations.map(x => `<tr><td>${esc(x.university)}</td><td>${esc(x.country)}</td><td>${esc(x.places ?? '—')}</td><td>${esc(x.months ?? '—')}</td><td>${esc([x.language, x.language_level].filter(Boolean).join(' ') || '—')}</td></tr>`).join('')}
      </tbody></table></div>
      ${d.uncertainties.length ? `<div class="ai-warn"><strong>Punti da verificare nel testo ufficiale</strong>${list(d.uncertainties, x => `<li>${esc(x)}</li>`)}</div>` : ''}
      <form id="ai-profile-form" class="ai-profile">
        <h5>2 · Il tuo profilo di idoneità</h5>
        <div class="ai-fields">
          <label>Media (/30)<input name="gpa_30" type="number" min="18" max="31" step="0.01" value="${esc(p.gpa_30 ?? '')}"></label>
          <label>CFU acquisiti<input name="credits" type="number" min="0" max="400" step="0.5" value="${esc(p.credits ?? '')}"></label>
          <label>Ciclo<select name="study_level"><option value="">—</option>${['triennale', 'magistrale', 'ciclo-unico', 'dottorato'].map(v => `<option ${p.study_level === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label>Anno di corso<input name="enrolment_year" type="number" min="1" max="8" value="${esc(p.enrolment_year ?? '')}"></label>
          ${LANGS.map(([code, name]) => `<label>${name}<select name="lang-${code}"><option value="">—</option>${LEVELS.map(l => `<option ${p.languages?.[code] === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}
          <label class="ai-span">Sede di interesse<select name="destination_index"><option value="">Nessuna in particolare</option>${d.destinations.map((x, i) => `<option value="${i}">${esc(x.university)} · ${esc(x.country)}</option>`).join('')}</select></label>
        </div>
        <button class="ai-primary" type="submit">Verifica idoneità e punteggio</button>
        <p class="ai-note">Questi dati restano sul tuo dispositivo e servono solo al calcolo: non vengono salvati sul Cloud né inviati al modello.</p>
      </form>
      <div id="ai-result" aria-live="polite"></div>`;
    $('ai-call-delete').onclick = async () => {
      if (!confirm('Eliminare questo bando analizzato?')) return;
      try { await request('DELETE', '/me/calls/' + encodeURIComponent(call.id)); current = null; $('ai-call-view').innerHTML = '<p class="ai-empty">Bando eliminato.</p>'; loadList(); }
      catch (e) { status(e.message, true); }
    };
    $('ai-profile-form').onsubmit = evaluate;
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
        : r.grant.status === 'found' ? `<p class="ai-grant">Borsa per la sede scelta: €${esc(r.grant.monthly_amount_eur ?? '—')}/mese${r.grant.estimated_total_eur ? ' · circa €' + esc(r.grant.estimated_total_eur) + ' per l\u2019intero periodo' : ''} (${esc(r.grant.label)}).</p>`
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
      box.innerHTML = calls.length ? '<h5>Bandi analizzati</h5>' + calls.map(c => `<button type="button" class="ai-item" data-id="${esc(c.id)}">${esc(c.title)}<small>${esc(c.source_name)}</small></button>`).join('') : '';
    } catch (e) { box.innerHTML = `<p class="ai-empty">${esc(e.message)}</p>`; }
  }

  $('ai-call-list').addEventListener('click', async e => {
    const item = e.target.closest('[data-id]');
    if (!item) return;
    try { renderCall(await request('GET', '/me/calls/' + encodeURIComponent(item.dataset.id))); status(''); }
    catch (err) { status(err.message, true); }
  });

  $('ai-call-form').onsubmit = async e => {
    e.preventDefault();
    const button = e.target.querySelector('button[type=submit]');
    try {
      const doc = await readDocument($('ai-call-file'), $('ai-call-text'));
      button.disabled = true;
      status('Analisi in corso: può richiedere fino a un minuto…');
      renderCall(await request('POST', '/me/calls/extract', doc, {timeout: 240000}));
      status('Bando analizzato. Verifica sempre i dati sul testo ufficiale.');
      e.target.reset();
      loadList();
    } catch (err) { status(err.message, true); }
    finally { button.disabled = false; }
  };

  api.onPanelShow('bandi', resetIfSessionChanged);
  window.addEventListener('storage', resetIfSessionChanged);
  loadList();
})();
