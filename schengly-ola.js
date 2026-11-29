/* SCHENGLY_OLA_BUILDER_V1 — Modulo 2: Smart OLA Builder & AI Syllabus Matcher.
 * I sillabi si confrontano con embeddings calcolati sul Cloud locale; la bozza OLA va al docente,
 * che ha l'ultima parola sull'approvazione.
 */
(() => {
  'use strict';
  const panel = document.getElementById('panel-la');
  const api = window.SchenglyCloudApi;
  if (!panel || !api) return;
  const {request, readDocument, esc} = api;
  const SEM = {first: 'Primo semestre', second: 'Secondo semestre', annual: 'Annuale'};
  const STATE = {draft: ['Bozza', 'warn'], submitted: ['In revisione dal docente', 'warn'], approved: ['Approvata dal docente', 'ok'],
    changes_requested: ['Modifiche richieste', 'no'], rejected: ['Respinta', 'no']};
  const data = {home: [], host: [], match: null, drafts: [], reviewers: [], candidates: []};

  panel.innerHTML = `
    <div class="sec-title">Learning Agreement</div>
    <p class="sec-sub">Confronta i programmi, ottieni l'abbinamento migliore e prepara la bozza dell'Online Learning Agreement.</p>
    <section class="ai-module" aria-labelledby="ola-title">
      <div class="ai-hero"><div><span class="ai-kicker">MODULO 2 · AI</span><h3 id="ola-title">Smart OLA Builder</h3>
        <p>Gli esami del tuo corso e quelli dell'ateneo ospitante vengono confrontati per contenuto e crediti. Ogni abbinamento ha un indice di affinità; la decisione finale spetta al docente.</p></div></div>
      <div class="ai-grid ola-two">
        <div class="ai-card"><h4>1 · I tuoi esami (ateneo di origine)</h4>
          <div id="ola-home" class="ai-list"></div>
          <button type="button" class="ai-secondary" id="ola-import">Importa dal Libretto</button>
          <button type="button" class="ai-secondary" data-add="home">Aggiungi esame</button></div>
        <div class="ai-card"><h4>2 · Corsi dell'ateneo ospitante</h4>
          <div id="ola-host" class="ai-list"></div>
          <button type="button" class="ai-secondary" data-add="host">Aggiungi corso</button>
          <details class="ai-details"><summary>Leggi un catalogo dei corsi con l'AI</summary>
            <form id="ola-catalog-form"><label>PDF del catalogo<input type="file" id="ola-catalog-file" accept="application/pdf"></label>
            <label>oppure incolla il testo<textarea id="ola-catalog-text" rows="3" maxlength="200000"></textarea></label>
            <label class="ai-check"><input type="checkbox" id="ola-catalog-public" required> È il catalogo pubblico dell'ateneo, senza dati personali</label>
            <p class="ai-note">Il Cloud estrae il testo sul Mac e rimuove email, telefoni e codici fiscali prima dell'invio al modello Claude di Anthropic.</p>
            <button class="ai-primary" type="submit">Estrai i corsi</button></form>
            <div id="ola-candidates"></div></details></div>
      </div>
      <div class="ai-card"><div class="ai-head"><h4>3 · Abbinamenti proposti</h4>
        <div class="ai-actions"><select id="ola-destination" aria-label="Ateneo ospitante"></select><button type="button" class="ai-primary" id="ola-match">Calcola affinità</button></div></div>
        <div id="ola-pairs"><p class="ai-empty">Aggiungi almeno un esame per lato, con il programma, poi calcola l'affinità.</p></div></div>
      <div class="ai-card"><div class="ai-head"><h4>4 · Bozza OLA</h4><button type="button" class="ai-link" id="ola-refresh">Aggiorna l\u2019esito</button></div><div id="ola-drafts"></div></div>
      <p id="ola-status" class="ai-status" role="status" aria-live="polite"></p>
    </section>
    <dialog id="ola-dialog" class="ai-dialog"><form id="ola-course-form" method="dialog">
      <h4 id="ola-dialog-title">Corso</h4>
      <input type="hidden" name="id"><input type="hidden" name="side">
      <label>Ateneo<input name="institution" required minlength="2" maxlength="200"></label>
      <div class="ai-fields"><label>Codice<input name="code" maxlength="40"></label>
        <label>ECTS<input name="ects" type="number" min="0.5" max="60" step="0.5" required></label>
        <label>Semestre<select name="semester"><option value="">—</option><option value="first">Primo</option><option value="second">Secondo</option><option value="annual">Annuale</option></select></label>
        <label>Lingua<input name="language" maxlength="40"></label></div>
      <label>Titolo<input name="title" required minlength="2" maxlength="160"></label>
      <label>Programma e risultati di apprendimento<textarea name="content" rows="7" maxlength="12000" placeholder="Incolla il programma ufficiale: più è completo, più l'affinità è affidabile."></textarea></label>
      <div class="ai-actions"><button class="ai-primary" value="save">Salva</button><button class="ai-secondary" value="cancel" formnovalidate>Annulla</button></div>
    </form></dialog>`;
  const $ = id => document.getElementById(id);
  const status = (text, error = false) => { $('ola-status').textContent = text; $('ola-status').dataset.error = error; };
  const fail = e => status(e.message, true);

  function courseItem(c) {
    return `<div class="ai-course"><div><strong>${esc(c.title)}</strong><small>${esc([c.code, c.ects + ' ECTS', c.institution].filter(Boolean).join(' · '))}${c.content ? '' : ' · <em>programma mancante</em>'}</small></div>
      <span><button type="button" class="ai-link" data-edit="${esc(c.id)}">Modifica</button><button type="button" class="ai-link" data-remove="${esc(c.id)}">Elimina</button></span></div>`;
  }

  const institutionKey = name => String(name || '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');

  function destinations() {
    const seen = new Map();
    for (const c of data.host) if (!seen.has(institutionKey(c.institution))) seen.set(institutionKey(c.institution), c.institution);
    return [...seen.values()];
  }

  function renderCourses() {
    $('ola-home').innerHTML = data.home.map(courseItem).join('') || '<p class="ai-empty">Nessun esame.</p>';
    $('ola-host').innerHTML = data.host.map(courseItem).join('') || '<p class="ai-empty">Nessun corso.</p>';
    const select = $('ola-destination'), chosen = select.value;
    select.innerHTML = destinations().map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
    if (destinations().includes(chosen)) select.value = chosen;
  }

  async function loadCourses() {
    const all = await request('GET', '/me/syllabi');
    data.home = all.filter(c => c.side === 'home');
    data.host = all.filter(c => c.side === 'host');
    renderCourses();
  }

  function openCourse(side, course = {}) {
    const f = $('ola-course-form');
    f.reset();
    for (const el of f.elements) if (el.name) el.value = course[el.name] ?? '';
    f.elements.side.value = side;
    if (!course.institution && side === 'host' && data.host[0]) f.elements.institution.value = data.host[0].institution;
    $('ola-dialog-title').textContent = (course.id ? 'Modifica ' : 'Nuovo ') + (side === 'home' ? 'esame di origine' : 'corso ospitante');
    $('ola-dialog').showModal();
  }

  $('ola-course-form').addEventListener('submit', async e => {
    if (e.submitter?.value !== 'save') return;
    e.preventDefault();
    const f = e.target.elements;
    const body = {institution: f.institution.value, code: f.code.value || null, title: f.title.value, ects: Number(f.ects.value),
      semester: f.semester.value || null, language: f.language.value || null, content: f.content.value};
    try {
      if (f.id.value) await request('PATCH', '/me/syllabi/' + encodeURIComponent(f.id.value), body);
      else await request('POST', '/me/syllabi', {...body, side: f.side.value});
      $('ola-dialog').close();
      await loadCourses();
      status('Corso salvato.');
    } catch (err) { fail(err); }
  });

  panel.addEventListener('click', async e => {
    const t = e.target;
    if (t.dataset.add) openCourse(t.dataset.add);
    else if (t.dataset.edit) { const c = [...data.home, ...data.host].find(x => x.id === t.dataset.edit); if (c) openCourse(c.side, c); }
    else if (t.dataset.remove) {
      if (!confirm('Eliminare questo corso?')) return;
      try { await request('DELETE', '/me/syllabi/' + encodeURIComponent(t.dataset.remove)); await loadCourses(); } catch (err) { fail(err); }
    } else if (t.dataset.candidate) {
      const c = data.candidates[Number(t.dataset.candidate)];
      if (!c.ects) {
        // Crediti non letti nel catalogo: lo studente li inserisce prima di salvare.
        openCourse('host', {...c, ects: ''});
        status('Indica i crediti ECTS del corso prima di salvarlo.');
        return;
      }
      try {
        await request('POST', '/me/syllabi', {side: 'host', institution: c.institution, code: c.code, title: c.title,
          ects: c.ects, semester: c.semester, language: c.language, content: c.content});
        t.disabled = true; t.textContent = 'Aggiunto'; await loadCourses();
      } catch (err) { fail(err); }
    } else if (t.dataset.submit) submitDraft(t.dataset.submit);
    else if (t.dataset.export) exportDraft(t.dataset.export);
    else if (t.dataset.reopen) fillDraftForm(data.drafts.find(d => d.id === t.dataset.reopen));
    else if (t.dataset.discard) {
      if (!confirm('Eliminare questa bozza?')) return;
      try { await request('DELETE', '/me/ola/' + encodeURIComponent(t.dataset.discard)); await loadDrafts(); } catch (err) { fail(err); }
    }
  });

  $('ola-import').onclick = async () => {
    try {
      const exams = await request('GET', '/me/exams?limit=100');
      const known = new Set(data.home.map(c => c.title.toLowerCase()));
      let added = 0;
      for (const exam of exams) {
        if (known.has(exam.title.toLowerCase())) continue;
        // Solo titolo e crediti: le note del Libretto sono private e non finiscono nel programma letto dal docente.
        await request('POST', '/me/syllabi', {side: 'home', institution: 'Ateneo di origine', title: exam.title, ects: exam.ects, content: ''});
        added++;
      }
      await loadCourses();
      status(added ? `${added} esami importati: aggiungi il programma di ciascuno per un confronto affidabile.` : 'Nessun nuovo esame da importare.');
    } catch (err) { fail(err); }
  };

  $('ola-catalog-form').onsubmit = async e => {
    e.preventDefault();
    const button = e.target.querySelector('button');
    try {
      const doc = await readDocument($('ola-catalog-file'), $('ola-catalog-text'));
      button.disabled = true; status('Lettura del catalogo in corso…');
      const result = await request('POST', '/me/syllabi/extract', doc, {timeout: 240000});
      data.candidates = result.courses.map(c => ({...c, institution: result.institution}));
      $('ola-candidates').innerHTML = data.candidates.length ? data.candidates.map((c, i) => `<div class="ai-course"><div><strong>${esc(c.title)}</strong><small>${esc([c.code, c.ects ? c.ects + ' ECTS' : 'ECTS da verificare'].filter(Boolean).join(' · '))}</small></div><button type="button" class="ai-link" data-candidate="${i}">Aggiungi</button></div>`).join('') : '<p class="ai-empty">Nessun corso trovato.</p>';
      status('Corsi estratti: aggiungi quelli che ti interessano e controlla i crediti.');
    } catch (err) { fail(err); } finally { button.disabled = false; }
  };

  const bar = value => `<span class="ai-bar" style="--v:${Math.max(0, Math.min(100, Number(value) || 0))}%"><b>${esc(value)}%</b></span>`;

  $('ola-match').onclick = async () => {
    try {
      status('Calcolo dell’affinità in corso…');
      const destination = $('ola-destination').value;
      if (!destination) { status('Aggiungi almeno un corso dell\u2019ateneo ospitante.', true); return; }
      data.match = await request('POST', '/me/ola/match', {host_institution: destination}, {timeout: 180000});
      data.destination = destination;
      renderPairs();
      status('Abbinamenti calcolati. Puoi cambiare corso ospitante e poi creare la bozza.');
    } catch (err) { fail(err); }
  };

  function renderPairs() {
    const m = data.match;
    const offered = data.host.filter(h => institutionKey(h.institution) === institutionKey(data.destination));
    const options = (homeId, chosen) => `<option value="">Nessun abbinamento</option>` + offered.map(h => {
      const alt = m.alternatives[homeId]?.find(a => a.host.id === h.id);
      return `<option value="${esc(h.id)}" ${h.id === chosen ? 'selected' : ''}>${esc(h.title)}${alt ? ' · ' + alt.affinity + '%' : ''}</option>`;
    }).join('');
    const rows = [...m.pairs.map(p => ({home: p.home, host: p.host.id, score: p})), ...m.unmatched_home.map(h => ({home: h, host: '', score: null}))];
    $('ola-pairs').innerHTML = `<p class="ai-note">${esc(m.note)}</p>
      <div class="ai-table-wrap"><table class="ai-table"><thead><tr><th>Esame di origine</th><th>Corso ospitante proposto</th><th>Affinità</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.home.title)} <small>${esc(r.home.ects)} ECTS</small></td><td><select data-home="${esc(r.home.id)}">${options(r.home.id, r.host)}</select></td><td>${r.score ? bar(r.score.affinity) + `<small>contenuti ${r.score.semantic}% · crediti ${r.score.credits}%</small>` : '—'}</td></tr>`).join('')}
      </tbody></table></div>
      <form id="ola-draft-form" class="ai-profile"><h5>Dati della mobilità</h5><div class="ai-fields">
        <label class="ai-span">Ateneo ospitante<input name="receiving_institution" required minlength="2" maxlength="200" value="${esc(data.destination || '')}" readonly></label>
        <label>Codice Erasmus<input name="receiving_erasmus_code" maxlength="40" placeholder="es. E MADRID03"></label>
        <label>Anno accademico<input name="academic_year" required pattern="20\\d\\d/20\\d\\d" placeholder="2027/2028"></label>
        <label>Periodo<select name="semester">${Object.entries(SEM).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label>Lingua dei corsi<input name="language" maxlength="40"></label>
        <label>Livello<select name="language_level"><option value="">—</option>${['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(l => `<option>${l}</option>`).join('')}</select></label>
      </div><input type="hidden" name="draft_id"><button class="ai-primary" type="submit">Genera la bozza OLA</button></form>`;
    $('ola-draft-form').onsubmit = saveDraft;
  }

  function fillDraftForm(draft) {
    if (!draft) return;
    if (!data.match || institutionKey(data.destination) !== institutionKey(draft.receiving.institution)) {
      status('Scegli l\u2019ateneo della bozza e calcola l\u2019affinità, poi premi di nuovo «Modifica».', true);
      const select = $('ola-destination');
      if ([...select.options].some(o => institutionKey(o.value) === institutionKey(draft.receiving.institution))) select.value = draft.receiving.institution;
      return;
    }
    const f = $('ola-draft-form').elements;
    f.receiving_institution.value = draft.receiving.institution; f.receiving_erasmus_code.value = draft.receiving.erasmus_code || '';
    f.academic_year.value = draft.academic_year; f.semester.value = draft.semester;
    f.language.value = draft.language.name || ''; f.language_level.value = draft.language.level || ''; f.draft_id.value = draft.id;
    for (const select of $('ola-pairs').querySelectorAll('select[data-home]')) {
      select.value = draft.components.find(c => c.home?.id === select.dataset.home)?.host.id || '';
    }
    $('ola-draft-form').scrollIntoView({behavior: 'smooth'});
    status('Modifica gli abbinamenti e premi di nuovo «Genera la bozza OLA».');
  }

  async function saveDraft(e) {
    e.preventDefault();
    const f = e.target.elements;
    const components = [...$('ola-pairs').querySelectorAll('select[data-home]')].filter(s => s.value).map(s => ({host_id: s.value, home_id: s.dataset.home}));
    if (!components.length) { status('Scegli almeno un abbinamento.', true); return; }
    const body = {receiving_institution: f.receiving_institution.value, receiving_erasmus_code: f.receiving_erasmus_code.value || null,
      academic_year: f.academic_year.value, semester: f.semester.value, language: f.language.value || null,
      language_level: f.language_level.value || null, components};
    try {
      if (f.draft_id.value) await request('PUT', '/me/ola/' + encodeURIComponent(f.draft_id.value), body, {timeout: 120000});
      else await request('POST', '/me/ola', body, {timeout: 120000});
      f.draft_id.value = '';
      await loadDrafts();
      status('Bozza OLA pronta. Controlla gli avvisi e inviala al tuo docente.');
      $('ola-drafts').scrollIntoView({behavior: 'smooth'});
    } catch (err) { fail(err); }
  }

  function draftCard(d) {
    const [label, tone] = STATE[d.status];
    const editable = d.status === 'draft' || d.status === 'changes_requested';
    const history = (d.history || []).map(h => {
      const verdict = STATE[h.decision]?.[0] || h.decision;
      const parts = (h.components || []).filter(c => c.note || c.decision === 'rejected').map(c => {
        const course = h.evaluated?.components?.[c.index]?.host?.title || `componente ${c.index + 1}`;
        return `${course}: ${c.decision === 'rejected' ? 'rifiutato' : 'approvato'}${c.note ? ' · ' + c.note : ''}`;
      });
      return `<li>${esc(new Date(h.created_at * 1000).toLocaleDateString('it-IT'))} · ${esc(h.reviewer)} · ${esc(verdict)}${h.note ? ' · «' + esc(h.note) + '»' : ''}${parts.length ? '<ul>' + parts.map(p => `<li>${esc(p)}</li>`).join('') + '</ul>' : ''}</li>`;
    }).join('');
    return `<article class="ola-draft"><div class="ai-head"><div><span class="ai-kicker">${esc(d.academic_year)} · ${esc(SEM[d.semester])}</span>
        <h5>${esc(d.receiving.institution)}</h5></div><span class="ai-badge ${tone}">${label}</span></div>
      <div class="ai-table-wrap"><table class="ai-table"><thead><tr><th>Tabella A · all'estero</th><th>ECTS</th><th>Tabella B · riconosciuto</th><th>ECTS</th><th>Affinità</th><th>Docente</th></tr></thead><tbody>
        ${d.components.map(c => `<tr><td>${esc(c.host.title)}</td><td>${esc(c.host.ects)}</td><td>${esc(c.home?.title || '—')}</td><td>${esc(c.home?.ects ?? '—')}</td><td>${c.affinity ? bar(c.affinity.affinity) : '—'}</td><td>${c.decision === 'approved' ? '✓' : c.decision === 'rejected' ? '✕ ' + esc(c.decision_note) : ''}</td></tr>`).join('')}
        <tr class="ai-total"><td>Totale</td><td>${esc(d.totals.host_ects)}</td><td></td><td>${esc(d.totals.home_ects)}</td><td colspan="2">obiettivo ${esc(d.totals.target)} ECTS</td></tr>
      </tbody></table></div>
      ${d.warnings.length ? `<div class="ai-warn"><ul>${d.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
      ${d.reviewer ? `<p class="ai-note">Docente: ${esc(d.reviewer.name)} · ${esc(d.reviewer.department)}</p>` : ''}
      ${history ? `<details class="ai-details" open><summary>Decisioni del docente</summary><ul class="ai-note">${history}</ul></details>` : ''}
      <div class="ai-actions">
        ${editable ? `<select id="ola-reviewer-${esc(d.id)}" aria-label="Docente">${data.reviewers.map(r => `<option value="${esc(r.id)}" ${r.id === d.reviewer_id ? 'selected' : ''}>${esc(r.name)} · ${esc(r.department)}</option>`).join('') || '<option value="">Nessun docente abilitato</option>'}</select>
          <button type="button" class="ai-primary" data-submit="${esc(d.id)}">Invia al docente</button>
          <button type="button" class="ai-secondary" data-reopen="${esc(d.id)}">Modifica</button>` : ''}
        <button type="button" class="ai-secondary" data-export="${esc(d.id)}">Esporta (formato EWP)</button>
        ${d.status !== 'submitted' && d.status !== 'approved' ? `<button type="button" class="ai-link" data-discard="${esc(d.id)}">Elimina</button>` : ''}
      </div></article>`;
  }

  async function loadDrafts() {
    const list = await request('GET', '/me/ola');
    data.drafts = await Promise.all(list.map(d => request('GET', '/me/ola/' + encodeURIComponent(d.id))));
    $('ola-drafts').innerHTML = data.drafts.map(draftCard).join('') || '<p class="ai-empty">Nessuna bozza. Calcola l’affinità e genera la prima.</p>';
  }

  async function submitDraft(id) {
    const reviewer = $('ola-reviewer-' + id)?.value;
    if (!reviewer) { status('Nessun docente selezionato.', true); return; }
    try { await request('POST', '/me/ola/' + encodeURIComponent(id) + '/submit', {reviewer_id: reviewer}); await loadDrafts(); status('Bozza inviata: riceverai l’esito qui.'); }
    catch (err) { fail(err); }
  }

  async function exportDraft(id) {
    try {
      const payload = await request('GET', '/me/ola/' + encodeURIComponent(id) + '/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'}));
      const a = Object.assign(document.createElement('a'), {href: url, download: 'schengly-ola.json'});
      document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      status('File esportato. Struttura allineata a EWP: non è stato trasmesso alla rete EWP.');
    } catch (err) { fail(err); }
  }

  let sessionMark = api.session();

  async function start() {
    try {
      await loadCourses();
      data.reviewers = await request('GET', '/reviewers');
      await loadDrafts();
      status('');
    } catch (err) { fail(err); renderCourses(); }
  }

  // Al cambio di account si azzera tutto ciò che è già visualizzato; al ritorno nel pannello
  // si ricaricano le bozze, così l'esito deciso dal docente nel frattempo compare.
  function refresh() {
    const mark = api.session();
    if (mark !== sessionMark) {
      sessionMark = mark;
      Object.assign(data, {home: [], host: [], match: null, drafts: [], reviewers: [], candidates: [], destination: ''});
      $('ola-pairs').innerHTML = '<p class="ai-empty">Aggiungi almeno un esame per lato, con il programma, poi calcola l\u2019affinità.</p>';
      $('ola-candidates').innerHTML = '';
      $('ola-drafts').innerHTML = '';
      renderCourses();
      start();
      return;
    }
    loadDrafts().catch(fail);
  }
  $('ola-refresh').onclick = refresh;
  api.onPanelShow('la', refresh);
  window.addEventListener('storage', () => { if (api.session() !== sessionMark) refresh(); });
  start();
})();
