/* Calcolo del bando UdA per la demo: stesso risultato di schengly_eligibility.evaluate_uda. */
(root => {
  'use strict';
  const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const NOMI = {en: 'inglese', es: 'spagnolo', fr: 'francese', de: 'tedesco', pt: 'portoghese'};
  const LINGUE = {inglese: 'en', english: 'en', spagnolo: 'es', spanish: 'es', espanol: 'es', francese: 'fr', french: 'fr', tedesco: 'de', german: 'de',
    portoghese: 'pt', portuguese: 'pt', italiano: 'it', italian: 'it', olandese: 'nl', polacco: 'pl', svedese: 'sv'};
  const cod = v => { if (!v) return null; const k = v.trim().toLowerCase().replace('ñ', 'n'); return LINGUE[k] || (k.length >= 2 ? k.slice(0, 2) : null); };
  const g = n => String(parseFloat(n.toPrecision(6)));
  const r2 = x => { // come round() di Python: i mezzi esatti vanno al pari
    if (Number.isInteger(x * 8) && !Number.isInteger(x * 4)) { const b = Math.floor(x * 100); return (b % 2 ? b + 1 : b) / 100; }
    return Number(x.toFixed(2));
  };
  const chiave = s => (s || '').normalize('NFD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(Boolean).join(' ');

  function punteggio(p, d, medicina) {
    if (p.withdrew) return {estimable: true, total: 0, zero: true, parts: [], missing: [], ingenium: false};
    const master = p.study_level === 'magistrale', cfu = p.credits, missing = [];
    if (p.study_level == null) missing.push('il tuo livello di studi');
    if (cfu == null) missing.push('i CFU');
    if (p.gpa_30 == null && !(master && cfu === 0)) missing.push('la media');
    if (master && p.degree_grade == null) missing.push('il voto di laurea');
    if (p.first_year == null) missing.push(medicina ? 'l’anno di iscrizione a Medicina' : 'l’anno di iscrizione');
    const ingenium = !!(d && d.ingenium);
    if (missing.length) return {estimable: false, total: null, zero: false, parts: [], missing, ingenium};
    let media = p.gpa_30 || 0;
    if (master) {
      const voto = p.degree_honours && p.degree_grade === 110 ? 113 : p.degree_grade;
      media = (media * cfu + voto * 3 / 11 * 180) / (cfu + 180);
    }
    const anni = 2027 - p.first_year, extra = ingenium ? 10 : 0, total = r2(media + cfu / anni + extra);
    const parts = [{label: master ? 'Media con il voto di laurea' : 'Media', points: r2(media)},
      {label: `${g(cfu)} CFU diviso ${anni} ${anni === 1 ? 'anno' : 'anni'}`.replace('.', ','), points: 0}];
    parts[1].points = r2(total - parts[0].points - extra);
    if (ingenium) parts.push({label: 'Sede INGENIUM', points: 10});
    return {estimable: true, total, zero: false, parts, missing: [], ingenium};
  }

  function borsa(call, d) {
    if (!d) return null;
    const m = (call.grants || []).filter(x => (x.countries || []).some(c => chiave(c) === chiave(d.country)));
    if (!m.length) return {status: 'unknown', note: 'Il paese della sede non compare nei gruppi di borsa estratti: verifica nel bando.'};
    if (new Set(m.map(x => x.monthly_amount_eur ?? null)).size > 1) return {status: 'ambiguous', options: m.map(x => ({label: x.label, monthly_amount_eur: x.monthly_amount_eur ?? null})),
      note: 'Il paese compare in più gruppi con importi diversi: verifica nel bando.'};
    const a = m[0].monthly_amount_eur ?? null;
    return {status: 'found', label: m[0].label, monthly_amount_eur: a, estimated_total_eur: a != null && d.months ? r2(a * d.months) : null};
  }

  root.idoneitaUda = (call, p, medicina = false) => {
    const rows = [], notes = [], riga = (id, label, status, reason) => rows.push({id, label, status, reason});
    const d = p.destination_index != null ? (call.destinations || [])[p.destination_index] || null : null;
    const parte = p.study_level === 'triennale' && p.departure_level ? p.departure_level : p.study_level ?? null;
    let blocked = null;
    if (p.study_level == null) riga('study_level', 'Livello di studi', 'unknown', 'Scegli se sei iscritto a triennale, magistrale o ciclo unico.');
    else if (p.study_level === 'dottorato') { blocked = 'student'; riga('study_level', 'Livello di studi', 'no', 'Il bando è per triennale, magistrale e ciclo unico.'); }
    else riga('study_level', 'Livello di studi', 'yes', 'Il bando è aperto a chi è iscritto a UdA nel 2026/27 al tuo livello.');
    if (p.owes_refund == null) riga('refund', 'Vecchie borse Erasmus', 'unknown', 'Rispondi alla domanda sulle borse da restituire.');
    else if (p.owes_refund) { blocked = 'student'; riga('refund', 'Vecchie borse Erasmus', 'no', 'Finché non restituisci la borsa, UdA ti esclude dalla selezione.'); }
    else riga('refund', 'Vecchie borse Erasmus', 'yes', 'Non hai nulla da restituire.');
    if (parte && parte !== 'dottorato') {
      const limite = parte === 'ciclo-unico' ? 24 : 12, serve = d?.months;
      if (parte !== p.study_level) riga('months', 'Mesi disponibili', 'yes', `Alla magistrale riparti da ${limite} mesi. Devi laurearti entro il 2026/27 e iscriverti a una magistrale UdA.`);
      else if (p.erasmus_months == null) riga('months', 'Mesi disponibili', 'unknown', 'Rispondi alla domanda sugli Erasmus già fatti.');
      else {
        const n = Math.max(0, limite - p.erasmus_months), t = `Ti ${n === 1 ? 'resta' : 'restano'} ${n} ${n === 1 ? 'mese' : 'mesi'} su ${limite}`;
        if (n < (serve || 2)) {
          blocked = blocked || (n >= 2 ? 'destination' : 'student');
          riga('months', 'Mesi disponibili', 'no', t + (serve && n >= 2 ? `, questa sede ne chiede ${serve}.` : ', il minimo per partire è 2.'));
        } else riga('months', 'Mesi disponibili', 'yes', t + (serve ? `, questa sede ne chiede ${serve}.` : '.'));
      }
    }
    if (p.lives_in_italy == null) riga('residence', 'Residenza', 'unknown', 'Rispondi alla domanda sulla residenza.');
    else if (p.lives_in_italy) riga('residence', 'Residenza', 'yes', 'Sei residente in Italia: nessun limite.');
    else riga('residence', 'Residenza', 'warn', 'Non puoi scegliere una sede nel Paese dove risiedi.');
    if (d) {
      const amm = d.study_levels || [];
      if (parte && amm.length) {
        const ok = amm.includes(parte) || (parte === 'ciclo-unico' && amm.includes('magistrale'));
        if (!ok && parte === 'ciclo-unico') riga('destination_level', 'Livello accettato dalla sede', 'warn', 'L’elenco UdA indica solo la triennale: chiedi al referente Erasmus se vale anche per il ciclo unico.');
        else {
          if (!ok) blocked = blocked || 'destination';
          riga('destination_level', 'Livello accettato dalla sede', ok ? 'yes' : 'no', ok ? 'La sede accetta il tuo livello di studi.' : 'Questa sede non accetta il tuo livello di studi.');
        }
      }
      const c = cod(d.language), l = d.language_level;
      if (c && CEFR.includes(l)) {
        const nome = NOMI[c] || d.language, mio = Object.fromEntries(Object.entries(p.languages || {}).map(([k, v]) => [cod(k), v]))[c];
        if (mio == null) riga('language', 'Lingua', 'unknown', `La sede chiede ${nome} ${l}: indica il tuo livello.`);
        else if (CEFR.indexOf(mio) >= CEFR.indexOf(l)) riga('language', 'Lingua', 'yes', `Hai ${nome} ${mio}, la sede chiede ${l}. Senza certificato farai un test online.`);
        else riga('language', 'Lingua', 'warn', `Hai ${nome} ${mio}, la sede chiede ${l}: può rifiutarti. Raggiungi il livello prima di partire.`);
      } else notes.push('UdA non indica un solo livello di lingua per questa sede: controllalo sul sito dell’università.');
    }
    if (p.withdrew == null) riga('withdrew', 'Rinunce', 'unknown', 'Rispondi alla domanda sulla rinuncia.');
    else if (p.withdrew) riga('withdrew', 'Rinunce', 'warn', 'Hai rinunciato nel 2026/27 dopo la firma del contratto: il punteggio è 0.');
    notes.push('Puoi scegliere fino a 6 sedi, tutte della tua area.', 'All’estero servono almeno 12 CFU per semestre, altrimenti restituisci la borsa.');
    const ha = s => rows.some(r => r.status === s);
    return {status: ha('no') ? 'missing' : ha('unknown') ? 'check' : 'eligible', blocked, warning: ha('warn'), rows, notes, score: punteggio(p, d, medicina), grant: borsa(call, d)};
  };
})(typeof window === 'undefined' ? globalThis : window);
