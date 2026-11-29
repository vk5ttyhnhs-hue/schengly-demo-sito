/* SCHENGLY_PORTALE_DOCENTE_V1 — revisione delle bozze OLA da parte del docente (punto 12). */
(() => {
  'use strict';
  const api = window.SchenglyCloudApi;
  if (!api) return;
  const {request, esc, BACKEND} = api;
  const TOKEN = 'schengly_staff_token_v1', BASE = 'schengly_cloud_backend_v1';
  const SEM = {first: 'Primo semestre', second: 'Secondo semestre', annual: 'Annuale'};
  const STATE = {submitted: ['Da revisionare', 'warn'], approved: ['Approvata', 'ok'], changes_requested: ['Modifiche richieste', 'no'], rejected: ['Respinta', 'no']};
  const $ = id => document.getElementById(id);
  let pendingEmail = null, current = null;
  const status = (text, error = false) => { $('pd-status').textContent = text; $('pd-status').dataset.error = error; };
  const staff = (method, path, body) => request(method, path, body, {tokenKey: TOKEN});
  const bar = v => `<span class="ai-bar" style="--v:${Math.max(0, Math.min(100, Number(v) || 0))}%"><b>${esc(v)}%</b></span>`;

  function base() {
    const raw = $('pd-server').value.trim().replace(/\/+$/, '');
    if (!BACKEND.test(raw)) throw new Error('Indirizzo del Cloud non ammesso.');
    return raw;
  }

  $('pd-start').onsubmit = async e => {
    e.preventDefault();
    try {
      pendingEmail = $('pd-email').value.trim().toLowerCase();
      const reply = await request('POST', '/staff/auth/start', {email: pendingEmail}, {base: base(), token: null});
      localStorage.setItem(BASE, base());
      $('pd-verify').hidden = false; $('pd-code').focus();
      status(reply.message);
    } catch (err) { status(err.message, true); }
  };

  $('pd-verify').onsubmit = async e => {
    e.preventDefault();
    try {
      const reply = await request('POST', '/staff/auth/verify', {email: pendingEmail, code: $('pd-code').value.trim()}, {base: base(), token: null});
      sessionStorage.setItem(TOKEN, reply.token);
      $('pd-code').value = '';
      enter(reply.reviewer);
    } catch (err) { status(err.message, true); }
  };

  $('pd-logout').onclick = async () => {
    try { await staff('POST', '/staff/auth/logout'); } catch (_) { /* la sessione può essere già scaduta */ }
    try { sessionStorage.removeItem(TOKEN); localStorage.removeItem(TOKEN); } catch (_) { /* nessun archivio */ }
    location.reload();
  };

  function enter(reviewer) {
    $('pd-login').hidden = true; $('pd-app').hidden = false; $('pd-logout').hidden = false; $('pd-dash').hidden = false;
    $('pd-who').textContent = reviewer.name + ' · ' + reviewer.department;
    status('');
    // Dalla dashboard del coordinatore: apre direttamente la richiesta indicata.
    const wanted = /^#ola=([A-Za-z0-9-]{1,40})$/.exec(location.hash);
    if (wanted) { $('pd-filter').value = ''; open(wanted[1]); }
    loadList();
  }

  async function loadList() {
    try {
      const filter = $('pd-filter').value;
      const items = await staff('GET', '/staff/ola' + (filter ? '?status=' + encodeURIComponent(filter) : ''));
      $('pd-list').innerHTML = items.map(d => `<button type="button" class="ai-item" data-id="${esc(d.id)}">${esc(d.student.email)}<small>${esc(d.receiving.institution)} · ${esc(d.academic_year)} · ${STATE[d.status][0]}</small></button>`).join('') || '<p class="ai-empty">Nessuna richiesta.</p>';
    } catch (err) { if (err.status === 401) { sessionStorage.removeItem(TOKEN); location.reload(); } status(err.message, true); }
  }

  $('pd-filter').onchange = loadList;
  $('pd-list').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) open(b.dataset.id); });

  async function open(id) {
    try { current = await staff('GET', '/staff/ola/' + encodeURIComponent(id)); render(); }
    catch (err) { status(err.message, true); }
  }

  function component(c, i, decidable) {
    const side = (label, course) => course ? `<div><strong>${label}</strong><div>${esc(course.title)} · ${esc(course.ects)} ECTS${course.code ? ' · ' + esc(course.code) : ''}</div>
      <div class="pd-syllabus">${esc(course.content || 'Programma non fornito dallo studente.')}</div></div>` : `<div><strong>${label}</strong><p class="ai-empty">Nessun esame da riconoscere.</p></div>`;
    return `<div class="pd-component"><div class="ai-head"><strong>Componente ${i + 1}</strong>${c.affinity ? `<span>${bar(c.affinity.affinity)}<small class="ai-note">contenuti ${c.affinity.semantic}% · crediti ${c.affinity.credits}%</small></span>` : ''}</div>
      <div class="pd-compare">${side('All’estero (Tabella A)', c.host)}${side('Da riconoscere (Tabella B)', c.home)}</div>
      ${decidable ? `<div class="pd-choice"><label><input type="radio" name="c${i}" value="approved" ${c.decision === 'rejected' ? '' : 'checked'}>Approva</label>
        <label><input type="radio" name="c${i}" value="rejected" ${c.decision === 'rejected' ? 'checked' : ''}>Rifiuta</label>
        <input name="n${i}" maxlength="500" placeholder="Nota per lo studente (facoltativa)" value="${esc(c.decision_note || '')}"></div>`
        : c.decision ? `<p class="ai-note">Decisione: ${c.decision === 'approved' ? 'approvato' : 'rifiutato'} ${c.decision_note ? '· ' + esc(c.decision_note) : ''}</p>` : ''}</div>`;
  }

  function render() {
    const d = current, decidable = d.status === 'submitted', [label, tone] = STATE[d.status];
    $('pd-detail').innerHTML = `<div class="ai-head"><div><span class="ai-kicker">${esc(d.academic_year)} · ${esc(SEM[d.semester])}</span>
        <h4>${esc(d.student.email)} → ${esc(d.receiving.institution)}</h4><p class="ai-note">${esc(d.student.course)}${d.receiving.erasmus_code ? ' · ' + esc(d.receiving.erasmus_code) : ''}${d.language.name ? ' · lingua ' + esc(d.language.name) + ' ' + esc(d.language.level || '') : ''}</p></div>
        <span class="ai-badge ${tone}">${label}</span></div>
      <p class="ai-note">Totale all'estero ${esc(d.totals.host_ects)} ECTS · riconosciuti ${esc(d.totals.home_ects)} ECTS · obiettivo ${esc(d.totals.target)} ECTS</p>
      ${d.warnings.length ? `<div class="ai-warn"><ul>${d.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
      <form id="pd-decision" class="ai-card" style="border:0;padding:0">
        ${d.components.map((c, i) => component(c, i, decidable)).join('')}
        ${decidable ? `<label>Nota generale<textarea name="note" rows="3" maxlength="2000"></textarea></label>
        <div class="ai-actions"><button class="ai-primary" value="approved">Approva il Learning Agreement</button>
          <button class="ai-secondary" value="changes_requested">Chiedi modifiche</button>
          <button class="ai-secondary" value="rejected">Respingi</button></div>` : ''}
      </form>
      ${d.history?.length ? `<details class="ai-details"><summary>Storico</summary><ul>${d.history.map(h => `<li>${new Date(h.created_at * 1000).toLocaleString('it-IT')} · ${esc(h.reviewer)} · ${esc(STATE[h.decision]?.[0] || h.decision)}${h.note ? ' · ' + esc(h.note) : ''}${(h.components || []).length ? '<ul>' + h.components.map(c => `<li>${esc(h.evaluated?.components?.[c.index]?.host?.title || 'componente ' + (c.index + 1))}: ${c.decision === 'rejected' ? 'rifiutato' : 'approvato'}${c.note ? ' · ' + esc(c.note) : ''}</li>`).join('') + '</ul>' : ''}</li>`).join('')}</ul></details>` : ''}`;
    const form = $('pd-decision');
    form.onsubmit = async e => {
      e.preventDefault();
      const decision = e.submitter?.value;
      if (!decision) return;
      const f = form.elements;
      const components = d.components.map((_, i) => ({index: i, decision: f['c' + i].value, note: f['n' + i].value}));
      const verb = {approved: 'approvare', changes_requested: 'chiedere modifiche per', rejected: 'respingere'}[decision];
      if (!confirm(`Confermi di ${verb} questo Learning Agreement?`)) return;
      try {
        current = await staff('POST', '/staff/ola/' + encodeURIComponent(d.id) + '/decision', {decision, note: f.note.value, components});
        render(); loadList();
        status('Decisione registrata. Lo studente la vede nella sua app.');
      } catch (err) { status(err.message, true); }
    };
  }

  (async () => {
    try { const saved = localStorage.getItem(BASE); if (saved && BACKEND.test(saved)) $('pd-server').value = saved; } catch (_) { /* nessun archivio */ }
    try { if (api.credentials(TOKEN)) enter(await staff('GET', '/staff/me')); }
    catch (_) { try { sessionStorage.removeItem(TOKEN); } catch (__) { /* nessun archivio */ } }
  })();
})();
