/* Deterministic pre-check of user-entered source data, not admission prediction. */
(function(root){
const levels=['A1','A2','B1','B2','C1','C2'];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function evaluate(profile,prefs,dest,now=Date.now()){
 const rows=[];const add=(id,label,status,reason)=>rows.push({id,label,status,reason});
 const academic=profile.university&&profile.faculty&&profile.course&&profile.studyLevel&&dest.homeUniversity&&dest.faculty&&dest.studyLevel;
 if(!academic)add('academic','Percorso di studi','unknown','Completa il profilo e riporta area e ciclo ammessi dall’allegato.');
 else if(norm(dest.homeUniversity)!==norm(profile.university)||dest.faculty!==profile.faculty||dest.studyLevel!==profile.studyLevel)add('academic','Percorso di studi','no','L’ateneo di origine, l’area o il ciclo indicati per questa sede non corrispondono al tuo profilo.');
 else if(dest.courseEligible==='yes')add('academic','Percorso di studi','yes','Ateneo, area e ciclo corrispondono; hai indicato che il tuo corso è ammesso nell’allegato.');
 else add('academic','Percorso di studi',dest.courseEligible==='no'?'no':'unknown',dest.courseEligible==='no'?'Hai indicato che il tuo corso non è ammesso per questa sede.':'La corrispondenza per area non basta: verifica che il tuo specifico corso sia ammesso.');
 const required=levels.indexOf(dest.languageLevel),actual=levels.indexOf(prefs.languages?.[dest.language]);
 if(!dest.language||required<0||actual<0)add('language','Lingua','unknown','Manca il requisito linguistico o il tuo livello dichiarato nella lingua richiesta.');
 else add('language','Lingua',actual>=required?'yes':'no',actual>=required?`Livello dichiarato ${levels[actual]}: soddisfa il requisito inserito ${levels[required]}. Verifica eventuali certificazioni richieste.`:`Livello dichiarato ${levels[actual]}, requisito inserito ${levels[required]}: serve un livello superiore.`);
 const sem={first:'primo semestre',second:'secondo semestre',both:'entrambi i semestri'};
 if(!prefs.semester||!dest.semester)add('semester','Periodo','unknown','Indica il periodo desiderato e quello disponibile nell’allegato.');
 else {const ok=dest.semester==='both'||dest.semester===prefs.semester;add('semester','Periodo',ok?'yes':'no',ok?'Il periodo desiderato è incluso nella disponibilità inserita.':`Hai scelto ${sem[prefs.semester]}; questa sede risulta disponibile per ${sem[dest.semester]}.`);}
 const budget=Number(prefs.budget),cost=Number(dest.monthlyCost);
 if(!(budget>0&&cost>0))add('budget','Budget personale','unknown','Aggiungi il tuo budget e una stima mensile della destinazione. Le borse non sono sottratte automaticamente.');
 else add('budget','Budget personale',cost<=budget?'yes':'no',cost<=budget?`Stima di €${cost}/mese entro il tuo budget di €${budget}/mese.`:`Stima di €${cost}/mese oltre il budget di €${budget}/mese. È una preferenza economica, non un requisito di ammissione.`);
 add('exams','Insegnamenti',dest.examsAvailable==='yes'&&dest.catalogUrl?'yes':dest.examsAvailable==='no'?'no':'unknown',dest.examsAvailable==='yes'&&dest.catalogUrl?'Hai indicato corsi pertinenti e un catalogo di riferimento. Programmi, crediti ed equivalenze devono ancora essere confrontati.':dest.examsAvailable==='no'?'Non hai trovato insegnamenti pertinenti: verifica con il coordinatore.':'Consulta il catalogo del semestre e verifica la presenza di insegnamenti pertinenti.');
 const deadline=dest.deadline?Date.parse(dest.deadline+'T23:59:59+01:00'):NaN;
 add('call','Bando',Number.isFinite(deadline)?deadline<now?'no':'yes':'unknown',Number.isFinite(deadline)?deadline<now?'La scadenza inserita è trascorsa. Non usare questa scheda per una nuova candidatura.':'La scadenza inserita non è ancora trascorsa. Controlla sul bando eventuali aggiornamenti.':'Inserisci la scadenza ufficiale; non è ancora verificato se puoi candidarti.');
 const hardNo=rows.some(r=>r.status==='no'&&r.id!=='budget');
 const status=hardNo?'missing':rows.some(r=>r.status==='no')?'budget':rows.some(r=>r.status==='unknown')?'check':'compatible';
 return {rows,status,label:{missing:'Requisito mancante',budget:'Budget da rivedere',check:'Da verificare',compatible:'Requisiti compatibili'}[status]};
}
const api={evaluate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SchenglyMatches=api;
})(typeof window==='undefined'?globalThis:window);
