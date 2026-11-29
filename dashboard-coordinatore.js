/* SCHENGLY_DASHBOARD_COORDINATORE_V1 — quadro dei Learning Agreement ricevuti dal docente.
 * Stessa sessione del Portale docente (token docente in sessionStorage). Dati da /staff/dashboard:
 * solo le bozze inviate a questo docente; posti e scadenze sono del dipartimento.
 */
(() => {
  'use strict';
  const api = window.SchenglyCloudApi;
  if (!api) return;
  const {request, esc, BACKEND} = api;
  const TOKEN = 'schengly_staff_token_v1', BASE = 'schengly_cloud_backend_v1';
  const $ = id => document.getElementById(id);
  const staff = (method, path, body) => request(method, path, body, {tokenKey: TOKEN});
  const MOTO = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pendingEmail = null, D = null;

  const STATI = {
    submitted: ['Da revisionare', 'p-submitted', '#ffd25a', 'Tocca a lei'],
    changes_requested: ['Modifiche richieste', 'p-changes', '#ff7a66', 'Lo studente deve correggere'],
    approved: ['Approvato', 'p-approved', '#7fd8ff', 'Approvato, si va avanti'],
    rejected: ['Respinto', 'p-rejected', '#c792ea', 'Respinto']};
  const ORD = ['approved', 'submitted', 'changes_requested', 'rejected'];
  const SEM = {first: '1° semestre', second: '2° semestre', annual: 'Anno intero'};
  const PASSI = ['Candidatura', 'Sede', 'LA inviato', 'LA approvato', 'Accordo', 'Partenza'];
  const FATTI = {changes_requested: 2, rejected: 2, submitted: 3, approved: 4};
  const PROSSIMO = {submitted: 'tocca a lei approvare il Learning Agreement', changes_requested: 'lo studente deve correggere il Learning Agreement',
    rejected: 'Learning Agreement respinto', approved: 'prossimo passo: accordo finanziario'};

  const status = (text, error = false) => { $('dc-status').textContent = text; $('dc-status').dataset.error = error; };
  const giorno = ts => new Date(ts * 1000).toLocaleDateString('it-IT', {day: 'numeric', month: 'short'});
  const fmtData = iso => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', {day: 'numeric', month: 'long', year: 'numeric'});
  const oggi = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
  const traGiorni = iso => Math.round((new Date(iso + 'T12:00:00') - oggi()) / 864e5);
  const fa = ts => { const g = Math.floor((Date.now() / 1000 - ts) / 86400); return g <= 0 ? 'oggi' : g === 1 ? 'ieri' : g + ' giorni fa'; };
  // Il Cloud conosce solo l'email: il nome si ricava dalla parte prima della chiocciola.
  const nome = email => { const p = String(email).split('@')[0].split(/[._-]+/).filter(w => /[a-zà-ù]/i.test(w)); return p.length ? p.map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ') : email; };
  const revisione = id => 'dashboard_universita.html#ola=' + encodeURIComponent(id);

  // --- Accesso: stesso flusso del Portale docente -----------------------------------
  function base() {
    const raw = $('dc-server').value.trim().replace(/\/+$/, '');
    if (!BACKEND.test(raw)) throw new Error('Indirizzo del Cloud non ammesso.');
    return raw;
  }
  $('dc-start').onsubmit = async e => {
    e.preventDefault();
    try {
      pendingEmail = $('dc-email').value.trim().toLowerCase();
      const reply = await request('POST', '/staff/auth/start', {email: pendingEmail}, {base: base(), token: null});
      localStorage.setItem(BASE, base());
      $('dc-verify').hidden = false; $('dc-code').focus();
      status(reply.message);
    } catch (err) { status(err.message, true); }
  };
  $('dc-verify').onsubmit = async e => {
    e.preventDefault();
    try {
      const reply = await request('POST', '/staff/auth/verify', {email: pendingEmail, code: $('dc-code').value.trim()}, {base: base(), token: null});
      sessionStorage.setItem(TOKEN, reply.token);
      $('dc-code').value = '';
      load();
    } catch (err) { status(err.message, true); }
  };
  $('dc-logout').onclick = async () => {
    try { await staff('POST', '/staff/auth/logout'); } catch (_) { /* sessione già scaduta */ }
    try { sessionStorage.removeItem(TOKEN); localStorage.removeItem(TOKEN); } catch (_) { /* nessun archivio */ }
    location.reload();
  };

  async function load(year) {
    try {
      D = await staff('GET', '/staff/dashboard' + (year ? '?year=' + encodeURIComponent(year) : ''));
    } catch (err) {
      if (err.status === 401) { try { sessionStorage.removeItem(TOKEN); } catch (_) { /* nessun archivio */ } $('dc-login').hidden = false; $('dc-app').hidden = true; }
      status(err.message, true); return;
    }
    $('dc-login').hidden = true; $('dc-app').hidden = false; $('dc-logout').hidden = false; $('dc-links').hidden = false;
    status('');
    render();
  }

  // --- Disegno della pagina --------------------------------------------------------
  function render() {
    const r = D.reviewer, iniziali = r.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    $('dc-who').innerHTML = `<span class="txt"><b>${esc(r.name)}</b><br>${esc(r.department)}</span><span class="avatar">${esc(iniziali)}</span>`;
    $('dc-hello').textContent = 'Buongiorno, ' + r.name.split(/\s+/)[0] + '.';
    $('anno').innerHTML = D.years.length ? D.years.map(y => `<option${y === D.academic_year ? ' selected' : ''}>${esc(y)}</option>`).join('') : '<option>—</option>';
    kpi(); todo(); scadenze(); sedi(); filtri(); tabella();
  }
  $('anno').onchange = () => load($('anno').value);

  function kpi() {
    const t = D.totals, tot = t.students;
    const kp = [['Studenti', tot, 'Learning Agreement ricevuti', ''], ['Da revisionare', t.submitted, 'aspettano la sua risposta', 'submitted'],
      ['Modifiche richieste', t.changes_requested, 'in attesa dello studente', 'changes_requested'],
      ['Approvati', t.approved, tot ? Math.round(t.approved / tot * 100) + '% del totale' : '—', 'approved'], ['Respinti', t.rejected, 'da rivedere con lo studente', 'rejected']];
    $('kpis').innerHTML = kp.map(([tt, n, s, k]) => `<button class="kpi${k === 'submitted' && n ? ' alert' : ''}" data-s="${k}"><small>${k ? `<span class="dot" style="background:${STATI[k][2]}"></span>` : ''}${tt}</small><strong data-n="${n}">${n}</strong><span>${s}</span></button>`).join('');
    if (MOTO) document.querySelectorAll('.kpi strong').forEach((el, i) => {
      const n = +el.dataset.n, t0 = performance.now() + i * 90;
      const f = now => { const k = Math.min(1, Math.max(0, (now - t0) / 900)); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); };
      el.textContent = 0; requestAnimationFrame(f);
    });
  }
  $('kpis').onclick = e => { const b = e.target.closest('.kpi'); if (!b) return; $('fs').value = b.dataset.s; tabella(); $('rows').closest('.card').scrollIntoView({behavior: 'smooth'}); };

  function todo() {
    const L = D.students.filter(s => s.status === 'submitted').sort((a, b) => a.submitted_at - b.submitted_at);
    $('todo').innerHTML = L.map(s => `<a href="${revisione(s.id)}"><b>${esc(nome(s.email))}</b><span class="days${Date.now() / 1000 - s.submitted_at > 7 * 86400 ? ' urg' : ''}">inviato ${fa(s.submitted_at)}</span><small>${esc(s.institution)}${s.affinity !== null ? ' · affinità ' + s.affinity + '%' : ''}</small></a>`).join('')
      || '<p class="note">Niente da revisionare. Ottimo lavoro.</p>';
  }

  function scadenze() {
    const L = D.deadlines;
    if (!L.length) { $('time').innerHTML = '<p class="note">L’ufficio non ha ancora inserito le scadenze per quest’anno.</p>'; return; }
    const prossima = L.findIndex(d => traGiorni(d.due_date) >= 0);
    $('time').innerHTML = L.map((d, i) => { const g = traGiorni(d.due_date);
      return `<div class="tstep ${g < 0 ? 'done' : i === prossima ? 'now' : ''}"><b>${esc(d.label)}</b><small>${fmtData(d.due_date)}${g > 0 ? ' · tra ' + g + ' giorni' : g === 0 ? ' · oggi' : ''}</small></div>`; }).join('');
  }

  // --- Sedi e posti: corde di fibre a sinusoide, un legamento per studente -------------
  const TX = i => 40 + i * 184;
  const n1 = v => v.toFixed(1);
  const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  function liscio(P) {
    let d = `M${n1(P[0][0])},${n1(P[0][1])}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
      d += ` C${n1(p1[0] + (p2[0] - p0[0]) / 6)},${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)},${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])},${n1(p2[1])}`;
    }
    return d;
  }
  // Elica vista di lato: le fibre si stringono in un nodo a ogni tappa e si allargano tra due tappe.
  const onda = (M, s, t, x) => M.y + M.A * Math.sin(Math.PI * (x - 40) / 184) * Math.cos(s.p + 2 * Math.PI * (x - 40) / 368 - t * 1.1);
  function fibra(M, s, t, xa, xb) {
    const n = Math.max(2, Math.ceil((xb - xa) / 10)), P = [];
    for (let i = 0; i <= n; i++) { const x = xa + (xb - xa) * i / n; P.push([x, onda(M, s, t, x)]); }
    return liscio(P);
  }
  function ramo(M, R, t, o) {
    const ex = R.x1 + Math.sin(t * .7 + R.p) * R.sw, ey = R.y1 + Math.cos(t * .6 + R.p) * R.sw, y0 = onda(M, M.fili[0], t, R.x0), dx = ex - R.x0;
    const k = o * R.sp * (1 + .6 * Math.sin(t * .9 + R.p + o * 3));
    return {d: `M${n1(R.x0)},${n1(y0)} C${n1(R.x0 + dx * .5)},${n1(y0 + k)} ${n1(ex - dx * .35)},${n1(ey - k)} ${n1(ex)},${n1(ey)}`, ex, ey};
  }
  const REG = [];
  function filamento(sede, L, grande) {
    const H = grande ? 250 : 70, y = grande ? 115 : 35, r = rng(hash(sede.institution));
    const maxf = L.length ? Math.max(...L.map(s => FATTI[s.status])) : 1;
    const nf = grande ? 6 : 4, M = {y, A: grande ? 20 : 7, fin: TX(maxf), fili: Array.from({length: nf}, (_, i) => ({p: i * Math.PI / nf})), rami: []};
    const id = REG.length; REG.push(M);
    let s = `<svg data-f="${id}" viewBox="0 0 1000 ${H}" role="img" aria-label="Percorso degli studenti di ${esc(sede.institution)}">`;
    s += PASSI.map((p, i) => `<circle cx="${TX(i)}" cy="${y}" r="${grande ? 4 : 2.5}" fill="rgba(255,255,255,${i <= maxf ? .65 : .2})"/>`).join('');
    s += M.fili.map((f, i) => `<path class="fl fd" data-i="${i}" stroke="rgba(140,170,255,.2)" stroke-width="${grande ? 1.2 : .9}"/>`).join('');
    s += `<path class="fl fg flow" stroke="#8fb6ff" stroke-width="${grande ? 12 : 8}" opacity=".28" filter="url(#bagliore)"/>`;
    s += M.fili.map((f, i) => `<path class="fl fv flow" data-i="${i}" stroke="${i % 2 ? '#bcd3ff' : '#e6efff'}" stroke-width="${grande ? 1.5 : 1.1}" opacity="${i % 2 ? .7 : .95}"/>`).join('');
    const d0 = r() * 2;
    s += `<path class="fl pulse fp" stroke="#fff" stroke-width="${grande ? 5 : 3.5}" style="--d:${n1(d0)}s" filter="url(#bagliore)"/><path class="fl pulse fp" stroke="#cfe0ff" stroke-width="${grande ? 4 : 3}" style="--d:${n1(d0 + 2.3)}s" filter="url(#bagliore)"/>`;
    const quanti = {};
    L.slice().sort((a, b) => ORD.indexOf(a.status) - ORD.indexOf(b.status)).forEach((x, k) => {
      const f = FATTI[x.status], su = grande ? (k % 2 ? 1 : -1) : ((quanti['t' + f] = (quanti['t' + f] || 0) + 1) % 2 ? -1 : 1), liv = quanti[f + '_' + su] = (quanti[f + '_' + su] || 0) + 1;
      const col = STATI[x.status][2], x0 = TX(f);
      const R = {x0, x1: x0 + (grande ? 50 + liv * 18 : 28 + r() * 18), y1: y + su * (grande ? 34 + liv * 32 : 18 + r() * 7), p: r() * 6.28, sw: grande ? 4 : 1.4, sp: grande ? 5 : 2,
        fb: Array.from({length: grande ? 7 : 4}, () => ({a: (su < 0 ? -1.4 : 1.4) + (r() - .5) * 2.6, l: (grande ? 14 : 6) + r() * (grande ? 16 : 6), p: r() * 6.28}))};
      const ri = M.rami.push(R) - 1, urge = x.status === 'submitted';
      s += `<g class="br${urge ? ' urge' : ''}" style="--d:${n1(1.1 + k * .2)}s">
        <path class="fl rg" data-r="${ri}" stroke="${col}" stroke-width="${grande ? 8 : 5}" opacity=".3" filter="url(#bagliore)"/>
        ${[-1, 0, 1].map(o => `<path class="fl rs" data-r="${ri}" data-o="${o}" stroke="${col}" stroke-width="${grande ? 1.3 : .9}" opacity="${o ? .6 : .95}"/>`).join('')}
        ${R.fb.map((q, j) => `<path class="fl rf" data-r="${ri}" data-j="${j}" stroke="${col}" stroke-width="${grande ? .9 : .7}" opacity=".7"/>`).join('')}
        ${urge ? `<circle class="anello nd" data-r="${ri}" r="${grande ? 8 : 5}" fill="none" stroke="${col}" stroke-width="1.5"/>` : ''}
        <circle class="node nd" data-r="${ri}" r="${grande ? 6 : 3.5}" fill="${col}" filter="url(#bagliore)"/><circle class="nd" data-r="${ri}" r="${grande ? 3 : 1.8}" fill="#fff"/>
        ${grande ? `<text class="nome" data-r="${ri}" font-size="16" font-weight="700" fill="#fff">${esc(nome(x.email))}</text>` : ''}</g>`;
    });
    if (grande) s += PASSI.map((p, i) => `<text class="tp" x="${TX(i)}" y="${H - 4}" font-size="15" fill="rgba(255,255,255,${i <= maxf ? .8 : .4})" text-anchor="${i ? i === 5 ? 'end' : 'middle' : 'start'}">${p}</text>`).join('');
    return s + '</svg>';
  }
  function aggiorna(el, t) {
    const M = REG[el.dataset.f], vivi = M.fili.map(s => fibra(M, s, t, 0, M.fin));
    el.querySelectorAll('.fd').forEach(p => p.setAttribute('d', fibra(M, M.fili[p.dataset.i], t, M.fin - 2, 1000)));
    el.querySelectorAll('.fv').forEach(p => p.setAttribute('d', vivi[p.dataset.i]));
    el.querySelectorAll('.fg,.fp').forEach(p => p.setAttribute('d', vivi[0]));
    const R = M.rami.map(q => ({c: ramo(M, q, t, 0), q, l: [-1, 0, 1].map(o => ramo(M, q, t, o).d)}));
    el.querySelectorAll('.rg').forEach(p => p.setAttribute('d', R[p.dataset.r].c.d));
    el.querySelectorAll('.rs').forEach(p => p.setAttribute('d', R[p.dataset.r].l[+p.dataset.o + 1]));
    el.querySelectorAll('.nd').forEach(p => { const c = R[p.dataset.r].c; p.setAttribute('cx', n1(c.ex)); p.setAttribute('cy', n1(c.ey)); });
    el.querySelectorAll('.nome').forEach(p => { const c = R[p.dataset.r].c; p.setAttribute('x', n1(c.ex + 14)); p.setAttribute('y', n1(c.ey + 5)); });
    el.querySelectorAll('.rf').forEach(p => {
      const {c, q} = R[p.dataset.r], F = q.fb[p.dataset.j], a = F.a + Math.sin(t * .8 + F.p) * .3, b = a + .6 * Math.sin(t * 1.1 + F.p);
      p.setAttribute('d', `M${n1(c.ex)},${n1(c.ey)} Q${n1(c.ex + Math.cos(b) * F.l * .6)},${n1(c.ey + Math.sin(b) * F.l * .6)} ${n1(c.ex + Math.cos(a) * F.l)},${n1(c.ey + Math.sin(a) * F.l)}`);
    });
  }
  const visibili = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? visibili.add(e.target) : visibili.delete(e.target)));
  const prepara = root => root.querySelectorAll('svg[data-f]').forEach(el => { aggiorna(el, 0); if (MOTO) io.observe(el); });
  let ult = 0;
  function vibra(t) {
    requestAnimationFrame(vibra);
    if (t - ult < 30) return; ult = t;
    visibili.forEach(el => el.isConnected ? aggiorna(el, t / 1000) : visibili.delete(el));
  }
  if (MOTO) requestAnimationFrame(vibra);

  let SEDI = [];
  function sedi() {
    REG.length = 0;
    const per = Object.fromEntries(D.students.map(s => [s.id, s]));
    const urg = v => v.L.some(s => s.status === 'submitted') ? 0 : v.L.some(s => s.status === 'changes_requested') ? 1 : v.L.length ? 2 : 3;
    SEDI = D.sedi.map(v => ({...v, L: v.students.map(id => per[id]).filter(Boolean)})).sort((a, b) => urg(a) - urg(b) || b.L.length - a.L.length);
    $('legend').innerHTML = ORD.map(k => `<span><i style="background:${STATI[k][2]};color:${STATI[k][2]}"></i>${STATI[k][3]}</span>`).join('');
    if (!SEDI.length) { $('dest').innerHTML = '<p class="note">Nessuna sede per quest’anno: comparirà quando arriva il primo Learning Agreement o quando l’ufficio inserisce gli accordi.</p>'; return; }
    $('dest').innerHTML = `<div class="ngrid nhead"><span></span><svg viewBox="0 0 1000 24">${PASSI.map((p, i) => `<text x="${TX(i)}" y="17" font-size="15" fill="rgba(255,255,255,.55)" text-anchor="${i ? i === 5 ? 'end' : 'middle' : 'start'}">${p}</text>`).join('')}</svg><span></span><span></span></div>` +
      SEDI.map((v, i) => `<button class="nrow ngrid" data-i="${i}" aria-expanded="false"><span class="nm"><b>${esc(v.institution)}</b><small>${v.erasmus_code ? esc(v.erasmus_code) : v.L.length === 1 ? '1 studente' : v.L.length + ' studenti'}</small></span>${filamento(v, v.L, false)}<span class="posti">${v.places ? v.L.length + '/' + v.places : v.L.length}<small>${v.places ? 'posti' : 'studenti'}</small></span><span class="chev">›</span></button>
      <div class="zoom" id="z${i}"><div></div></div>`).join('');
    prepara($('dest'));
  }
  function zoom(v) {
    const n = v.L.length, P = v.places;
    const posti = P ? `<b>${n} ${n === 1 ? 'studente' : 'studenti'} su ${P} posti</b> · ${P - n > 0 ? (P - n) + (P - n > 1 ? ' posti liberi' : ' posto libero') : 'nessun posto libero'}` : `<b>${n} ${n === 1 ? 'studente' : 'studenti'}</b> · posti dell’accordo non inseriti`;
    const lista = v.L.slice().sort((a, b) => ORD.indexOf(b.status) - ORD.indexOf(a.status)).map(x => {
      const col = STATI[x.status][2];
      return `<li><i style="background:${col};color:${col}"></i><span><a href="${revisione(x.id)}"><b>${esc(nome(x.email))}</b></a> · ${PROSSIMO[x.status]} · ${esc(SEM[x.semester] || '')}</span></li>`;
    }).join('');
    return `<div class="zin"><p class="zsum">${posti}</p>${n ? filamento(v, v.L, true) + '<p class="solo-tel">Da sinistra a destra: dalla candidatura alla partenza</p><ul class="nx">' + lista + '</ul><button class="btn sec" data-f="' + esc(v.institution) + '">Mostra nella tabella</button>' : '<p class="note">Nessuno studente ha ancora inviato un Learning Agreement per questa sede.</p>'}</div>`;
  }
  $('dest').onclick = e => {
    const f = e.target.closest('button[data-f]'); if (f) { $('fd').value = f.dataset.f; $('fs').value = ''; tabella(); $('rows').closest('.card').scrollIntoView({behavior: 'smooth'}); return; }
    const r = e.target.closest('.nrow'); if (!r) return;
    const z = $('z' + r.dataset.i), on = !z.classList.contains('open');
    document.querySelectorAll('.zoom.open').forEach(q => q.classList.remove('open'));
    document.querySelectorAll('.nrow.open').forEach(q => { q.classList.remove('open'); q.setAttribute('aria-expanded', 'false'); });
    if (on) { z.firstElementChild.innerHTML = zoom(SEDI[r.dataset.i]); prepara(z); z.classList.add('open'); r.classList.add('open'); r.setAttribute('aria-expanded', 'true'); }
  };

  // --- Tabella ---------------------------------------------------------------------
  let sk = 'updated_at', dir = -1;
  function filtri() {
    const fs = $('fs').value, fd = $('fd').value;
    $('fs').innerHTML = '<option value="">Tutti gli stati</option>' + ORD.map(k => `<option value="${k}">${STATI[k][0]}</option>`).join('');
    $('fd').innerHTML = '<option value="">Tutte le destinazioni</option>' + [...new Set(D.students.map(s => s.institution))].sort().map(c => `<option>${esc(c)}</option>`).join('');
    $('fs').value = fs; $('fd').value = [...$('fd').options].some(o => o.value === fd) ? fd : '';
  }
  function lista() {
    const q = $('q').value.trim().toLowerCase(), fs = $('fs').value, fd = $('fd').value;
    return D.students.filter(x => (!q || (x.email + ' ' + nome(x.email) + ' ' + x.institution).toLowerCase().includes(q)) && (!fs || x.status === fs) && (!fd || x.institution === fd))
      .sort((a, b) => { const A = sk === 'status' ? ORD.indexOf(a.status) : sk === 'nome' ? nome(a.email) : a[sk], B = sk === 'status' ? ORD.indexOf(b.status) : sk === 'nome' ? nome(b.email) : b[sk]; return (A > B ? 1 : A < B ? -1 : 0) * dir; });
  }
  function tabella() {
    const L = lista();
    $('rows').innerHTML = L.map(x => `<tr data-id="${esc(x.id)}"><td><b>${esc(nome(x.email))}</b><span class="sub">${esc(x.email)}</span></td><td>${esc(x.institution)}${x.erasmus_code ? `<span class="sub">${esc(x.erasmus_code)}</span>` : ''}</td><td>${esc(SEM[x.semester] || '')}</td><td class="${x.host_ects < x.target ? 'ects-low' : ''}">${esc(x.host_ects)}/${esc(x.target)}</td><td>${x.affinity !== null ? `<span class="aff"><i style="--v:${+x.affinity}%"></i>${+x.affinity}%</span>` : '—'}</td><td><span class="pill ${STATI[x.status][1]}">${STATI[x.status][0]}</span></td><td>${giorno(x.updated_at)}</td></tr>`).join('')
      || `<tr><td colspan="7" class="empty">${D.students.length ? 'Nessuno studente con questi filtri.' : 'Nessun Learning Agreement ricevuto per quest’anno.'}</td></tr>`;
  }
  ['q', 'fs', 'fd'].forEach(id => $(id).addEventListener('input', tabella));
  document.querySelector('#dc-app thead').onclick = e => { const th = e.target.closest('th'); if (!th) return; const k = th.dataset.k; dir = sk === k ? -dir : 1; sk = k; tabella(); };
  $('rows').onclick = e => { const r = e.target.closest('tr[data-id]'); if (r) location.href = revisione(r.dataset.id); };
  $('csv').onclick = () => {
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const righe = [['Studente', 'Email', 'Università', 'Periodo', 'ECTS', 'Affinità', 'Stato', 'Aggiornato'],
      ...lista().map(x => [nome(x.email), x.email, x.institution, SEM[x.semester] || '', x.host_ects, x.affinity ?? '', STATI[x.status][0], new Date(x.updated_at * 1000).toISOString().slice(0, 10)])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + righe.map(r => r.map(q).join(';')).join('\n')], {type: 'text/csv'}));
    a.download = 'studenti_erasmus_' + String(D.academic_year || '').replace('/', '-') + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  // --- Pulviscolo luminoso sullo sfondo delle sedi -----------------------------------
  function pulviscolo(card) {
    const cv = document.createElement('canvas'); cv.className = 'polvere'; cv.setAttribute('aria-hidden', 'true'); card.prepend(cv);
    const g = cv.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2); let W = 0, Hh = 0, vivo = false, P = [];
    const misura = () => {
      W = card.clientWidth; Hh = card.clientHeight; cv.width = W * dpr; cv.height = Hh * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const N = Math.round(Math.min(90, W / 12));
      while (P.length < N) P.push({x: Math.random() * W, y: Math.random() * Hh, v: .15 + Math.random() * .45, r: .6 + Math.random() * 1.6, f: Math.random() * 6.28, c: Math.random() < .15 ? '255,210,90' : '160,195,255'});
    };
    new ResizeObserver(misura).observe(card); misura();
    new IntersectionObserver(([e]) => { const prima = vivo; vivo = e.isIntersecting; if (vivo && !prima) requestAnimationFrame(passo); }).observe(card);
    function passo() {
      if (!vivo) return;
      g.clearRect(0, 0, W, Hh);
      for (const p of P) {
        p.y -= p.v; p.x += Math.sin(p.f += .02) * .3;
        if (p.y < -5) { p.y = Hh + 5; p.x = Math.random() * W; }
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fillStyle = `rgba(${p.c},${.25 + .35 * (1 + Math.sin(p.f * 2)) / 2})`; g.shadowBlur = 8; g.shadowColor = `rgba(${p.c},.9)`; g.fill();
      }
      requestAnimationFrame(passo);
    }
  }
  if (MOTO) pulviscolo($('dest').closest('.card'));

  (async () => {
    try { const saved = localStorage.getItem(BASE); if (saved && BACKEND.test(saved)) $('dc-server').value = saved; } catch (_) { /* nessun archivio */ }
    if (api.credentials(TOKEN)) load();
  })();
})();
