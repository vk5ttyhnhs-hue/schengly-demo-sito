/* SCHENGLY_GRADUATORIE_V1 — avviso graduatorie nel profilo, e una campanella in alto quando escono.
 * Il Cloud controlla la pagina ufficiale e manda l'email; qui si vede lo stato e si sceglie se riceverla.
 */
(() => {
  'use strict';
  const profile = document.querySelector('#panel-profilo .pf'), api = window.SchenglyCloudApi;
  if (!profile || !api || !document.documentElement.classList.contains('schengly-rollout')) return;
  const card = document.createElement('section');
  card.className = 'gr'; card.id = 'schengly-graduatorie'; card.hidden = true;
  card.setAttribute('aria-labelledby', 'gr-t');
  card.innerHTML = `<h3 id="gr-t">Graduatorie</h3><p id="gr-p"></p><ul id="gr-l" hidden></ul><p id="gr-do" hidden>Cerca il tuo nome nei documenti. Se hai vinto, accetta la sede nei tempi indicati dall’ateneo, altrimenti la perdi.</p>
    <div class="gr-row"><span id="gr-sl">Avvisami via email<small id="gr-ss"></small></span><button type="button" role="switch" id="gr-s" aria-labelledby="gr-sl" aria-checked="false"><i></i></button></div>
    <a id="gr-a" target="_blank" rel="noopener">Pagina ufficiale</a><p class="gr-when" id="gr-w"></p>`;
  profile.querySelector('#pf-say').before(card);
  const $ = id => card.querySelector('#' + id);
  // Campanella: c'è solo finché resta qualcosa di nuovo da leggere, e suona una volta per ogni uscita.
  const SEEN = 'schengly_graduatorie_viste_v1';
  const bell = document.createElement('button');
  bell.type = 'button'; bell.className = 'gr-bell'; bell.hidden = true;
  bell.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="gr-gold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe9a8"/><stop offset=".5" stop-color="#f0c75a"/><stop offset="1" stop-color="#c98f22"/></linearGradient></defs>
    <circle class="gr-clap" cx="32" cy="52" r="6" fill="#b57a17"/><g class="gr-body"><circle cx="32" cy="9" r="4" fill="none" stroke="#c98f22" stroke-width="3"/><path d="M32 12c-10 0-16 7.500-16 17v9c0 3-1.500 5-4 7.500-1.800 1.900-.6 4.500 2 4.500h36c2.600 0 3.800-2.600 2-4.500-2.500-2.500-4-4.500-4-7.500v-9c0-9.500-6-17-16-17z" fill="url(#gr-gold)"/><path d="M22.500 34v-6c0-5 2.600-8.800 6.500-10.300" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/></g></svg><b aria-hidden="true"></b>`;
  document.querySelector('.topbar .tb-right')?.append(bell);
  const say = document.createElement('p');
  say.className = 'gr-say'; say.setAttribute('role', 'status'); document.body.append(say);
  bell.onclick = () => { window.showPanel('profilo', document.querySelector('.sb-link[onclick*="\'profilo\'"]')); setTimeout(() => card.scrollIntoView({block: 'center'}), 60); };

  const mark = d => d.url + '|' + d.visto;
  const memory = () => { try { const m = JSON.parse(localStorage.getItem(SEEN)); if (m?.id === window.SchenglyAccount?.id) return m; } catch (_) { /* si riparte da zero */ } return {id: window.SchenglyAccount?.id, viste: [], suonate: []}; };
  const remember = m => { try { localStorage.setItem(SEEN, JSON.stringify(m)); } catch (_) { /* vale fino alla chiusura */ } };

  // Il suono della campana è un file dell'app: si scarica solo quando c'è una novità.
  let audio = null, waiting = false, sound = null;
  const fetchSound = () => sound ||= fetch('assets/campana.m4a').then(r => { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).catch(() => { sound = null; return null; });
  async function strike() {
    const data = await fetchSound();
    if (data) try {
      const source = audio.createBufferSource();
      source.buffer = await audio.decodeAudioData(data.slice(0));
      source.connect(audio.destination); source.start();
    } catch (_) { /* resta il dondolio */ }
    swing();
  }
  function swing() { bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring'); }
  // Il browser permette il suono solo dopo un tocco: se non c'è ancora stato, la campana suona al primo.
  async function ring() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || waiting) return;
    waiting = true; fetchSound();
    const tries = ['click', 'touchend', 'keydown'];
    const go = async () => {
      try { audio ||= new Audio(); await Promise.race([audio.resume(), new Promise(r => setTimeout(r, 300))]); } catch (_) { /* resta in attesa */ }
      if (!waiting || audio?.state !== 'running') return;
      waiting = false;
      for (const t of tries) removeEventListener(t, go, true);
      const m = memory(); m.suonate = fresh().map(mark); remember(m);
      strike();
    };
    for (const t of tries) addEventListener(t, go, true);
    if (navigator.userActivation?.hasBeenActive !== false) go();
  }
  const fresh = () => { const m = memory(); return (state?.documenti || []).filter(d => !m.viste.includes(mark(d))); };
  function notify(title) {
    const list = window.SchenglyAccount ? fresh() : [], was = bell.hidden;
    bell.hidden = !list.length;
    if (!list.length) { say.textContent = ''; return; }
    bell.querySelector('b').textContent = list.length;
    bell.setAttribute('aria-label', title + '. Vedi i documenti');
    if (was) swing();
    const m = memory();
    if (list.some(d => !m.suonate.includes(mark(d)))) { say.textContent = title; ring(); }
  }
  // Letto = l'elenco è comparso davvero sullo schermo.
  let shown = false;
  function read() {
    if (!shown || document.hidden || !state?.documenti.length || !fresh().length) return;
    const all = state.documenti.map(mark);
    setTimeout(() => { if (shown) { remember({...memory(), viste: all}); notify(''); } }, 1200);
  }
  new IntersectionObserver(es => { shown = es[es.length - 1].isIntersecting; read(); }, {threshold: .6}).observe(card.querySelector('#gr-l'));

  let state = null, asked = 0, owner = '';
  const day = s => new Date(s * 1000).toLocaleDateString('it-IT', {day: 'numeric', month: 'long'});
  const when = s => { const d = new Date(s * 1000), h = d.toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}); return (d.toDateString() === new Date().toDateString() ? 'oggi' : 'il ' + day(s)) + ' alle ' + h; };
  function draw() {
    card.hidden = !state;
    const docs = state?.documenti || [], out = docs.length > 0;
    if (!state) { notify(''); return; }
    // Senza un controllo recente non si può dire «non sono uscite».
    const recent = state.controllo && Date.now() / 1000 - state.controllo < 6 * 3600;
    const moves = docs[0]?.tipo === 'scorrimento' || docs[0]?.tipo === 'riassegnazione';
    const title = !out ? 'Graduatorie' : moves ? 'C’è un nuovo scorrimento' : 'Le graduatorie sono uscite';
    $('gr-t').textContent = title;
    $('gr-p').textContent = out ? '' : recent ? 'Non sono ancora uscite. L’ateneo non manda comunicazioni personali: controlliamo noi la pagina ufficiale e ti scriviamo appena escono.'
      : 'In questo momento non riusciamo a controllare. Guarda tu la pagina ufficiale.';
    $('gr-p').hidden = out; $('gr-l').hidden = $('gr-do').hidden = !out;
    $('gr-l').replaceChildren(...docs.map(d => {
      const li = document.createElement('li'), a = document.createElement('a'), t = document.createElement('small');
      a.href = d.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = d.titolo; t.textContent = 'Visto il ' + day(d.visto);
      li.append(a, t); return li;
    }));
    $('gr-s').setAttribute('aria-checked', String(state.attivo));
    $('gr-ss').textContent = state.attivo ? 'Per graduatorie e scorrimenti' : 'Spento: non ti scriviamo';
    $('gr-a').href = state.pagina;
    $('gr-w').textContent = state.controllo ? 'Ultimo controllo ' + when(state.controllo) : '';
    notify(title); read();
  }
  async function load() {
    const session = api.session(), turn = ++asked;
    if (session !== owner) { state = null; owner = session; draw(); }
    if (!session) return;
    // Senza rete resta l'ultimo stato letto.
    try { const s = await api.request('GET', '/me/graduatorie'); if (turn === asked && session === api.session()) state = s; } catch (_) { return; }
    draw();
  }
  $('gr-s').onclick = async () => {
    const button = $('gr-s'), session = api.session();
    if (!state || button.disabled) return;
    button.disabled = true; ++asked;
    try { const s = await api.request('PUT', '/me/graduatorie', {attivo: !state.attivo}); if (session === api.session()) state = s; draw(); }
    catch (e) { $('gr-ss').textContent = 'Non salvato. ' + e.message; }
    button.disabled = false; button.focus({preventScroll: true});
  };
  window.addEventListener('schengly:account', load);
  api.onPanelShow('profilo', load);
  // Con l'app aperta la novità arriva da sola.
  setInterval(() => { if (!document.hidden) load(); }, 120000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  load();
})();
