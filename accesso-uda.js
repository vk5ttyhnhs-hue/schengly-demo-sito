/* SCHENGLY_TAILSCALE_HTTPS_V2 — HTTPS Tailnet con hostname esatto, HTTP solo loopback. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  let sessionToken = null;
  let delivery = null;
  const domainPattern = /^[a-z0-9.!#$%&'*+/?^_`{|}~-]+@studenti\.unich\.it$/;
  const fakePattern = /^(prova|test|demo|esempio)[.0-9a-z-]*@studenti\.unich\.it$/;
  function base() {
    const raw = $('server').value.trim().replace(/\/+$/, '');
    if (!/^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/schengly-dev\.example\.invalid)$/.test(raw)) {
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
      throw new Error('Cloud non raggiungibile. Controlla il Terminale e premi Verifica collegamento.');
    }
    const payload = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'Richiesta non riuscita ('+response.status+').');
    return payload;
  }
  function updateDelivery(r) {
    delivery = r.delivery === 'email' ? 'email' : 'terminal';
    const mailMode = delivery === 'email';
    $('modeHelp').textContent = mailMode
      ? 'MODALITÀ EMAIL REALE · Test locale, solo caselle autorizzate. Non inserire password, matricole o documenti.'
      : 'MODALITÀ DEMO · Email inventata, nessuna email viene inviata: scrivi un codice qualsiasi di 6 cifre.';
    $('emailLabel').textContent = mailMode ? 'Email universitaria autorizzata al test' : 'Email universitaria inventata';
    $('send').textContent = mailMode ? 'Invia codice all’email' : 'Genera codice di prova';
    $('verifyIntro').textContent = mailMode ? 'Controlla la casella universitaria (anche Spam). Il codice scade dopo 5 minuti: hai 5 tentativi.' : 'Scrivi un codice qualsiasi di 6 cifre. Scade dopo 5 minuti: hai 5 tentativi.';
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
      if (!delivery) await checkMode();
      const email = $('email').value.trim().toLowerCase();
      if (!domainPattern.test(email)) throw new Error('Inserisci un indirizzo @studenti.unich.it valido.');
      if (delivery === 'terminal' && !fakePattern.test(email)) throw new Error('In modalità demo usa prova, test, demo o esempio @studenti.unich.it.');
      const r = await request('POST', '/auth/start', {email, course:$('course').value});
      $('verifyPane').style.display = 'block';
      note(delivery === 'email' ? 'Codice richiesto, valido 5 minuti. Controlla la tua casella email universitaria (anche Spam).' : 'Codice di prova: scrivi un codice qualsiasi di 6 cifre.');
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
      $('verifyPane').style.display = 'none';
      $('successPane').style.display = 'block';
      $('verifiedEmail').textContent = r.profile.email;
      note('Email verificata e sessione confermata. Apertura dashboard dimostrativa...');
      location.replace('dashboard_studente.html#home');
    } catch(e) { note(e.message, true); }
    finally { $('verify').disabled = false; }
  };
  $('restart').onclick = () => {
    sessionToken = null;
    $('verifyPane').style.display = 'none';
    $('successPane').style.display = 'none';
    $('code').value = '';
    $('email').value = '';
    note('Pronto per una nuova prova.');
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
    if (savedBackend && /^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/schengly-dev\.example\.invalid)$/.test(savedBackend)) {
      $('server').value = savedBackend;
    }
    try {
      const profile = await request('GET','/me',undefined,token);
      saveDemoAccess(token,profile);
      location.replace('dashboard_studente.html#home');
    } catch (error) {
      // Connessione assente non equivale a logout. Solo una risposta 401 invalida il token.
      if (/Sessione (scaduta|non valida)/i.test(error.message)) {
        localStorage.removeItem(TOKEN_KEY);
        note('Sessione scaduta. Richiedi un nuovo codice.',true);
      } else {
        note('Cloud temporaneamente non raggiungibile. La sessione non è stata cancellata.',true);
      }
    }
  }

  checkMode().catch(() => {});
  resumeExistingSession();
})();
