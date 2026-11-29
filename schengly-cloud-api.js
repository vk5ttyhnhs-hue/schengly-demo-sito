/* SCHENGLY_CLOUD_API_V1 — punto 12: accesso condiviso alle API del Cloud per i moduli AI.
 * Usa la stessa sessione del Libretto (token e indirizzo salvati dall'accesso UdA).
 * Nessun ID studente arriva dagli input: il server ricava l'account dalla sessione.
 */
(() => {
  'use strict';
  const BACKEND = /^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/schengly-dev\.example\.invalid)$/;

  function credentials(tokenKey = 'schengly_cloud_token_v1') {
    try {
      // Il token docente vive solo nella sessione dell'app (sessionStorage); quello studente in localStorage.
      const token = sessionStorage.getItem(tokenKey) || localStorage.getItem(tokenKey);
      const base = localStorage.getItem('schengly_cloud_backend_v1');
      if (!token || !base || !BACKEND.test(base)) return null;
      return {token, base};
    } catch (_) { return null; }
  }

  async function request(method, path, body, {tokenKey, timeout = 30000, base: forcedBase, token: forcedToken} = {}) {
    const saved = credentials(tokenKey);
    const base = forcedBase || saved?.base;
    const token = forcedToken === undefined ? saved?.token : forcedToken;
    if (!base || !BACKEND.test(base)) throw new Error('Accedi al Cloud Schengly per usare questa funzione.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    let response;
    try {
      response = await fetch(base + path, {
        method,
        headers: {...(body ? {'Content-Type': 'application/json'} : {}), ...(token ? {Authorization: 'Bearer ' + token} : {})},
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        cache: 'no-store'
      });
    } catch (error) {
      throw new Error(error.name === 'AbortError' ? 'Il Cloud non ha risposto in tempo. Riprova.' : 'Cloud non raggiungibile.');
    } finally { clearTimeout(timer); }
    let data = null;
    try { data = await response.json(); } catch (_) { /* risposta senza JSON */ }
    if (!response.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail
        : response.status === 401 ? 'Sessione scaduta: accedi di nuovo.'
        : response.status === 422 ? 'Dati non validi: controlla i campi.' : 'Operazione non riuscita (' + response.status + ').';
      const error = new Error(detail);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function readDocument(input, textarea) {
    const file = input?.files?.[0];
    const text = textarea?.value.trim();
    if (!file && !text) return Promise.reject(new Error('Scegli un PDF oppure incolla il testo.'));
    if (!file) return Promise.resolve({filename: 'testo incollato', text, public_confirmed: true});
    if (file.type && file.type !== 'application/pdf') return Promise.reject(new Error('Serve un file PDF.'));
    if (file.size > 10 * 1024 * 1024) return Promise.reject(new Error('Il PDF supera 10 MB.'));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({filename: file.name.slice(0, 160), pdf_base64: String(reader.result).split(',')[1] || '', public_confirmed: true});
      reader.onerror = () => reject(new Error('Impossibile leggere il file.'));
      reader.readAsDataURL(file);
    });
  }

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const date = value => { const d = value ? new Date(value + 'T12:00:00') : null; return d && !isNaN(d) ? d.toLocaleDateString('it-IT', {day: 'numeric', month: 'long', year: 'numeric'}) : 'non indicata'; };

  // Impronta della sessione: cambia quando cambia account o Cloud, senza esporre il token.
  function session(tokenKey) {
    const c = credentials(tokenKey);
    if (!c) return '';
    let h = 0;
    for (const ch of c.base + '\u0000' + c.token) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return String(h);
  }

  // Richiama fn quando il pannello indicato viene mostrato (per aggiornare dati e sessione).
  function onPanelShow(id, fn) {
    const original = window.showPanel;
    if (typeof original !== 'function') return;
    window.showPanel = function (panel, ...rest) {
      const result = original.call(this, panel, ...rest);
      if (panel === id) { try { fn(); } catch (_) { /* il pannello resta utilizzabile */ } }
      return result;
    };
    // La navigazione «Indietro» ripristina il pannello senza passare da showPanel.
    window.addEventListener('popstate', () => setTimeout(() => {
      if (document.getElementById('panel-' + id)?.classList.contains('active')) {
        try { fn(); } catch (_) { /* il pannello resta utilizzabile */ }
      }
    }, 0));
  }

  window.SchenglyCloudApi = {request, credentials, readDocument, esc, date, BACKEND, session, onPanelShow};
})();
