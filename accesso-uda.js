/* SCHENGLY_TAILSCALE_HTTPS_V2 — HTTPS Tailnet con hostname esatto, HTTP solo loopback. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  let sessionToken = null;
  let delivery = null;
  const domainPattern = /^[a-z0-9.!#$%&'*+/?^_`{|}~-]+@studenti\.unich\.it$/;
  // SCHENGLY_SITO_PUBBLICO: aperta da schengly.it, il Cloud è allo stesso indirizzo.
  if (/^https:\/\/(?:www\.)?schengly\.it$/.test(location.origin) && $('server')) $('server').value = location.origin;
  const fakePattern = /^(prova|test|demo|esempio)[.0-9a-z-]*@studenti\.unich\.it$/;
  // SCHENGLY_CORSI: i corsi del bando; chi non trova il suo entra lo stesso.
  if (window.SCHENGLY_CORSI) {
    const option = (text, value, area) => { const o = new Option(text, value); if (area) o.dataset.area = area; return o; };
    $('course').replaceChildren(option('Scegli il tuo corso', ''),
      ...[...window.SCHENGLY_CORSI].sort((a, b) => a[0].localeCompare(b[0], 'it')).map(([name, area]) => option(name, name, area)),
      option('Il mio corso non è in elenco', 'Altro corso'));
  }
  // Il corso scelto qui è già pronto nel profilo; resta legato all'account.
  function rememberCourse(profile) {
    const chosen = $('course').selectedOptions[0];
    if (!chosen?.dataset.area || chosen.value !== profile.course) return;
    try { localStorage.setItem('schengly_corso_v1', JSON.stringify({id: profile.id, area: chosen.dataset.area, course: chosen.value})); } catch (_) { /* lo sceglierà dal profilo */ }
  }
  function base() {
    const raw = $('server').value.trim().replace(/\/+$/, '');
    if (!/^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/(?:www\.)?schengly\.it)$/.test(raw)) {
      throw new Error('Per questi test usa l’indirizzo locale sulla porta 8787.');
    }
    return raw;
  }
  function note(message, error=false) {
    $('status').textContent = message;
    $('status').className = error ? 'error' : 'info';
    $('status').hidden = false;
  }
  async function request(method, path, body, token=null) {
    let response;
    try {
      response = await fetch(base()+path, {
        method,
        headers: {...{'Content-Type':'application/json'}, ...(token ? {Authorization:'Bearer '+token} : {})},
        body: body ? JSON.stringify(body) : undefined
      });
    } catch(e) {
      throw new Error('Schengly non risponde. Controlla la connessione e riprova tra poco.');
    }
    const payload = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'Richiesta non riuscita ('+response.status+').');
    return payload;
  }
  function updateDelivery(r) {
    delivery = r.delivery === 'email' ? 'email' : 'terminal';
    const mailMode = delivery === 'email';
    $('modeHelp').textContent = mailMode
      ? 'Accedi con la tua email universitaria. Non inserire password, matricole o documenti.'
      : 'MODALITÀ DEMO · Email inventata, codice visibile nel Terminale. Nessuna email viene inviata.';
    $('emailLabel').textContent = mailMode ? 'Email universitaria' : 'Email universitaria inventata';
    $('send').textContent = mailMode ? 'Invia il codice' : 'Genera codice di prova';
    $('verifyIntro').textContent = mailMode ? 'Controlla la tua email universitaria (anche Spam). Il codice scade dopo 5 minuti: hai 5 tentativi.' : 'Leggi il codice nel Terminale del Mac. Scade dopo 5 minuti: hai 5 tentativi.';
    if (mailMode && fakePattern.test($('email').value.trim().toLowerCase())) $('email').value = '';
  }
  async function checkMode() {
    const r = await request('GET', '/health');
    if (r.status !== 'ok') throw new Error('Risposta inattesa del Cloud');
    updateDelivery(r);
    return r;
  }
  $('check').onclick = async () => {
    try {
      const r = await checkMode();
      note('Cloud collegato ✓ · Modalità ' + (r.delivery === 'email' ? 'invio email reale' : 'demo locale'));
    } catch(e) { note(e.message, true); }
  };
  $('send').onclick = async () => {
    $('send').disabled = true;
    try {
      if (!$('course').value) throw new Error('Scegli il tuo corso di laurea.');
      if (!delivery) await checkMode();
      const email = $('email').value.trim().toLowerCase();
      if (!domainPattern.test(email)) throw new Error('Inserisci un indirizzo @studenti.unich.it valido.');
      if (delivery === 'terminal' && !fakePattern.test(email)) throw new Error('In modalità demo usa prova, test, demo o esempio @studenti.unich.it.');
      const r = await request('POST', '/auth/start', {email, course:$('course').value});
      $('verifyPane').style.display = 'block';
      note(delivery === 'email' ? 'Demo: nessuna email inviata, il codice è già scritto. Premi «Verifica account».' : 'Codice di prova creato: controlla il Terminale.');
    } catch(e) { note(e.message, true); }
    finally { $('send').disabled = false; }
  };
  $('verify').onclick = async () => {
    const code = $('code').value.trim();
    if (!/^\d{6}$/.test(code)) return note('Inserisci un codice a 6 cifre.', true);
    $('verify').disabled = true;
    try {
      const r = await request('POST', '/auth/verify', {email:$('email').value.trim().toLowerCase(), code});
      // Conferma il token con /me prima di aprire la dashboard demo.
      const profile = await request('GET', '/me', undefined, r.token);
      sessionToken = r.token;
      saveDemoAccess(r.token, profile);
      rememberCourse(profile);
      $('verifyPane').style.display = 'none';
      $('successPane').style.display = 'block';
      $('verifiedEmail').textContent = r.profile.email;
      note('Accesso riuscito. Apertura di Schengly…');
      (window.schenglySfuma || (u => location.replace(u)))('dashboard_studente.html' + (document.documentElement.classList.contains('schengly-rollout') ? '#bandi' : '#home'), true);
    } catch(e) { note(e.message, true); }
    finally { $('verify').disabled = false; }
  };
  $('restart').onclick = () => {
    sessionToken = null;
    $('verifyPane').style.display = 'none';
    $('successPane').style.display = 'none';
    $('code').value = '';
    $('email').value = '';
    note('Inserisci un’altra email.');
  };

  // SCHENGLY_CLOUD_SESSION_BRIDGE_V1 - test locale, NON autenticazione di produzione.
  const TOKEN_KEY = 'schengly_cloud_token_v1';
  const BACKEND_KEY = 'schengly_cloud_backend_v1';
  function clearOldLogoutFlag() {
    try { localStorage.removeItem('schengly_signed_out'); } catch (_) {}
    try { sessionStorage.removeItem('schengly_signed_out'); } catch (_) {}
  }
  function saveDemoAccess(token, profile) {
    // Solo prototipo locale. Un'app distribuita deve usare Keychain / sessioni sicure.
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(BACKEND_KEY, base());
    clearOldLogoutFlag();
    localStorage.setItem('schengly_role','studente');
    sessionStorage.setItem('schengly_role','studente');
    localStorage.setItem('schengly_demo_access','studente');
    sessionStorage.setItem('schengly_demo_access','studente');
    localStorage.setItem('schengly_demo_profile', JSON.stringify({
      name: 'Studente', surname: '', email: profile.email
    }));
  }
  async function resumeExistingSession() {
    let token;
    try { token = localStorage.getItem(TOKEN_KEY); } catch (_) { return; }
    if (!token || localStorage.getItem('schengly_signed_out') === '1') return;
    const savedBackend = localStorage.getItem(BACKEND_KEY);
    if (savedBackend && /^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/(?:www\.)?schengly\.it)$/.test(savedBackend)) {
      $('server').value = savedBackend;
    }
    try {
      const profile = await request('GET','/me',undefined,token);
      saveDemoAccess(token,profile);
      (window.schenglySfuma || (u => location.replace(u)))('dashboard_studente.html' + (document.documentElement.classList.contains('schengly-rollout') ? '#bandi' : '#home'), true);
    } catch (error) {
      // Connessione assente non equivale a logout. Solo una risposta 401 invalida il token.
      if (/Sessione (scaduta|non valida)/i.test(error.message)) {
        localStorage.removeItem(TOKEN_KEY);
        note('Sessione scaduta. Richiedi un nuovo codice.',true);
      } else {
        note('Schengly non risponde. Il tuo accesso è ancora valido: riprova tra poco.',true);
      }
    }
  }

  if (new URLSearchParams(location.search).get('erased') === '1') note('Dati eliminati da questo dispositivo. Il tuo account esiste ancora.');
  checkMode().catch(() => {});
  resumeExistingSession();
})();
