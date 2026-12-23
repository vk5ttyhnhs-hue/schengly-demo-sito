/* Demo aggiornata: bando UdA 27/28 già pronto (dati pubblici), studentessa inventata, nessun server.
   Quello che si scrive resta nella pagina: non parte nessuna richiesta verso Schengly. */
(() => {
  'use strict';
  const EMAIL = 'giulia.ferri@studenti.unich.it', CODICE = '123456', ID = 'demo-giulia-ferri', K = 'demo_corso_accesso';
  try { localStorage.setItem('schengly_rollout_v1', '1'); } catch (_) { /* archivio non disponibile */ }
  const file = fetch('demo-bando.json?v=86').then(r => r.json());
  file.catch(() => {});
  const corso = () => { try { return sessionStorage.getItem(K) || localStorage.getItem('schengly_demo_corso') || 'Economia e management (triennale)'; } catch (_) { return ''; } };
  const io = () => ({id: ID, email: EMAIL, course: corso()});
  const prima = window.__studente;
  window.__studente = (u, metodo, corpo, risposta) => {
    const p = u.pathname, id = (/^\/me\/calls\/([\w-]+)/.exec(p) || [])[1];
    if (p === '/health') return risposta({status: 'ok', mode: 'local-demo', delivery: 'email', rollout: true});
    if (p === '/auth/start') {
      try { sessionStorage.setItem(K, corpo.course || ''); localStorage.setItem('schengly_demo_corso', corpo.course || ''); } catch (_) { /* nulla */ }
      setTimeout(() => { const c = document.getElementById('code'); if (c) c.value = CODICE; }, 60);
      return risposta({message: 'Demo', delivery: 'email'});
    }
    if (p === '/auth/verify') return corpo.code === CODICE ? risposta({token: 'demo-studente', profile: io()}) : risposta({detail: 'Nella demo il codice è ' + CODICE + '.'}, 400);
    if (p === '/me' && metodo === 'GET') return risposta(io());
    if (p === '/me/export') return prima(new URL('/me/calls', u), 'GET', {}, risposta).then(r => r.json()).then(calls => risposta({schema_version: 2, exported_at: new Date().toISOString(), profile: {...io(), created_at: Math.floor(Date.now() / 1000)}, exams: [], calls, syllabi: [], ola_drafts: []}));
    if (p === '/me/calls/ready') return file.then(f => risposta(f.index));
    if (id) return file.then(f => {
      const area = f.areas[id];
      if (!area) return prima(u, metodo, corpo, risposta);
      const call = {id, title: f.index.title, source_name: f.index.source, created_at: 0, ready: true, area: area.label, data: {...f.call, destinations: area.destinations, scoring: area.scoring || f.call.scoring}};
      return risposta(/\/eligibility$/.test(p) ? window.idoneitaUda(call.data, corpo, area.label === 'Medicina') : call);
    });
    return prima(u, metodo, corpo, risposta);
  };
  document.addEventListener('DOMContentLoaded', () => {
    const nota = document.createElement('p');
    nota.className = 'demo-nota';
    nota.style.cssText = 'margin:0 0 14px;padding:10px 14px;border-radius:14px;font:600 14px/1.45 "DM Sans",system-ui,sans-serif;background:#f5e6bd;color:#3b2f10';
    const email = document.getElementById('email'), bandi = document.getElementById('mainContent');
    if (email && document.getElementById('course')) {
      email.value = EMAIL; email.readOnly = true;
      nota.textContent = 'Demo: email e codice sono già scritti. Scegli solo il corso e premi i pulsanti. Nessuna email viene inviata.';
      document.querySelector('main')?.prepend(nota);
    } else if (bandi) {
      nota.textContent = 'Demo con una studentessa inventata. Per la domanda vera controlla sempre il bando ufficiale.';
      bandi.prepend(nota);
    }
  });
})();
