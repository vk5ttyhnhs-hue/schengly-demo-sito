/* SCHENGLY_MATCHING_V1 — anteprima: dove entreresti tra gli studenti Schengly della tua area. Per ora solo Economia.
   Gli altri studenti qui sono inventati; nell'app vera li conterà il Cloud, senza mostrare nomi o punteggi. */
(() => {
  'use strict';
  const AREA = 'uda-2728-economia', MIN = 10, MAX = 6, SAVE = 'schengly_matching_demo';
  const api = window.SchenglyCloudApi, panel = document.getElementById('panel-matching'), link = document.getElementById('mt-link');
  if (!api || !panel || !link) return;
  const esc = api.esc, comma = n => Number(n).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
  const corso = () => read('schengly_corso_v1');
  const on = () => corso()?.area === AREA;
  try { PANEL_TITLES.matching = 'Matching'; } catch (_) { /* titolo della pagina */ }

  // ---- Calcolo: ognuno prova le sedi nel suo ordine; ogni sede tiene chi ha più punti (+10 INGENIUM).
  let sedi = [], altri = [], nuovi = [], io = null, pochi = false, me = null;
  const punti = (s, i) => s.zero ? 0 : s.p + (sedi[i].ingenium ? 10 : 0);
  function assegna(gente) {
    const tiene = new Map(), passo = new Map(gente.map(g => [g, 0])), coda = [...gente];
    while (coda.length) {
      const g = coda.pop(), i = g.w[passo.get(g)];
      if (i === undefined) continue;
      passo.set(g, passo.get(g) + 1);
      const q = [...(tiene.get(i) || []), g].sort((a, b) => punti(b, i) - punti(a, i) || (a === me) - (b === me));
      if (q.length > sedi[i].places) coda.push(q.pop());
      tiene.set(i, q);
    }
    return tiene;
  }
  const presenti = () => pochi ? altri.slice(0, 3) : altri;
  // Posti che restano a me in una sede: quelli non presi da chi ha più punti.
  function liberi(i) {
    const prova = {p: io.p, zero: io.zero, w: [i]}; const prima = me; me = prova;
    const q = assegna([...presenti(), prova]).get(i) || []; me = prima;
    return q.includes(prova) ? sedi[i].places - q.indexOf(prova) : 0;
  }
  function dove() { me = {p: io.p, zero: io.zero, w: io.w}; for (const [i, q] of assegna([...presenti(), me])) if (q.includes(me)) return i; return -1; }
  window.SchenglyMatchingProva = {assegna, stato: () => ({sedi, altri, io}), imposta: (a, b) => { altri = a; io = b; }, dove, liberi};

  // ---- Studenti inventati, sempre gli stessi.
  function inventa() {
    let x = 20270107; const caso = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const n = c => sedi.findIndex(s => s.erasmus_code === c && s.study_levels.includes('triennale'));
    const note = ['E MADRID03', 'E SEVILLA01', 'E BARCELO24', 'E GRANADA01', 'E MALAGA01', 'E VALENCI01', 'F ROUEN01', 'E BILBAO01', 'P COIMBRA02'].map(n);
    const crea = p => { const w = []; while (w.length < 4) { const i = caso() < .8 ? note[Math.floor(caso() ** 1.7 * note.length)] : Math.floor(caso() * sedi.length); if (!w.includes(i)) w.push(i); } return {p, w}; };
    altri = Array.from({length: 27}, () => crea(Math.round((47 + caso() * 21) * 100) / 100 + .003));
    const [ma, se, ba, gr] = note;
    nuovi = [{p: 64.313, w: [se, ma]}, {p: 61.413, w: [se, gr]}, {p: 62.713, w: [ba, se]}, {p: 66.113, w: [ma, se]}, {p: 63.213, w: [gr, ba]}, {p: 51.113, w: [se, ba]}];
  }
  const save = () => { try { io ? sessionStorage.setItem(SAVE, JSON.stringify(io)) : sessionStorage.removeItem(SAVE); } catch (_) { /* resta in pagina */ } };

  // ---- Schermate
  const box = document.createElement('div'); box.className = 'mt'; panel.replaceChildren(box);
  const pick = document.createElement('dialog'); pick.className = 'mt-pick'; pick.setAttribute('aria-labelledby', 'mt-pt');
  pick.innerHTML = '<h3 id="mt-pt">Aggiungi una sede</h3><input type="search" id="mt-q" autocomplete="off" placeholder="Per esempio: Sevilla o Spagna" aria-label="Cerca una sede"><ul id="mt-hits"></ul><button type="button" class="mt-close">Chiudi</button>';
  document.body.append(pick); pick.querySelector('.mt-close').onclick = () => pick.close();
  const $ = id => document.getElementById(id);
  const nome = s => esc(s.university), riga = s => `${esc(s.country)}, ${s.places} ${s.places === 1 ? 'posto' : 'posti'}${s.months ? `, ${s.months} mesi` : ''}${s.field ? `<br>Settore: ${esc(s.field)}` : ''}${s.ingenium ? '<br>INGENIUM: 10 punti in più' : ''}`;
  const dico = n => n === 0 ? ['mt-full', 'Piena, per ora'] : n === 1 ? ['mt-warn', 'Ultimo posto'] : ['mt-ok', `${n} posti liberi`];
  const DEMO = '<div class="mt-demo"><span>Studenti inventati. Prova:</span><button type="button" data-d="in">Arriva uno studente</button><button type="button" data-d="out">Uno si ritira</button><button type="button" data-d="pochi"></button></div>';

  // Il punteggio si calcola una volta sola, in «Puoi partecipare?» della pagina Bandi.
  let calcolo = null;
  function vaiAlCalcolo() {
    window.showPanel('bandi', document.querySelector('.sb-link[onclick*="\'bandi\'"]'));
    const c = corso(), mostra = () => { const f = document.getElementById('ai-profile-form'); if (!f || !f.offsetParent) return false; f.scrollIntoView({block: 'start'}); f.elements.gpa_30?.focus({preventScroll: true}); return true; };
    setTimeout(async () => { if (!mostra() && c) { await window.SchenglyBandi?.open(c.area, c.course, true, true); setTimeout(mostra, 150); } }, 150);
  }
  function form() {
    const testa = '<h2>Matching</h2><p class="mt-sub">Metti in ordine le tue sedi e scopri dove entreresti tra gli studenti di Economia che usano Schengly.</p>';
    if (!calcolo) {
      box.innerHTML = `${testa}<section class="mt-now"><p>Prima di iniziare</p><strong>Calcola il tuo punteggio</strong><p>Lo fai una volta sola, nella pagina Bandi. Poi torni qui e scegli le sedi.</p><button type="button" class="mt-main" id="mt-calc">Calcola il punteggio</button></section>`;
      $('mt-calc').onclick = vaiAlCalcolo; return;
    }
    const s = calcolo.seat != null ? sedi[calcolo.seat] : null;
    box.innerHTML = `${testa}<section class="mt-now"><p>Il tuo punteggio</p><strong>${comma(calcolo.p)}</strong><p>${s ? `Partiamo da ${nome(s)}, la sede che hai scelto. ${s.ingenium && !calcolo.zero ? `Lì il tuo punteggio è ${comma(calcolo.p + 10)}, perché le sedi INGENIUM danno 10 punti in più. ` : ''}Poi puoi aggiungerne altre ${MAX - 1}.` : `Ora scegli fino a ${MAX} sedi, in ordine.`}</p></section>
      <form class="mt-form"><label class="mt-check"><input type="checkbox" required><span>I dati sono quelli di ESSE3. Accetto che punteggio e sedi restino salvati e contino nel matching. Gli altri non vedono il mio nome né i miei punti.</span></label>
      <button class="mt-main" type="submit">Partecipa al matching</button></form>`;
    box.querySelector('form').onsubmit = ev => {
      ev.preventDefault();
      io = {id: corso()?.id, course: corso()?.course, level: calcolo.level, p: calcolo.p, zero: calcolo.zero, w: s ? [calcolo.seat] : []};
      save(); draw(); document.getElementById('mainContent').scrollTop = 0;
    };
  }
  // Il ponte: arriva il risultato dai Bandi, sotto il punteggio compare il pulsante per il matching.
  window.addEventListener('schengly:punteggio', e => {
    const {area, course, level, seat, result: r} = e.detail, posto = document.querySelector('#ai-result .bv-score');
    if (area !== AREA || !posto || !sedi.length) return;
    calcolo = null;
    if (!r.score.estimable || r.blocked === 'student') return;
    if (r.rows.some(x => x.status === 'unknown' && ['study_level', 'refund', 'months', 'residence', 'withdrew'].includes(x.id))) {
      const p = document.createElement('p'); p.className = 'bv-small mt-ponte'; p.style.marginTop = '14px'; p.textContent = 'Rispondi a tutte le domande per usare questo punteggio nel matching.'; posto.append(p); return;
    }
    // I 10 punti INGENIUM valgono solo per quella sede: il matching li aggiunge da solo.
    const buona = seat != null && r.blocked !== 'destination' && !sedi[seat].internship && sedi[seat].study_levels.includes(level);
    calcolo = {course, p: Math.round((r.score.total - (r.score.ingenium && !r.score.zero ? 10 : 0)) * 100) / 100, zero: r.score.zero, level, seat: buona ? seat : null};
    if (io) { io.p = calcolo.p; io.zero = calcolo.zero; io.level = level; io.w = io.w.filter(i => sedi[i].study_levels.includes(level)); save(); }
    const d = document.createElement('div'); d.className = 'mt-ponte'; d.style.marginTop = '18px';
    d.innerHTML = `<p><b>${io ? 'Punteggio aggiornato anche nel matching.' : 'E con questo punteggio, dove entreresti?'}</b></p><button type="button" class="bv-main" style="margin-top:10px;width:100%">${io ? 'Torna al matching' : 'Scoprilo con il matching'}</button>`;
    d.querySelector('button').onclick = () => { window.showPanel('matching', link); document.getElementById('mainContent').scrollTop = 0; }; posto.append(d);
  });
  const ico = {u: '<path d="m6 14 6-6 6 6"/>', d: '<path d="m6 10 6 6 6-6"/>', x: '<path d="m7 7 10 10M17 7 7 17"/>'};
  function draw(news = '') {
    if (!sedi.length) return;
    if (!io) return form();
    const g = dove(), n = presenti().length + 1, scelte = io.w;
    let k, t, w;
    if (n < MIN) { k = 'Siamo ancora in pochi'; t = `${n} di ${MIN}`; w = `Il matching parte con almeno ${MIN} studenti di Economia: ne mancano ${MIN - n}. Intanto prepara le tue sedi.`; }
    else if (!scelte.length) { k = 'Ci sei quasi'; t = 'Scegli le tue sedi'; w = 'Aggiungi la prima: ti diciamo subito se c’è posto.'; }
    else if (g < 0) { k = 'Tra gli studenti Schengly, oggi'; t = 'Nessun posto'; w = 'Le sedi che hai scelto sono piene. Aggiungine una con posti liberi.'; }
    else { const f = liberi(g); k = 'Tra gli studenti Schengly, oggi andresti a'; t = nome(sedi[g]); w = `È la tua ${scelte.indexOf(g) + 1}ª scelta. ` + (f === 1 ? 'È l’ultimo posto: tieni pronte altre sedi.' : `Quando tocca a te restano ${f} posti su ${sedi[g].places}.`); }
    const ok = n >= MIN;
    box.innerHTML = `<h2>Matching</h2><p class="mt-sub">${esc(io.course)}</p>
      <section class="mt-now"><p>${k}</p><strong>${t}</strong><p>${w}</p><div class="pts"><span>Il tuo punteggio: <b>${comma(io.p)}</b></span><button type="button" class="mt-link" id="mt-edit">Modifica</button></div></section>
      <p class="mt-news" role="status">${news}</p>${DEMO}
      ${ok ? '' : '<button type="button" class="mt-main" id="mt-inv">Invita i tuoi compagni</button>'}
      <h3>Le tue sedi, in ordine</h3><p class="mt-small">${scelte.length ? 'Metti in alto quella che vuoi di più.' : 'Non ne hai ancora scelta nessuna.'} Puoi sceglierne ${MAX}.</p>
      <ol class="mt-list" ${scelte.length ? '' : 'hidden'}>${scelte.map((i, j) => { const s = sedi[i], c = presenti().filter(o => o.w.includes(i)).length, st = dico(liberi(i)), b = (a, l, off) => `<button type="button" data-a="${a}" data-j="${j}" aria-label="${l} ${nome(s)}" ${off ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ico[a]}</svg></button>`;
        return `<li class="${i === g && ok ? 'mt-here' : ''}"><span class="mt-n">${j + 1}</span><div class="mt-t"><b>${nome(s)}</b><small>${riga(s)}</small></div><div class="mt-mv">${b('u', 'Sposta su', !j)}${b('d', 'Sposta giù', j === scelte.length - 1)}${b('x', 'Togli', false)}</div>${ok ? `<div class="mt-st ${st[0]}">${st[1]}<span>, ${c === 0 ? 'scelta solo da te' : c === 1 ? 'scelta da un altro' : `scelta da altri ${c}`}</span></div>` : ''}</li>`; }).join('')}</ol>
      ${scelte.length < MAX ? `<button type="button" class="mt-main" id="mt-add">${scelte.length ? 'Aggiungi una sede' : 'Scegli la prima sede'}</button>` : ''}
      <div class="mt-note mt-small"><p><b>Calcolato su ${n} studenti di Economia che usano Schengly</b>, te compreso. Chi fa domanda senza Schengly qui non si vede: una sede libera potrebbe essere già piena.</p>
      <p>È una stima, non la graduatoria ufficiale. La domanda si fa sempre sul sito UdA, entro il 15 febbraio 2027.</p>
      <button type="button" class="mt-link" id="mt-esci" style="padding:0">Esci dal matching</button></div>`;
    const D = a => box.querySelector(`[data-d="${a}"]`);
    D('pochi').textContent = pochi ? 'Torna a tanti iscritti' : 'Primo giorno, pochi iscritti';
    D('in').disabled = pochi || !nuovi.length; D('out').disabled = pochi || altri.length < MIN;
    const cambia = (fai, testo) => { const a = dove(); fai(); const b = dove(); draw(testo + (!io.w.length ? '' : a === b ? ' Per te non cambia niente.' : b < 0 ? ' Ora le tue sedi sono tutte piene.' : ` Ora andresti a ${nome(sedi[b])}${a < 0 ? '' : `, non più a ${nome(sedi[a])}`}.`)); };
    D('in').onclick = () => cambia(() => altri.push(nuovi.shift()), `Un nuovo studente ha ${nuovi[0].p > io.p ? 'più' : 'meno'} punti di te.`);
    D('out').onclick = () => { // si ritira uno che occupa una sede scelta da me, se c'è
      const t = assegna([...altri]); let chi = null;
      for (const i of io.w) { const q = (t.get(i) || []).filter(o => punti(o, i) > punti(io, i)); if (q.length) { chi = q[q.length - 1]; break; } }
      chi = chi || altri[altri.length - 1]; cambia(() => altri.splice(altri.indexOf(chi), 1), 'Uno studente si è ritirato.'); };
    D('pochi').onclick = () => { pochi = !pochi; draw(); };
    $('mt-edit').onclick = vaiAlCalcolo;
    $('mt-esci').onclick = () => { io = null; save(); form(); };
    if ($('mt-inv')) $('mt-inv').onclick = async () => {
      const testo = `Su Schengly stiamo confrontando le sedi Erasmus di Economia. Ne mancano ${MIN - n} per far partire il matching: https://schengly.it`;
      try { await navigator.clipboard.writeText(testo); draw('Messaggio copiato: incollalo nel gruppo WhatsApp del corso.'); } catch (_) { draw(esc(testo)); } };
    if ($('mt-add')) $('mt-add').onclick = apri;
    for (const b of box.querySelectorAll('[data-a]')) b.onclick = () => { const j = +b.dataset.j, a = b.dataset.a, m = io.w.splice(j, 1)[0]; if (a !== 'x') io.w.splice(a === 'u' ? j - 1 : j + 1, 0, m); save(); draw(); if (a !== 'x') { const nuovo = box.querySelector(`[data-a="${a}"][data-j="${a === 'u' ? j - 1 : j + 1}"]`); (nuovo?.disabled ? box.querySelector(`[data-a="${a === 'u' ? 'd' : 'u'}"][data-j="${a === 'u' ? j - 1 : j + 1}"]`) : nuovo)?.focus(); } };
  }
  const plain = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function lista() {
    const w = plain($('mt-q').value).split(/\s+/).filter(Boolean), ok = presenti().length + 1 >= MIN;
    const r = sedi.map((s, i) => ({s, i})).filter(({s, i}) => !io.w.includes(i) && s.study_levels.includes(io.level) && !s.internship && w.every(t => plain(s.university + ' ' + s.country + ' ' + s.erasmus_code).includes(t))).sort((a, b) => a.s.country.localeCompare(b.s.country, 'it') || a.s.university.localeCompare(b.s.university, 'it'));
    $('mt-hits').innerHTML = r.length ? r.map(({s, i}) => { const st = dico(liberi(i)); return `<li><button type="button" data-i="${i}"><b>${nome(s)}</b><small>${riga(s)}</small>${ok ? `<small class="mt ${st[0]}" style="all:unset;font-weight:600;font-size:.92rem"> · ${st[1]}</small>` : ''}</button></li>`; }).join('') : '<li>Nessuna sede trovata. Prova con il Paese.</li>';
    for (const b of $('mt-hits').querySelectorAll('button')) b.onclick = () => { io.w.push(+b.dataset.i); save(); pick.close(); draw(); };
  }
  function apri() { $('mt-q').value = ''; lista(); pick.showModal(); }
  $('mt-q').oninput = lista;

  // ---- Compare solo a chi studia Economia: voce del menu, pulsante in basso, invito dopo il punteggio.
  function tasto() {
    const bar = document.querySelector('.smv2-bottom'); if (!bar || $('mt-tab')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'mt-tab'; b.dataset.target = 'matching'; b.setAttribute('aria-label', 'Matching');
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h0" stroke-width="2.6"/></svg><span>Matching</span>';
    b.onclick = () => window.showPanel('matching', link); bar.querySelector('[data-target="bandi"]').after(b);
  }
  function mostra() {
    tasto(); const si = on(); link.style.display = si ? '' : 'none'; if ($('mt-tab')) $('mt-tab').style.display = si ? '' : 'none';
    if (io && (io.id !== corso()?.id || io.course !== corso()?.course)) { io = null; save(); }
    if (calcolo && calcolo.course !== corso()?.course) calcolo = null;
    if (!si && panel.classList.contains('active')) window.showPanel('bandi', document.querySelector('.sb-link[onclick*="\'bandi\'"]'));
  }
  const giro = () => { mostra(); if (panel.classList.contains('active')) draw(); };
  api.onPanelShow('matching', giro);
  window.addEventListener('schengly:corso', () => setTimeout(giro)); window.addEventListener('schengly:account', () => setTimeout(giro)); window.addEventListener('load', giro);
  document.addEventListener('click', e => { if (e.target.closest?.('.pf-pick li button')) setTimeout(giro, 50); });
  mostra();
  api.request('GET', '/me/calls/' + AREA).then(c => {
    sedi = c.data.destinations; inventa();
    try { const s = JSON.parse(sessionStorage.getItem(SAVE)); if (s && s.id === corso()?.id && s.course === corso()?.course) io = s; } catch (_) { /* si riparte dal modulo */ }
    draw();
  }).catch(e => { box.innerHTML = `<h2>Matching</h2><p class="mt-sub">${esc(e.message)}</p>`; });
})();
