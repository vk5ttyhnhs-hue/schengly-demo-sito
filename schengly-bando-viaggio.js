/* SCHENGLY_BANDO_VIAGGIO_V1 — rotta animata e carte per «L'IA legge il bando».
 * Solo presentazione: riceve i dati già estratti dal Cloud, non fa richieste e non salva nulla.
 * Le coordinate sono approssimate e servono al disegno, non alla navigazione.
 */
(() => {
  'use strict';
  const {esc, date} = window.SchenglyCloudApi || {};
  if (!esc) return;
  const CALM = matchMedia('(prefers-reduced-motion: reduce)');
  const plain = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/[^a-z]+/g, ' ').trim();

  // paese: [latitudine, longitudine, nomi…]
  const COUNTRIES = {
    ES: [40, -4, 'spagna', 'spain', 'espana'], FR: [46.8, 2.4, 'francia', 'france'], DE: [51, 10.2, 'germania', 'germany', 'deutschland'],
    PT: [39.6, -8, 'portogallo', 'portugal'], BE: [50.7, 4.6, 'belgio', 'belgium', 'belgique', 'belgie'],
    NL: [52.2, 5.5, 'paesi bassi', 'olanda', 'netherlands', 'the netherlands', 'nederland'], PL: [52, 19.3, 'polonia', 'poland', 'polska'],
    AT: [47.6, 14.2, 'austria', 'osterreich'], SE: [60, 15.5, 'svezia', 'sweden', 'sverige'], DK: [56, 9.6, 'danimarca', 'denmark', 'danmark'],
    FI: [62.5, 25.8, 'finlandia', 'finland', 'suomi'], IE: [53.2, -7.8, 'irlanda', 'ireland'], GR: [39, 22.3, 'grecia', 'greece', 'ellada'],
    RO: [45.9, 25, 'romania'], CZ: [49.8, 15.4, 'repubblica ceca', 'czech republic', 'czechia', 'cechia'], HU: [47.2, 19.4, 'ungheria', 'hungary', 'magyarorszag'],
    NO: [61, 9.2, 'norvegia', 'norway', 'norge'], CH: [46.8, 8.2, 'svizzera', 'switzerland', 'schweiz', 'suisse'], TR: [39.2, 33.5, 'turchia', 'turkey', 'turkiye'],
    HR: [45.3, 16.2, 'croazia', 'croatia', 'hrvatska'], SI: [46.1, 14.8, 'slovenia', 'slovenija'], LT: [55.3, 23.9, 'lituania', 'lithuania'],
    LV: [56.9, 24.9, 'lettonia', 'latvia'], EE: [58.7, 25.5, 'estonia'], SK: [48.7, 19.6, 'slovacchia', 'slovakia'], BG: [42.7, 25.3, 'bulgaria'],
    CY: [35.1, 33.2, 'cipro', 'cyprus'], MT: [35.9, 14.4, 'malta'], LU: [49.7, 6.1, 'lussemburgo', 'luxembourg'], IS: [64.8, -18.6, 'islanda', 'iceland'],
    GB: [53, -1.6, 'regno unito', 'united kingdom', 'uk', 'inghilterra', 'gran bretagna'], RS: [44, 20.8, 'serbia'], AL: [41.1, 20, 'albania'],
    MK: [41.6, 21.7, 'macedonia del nord', 'north macedonia', 'macedonia'], LI: [47.15, 9.55, 'liechtenstein'], BA: [44.2, 17.8, 'bosnia ed erzegovina', 'bosnia'], XK: [42.6, 20.9, 'kosovo'], MD: [47.2, 28.5, 'moldavia', 'moldova'],
    AM: [40.2, 44.8, 'armenia'], GE: [42, 43.6, 'georgia'], KZ: [48, 67, 'kazakhstan', 'kazakistan'], KG: [41.4, 74.6, 'kirghizistan', 'kyrgyzstan'], UZ: [41.5, 64, 'uzbekistan'],
    CN: [34, 107, 'cina', 'china'], KR: [36.4, 127.9, 'corea del sud', 'south korea', 'korea'], VN: [16, 107.8, 'vietnam', 'viet nam'], TN: [34.6, 9.6, 'tunisia'],
    US: [40, -90, 'stati uniti', 'united states', 'usa'], MX: [23.5, -102, 'messico', 'mexico'], DO: [18.9, -70.5, 'repubblica dominicana', 'dominican republic'],
    CO: [4, -73, 'colombia'], EC: [-1.4, -78.4, 'ecuador'], PE: [-9.5, -75, 'peru'], BR: [-10, -52, 'brasile', 'brazil'], CL: [-33.5, -70.8, 'cile', 'chile']
  };
  // Nomi italiani e locali separati da «/».
  const CITIES = `ES madrid 40.4 -3.7|barcellona/barcelona 41.4 2.2|siviglia/sevilla/seville 37.4 -6|valencia 39.5 -.4|granada 37.2 -3.6|malaga 36.7 -4.4|salamanca 41 -5.7|saragozza/zaragoza 41.6 -.9|bilbao 43.3 -2.9|cordova/cordoba 37.9 -4.8|murcia 38 -1.1|alicante 38.3 -.5|santiago de compostela/santiago 42.9 -8.5|valladolid 41.7 -4.7|oviedo 43.4 -5.8|leon 42.6 -5.6|burgos 42.3 -3.7|cadice/cadiz 36.5 -6.3|almeria 36.8 -2.5|jaen 37.8 -3.8|huelva 37.3 -6.9|tarragona 41.1 1.2|girona 42 2.8|lleida 41.6 .6|pamplona 42.8 -1.6|santander 43.5 -3.8|vigo 42.2 -8.7|la coruna/a coruna 43.4 -8.4|badajoz 38.9 -7|caceres 39.5 -6.4|toledo 39.9 -4|castellon/castellon de la plana 40 0|elche 38.3 -.7|logrono 42.5 -2.4|palma/palma di maiorca/palma de mallorca 39.6 2.7
PT lisbona/lisboa/lisbon 38.7 -9.1|porto/oporto 41.2 -8.6|coimbra 40.2 -8.4|braga 41.5 -8.4|aveiro 40.6 -8.7|evora 38.6 -7.9|faro 37 -7.9|covilha 40.3 -7.5|vila real 41.3 -7.7|braganca 41.8 -6.8|leiria 39.7 -8.8
FR parigi/paris 48.9 2.4|lione/lyon 45.8 4.8|marsiglia/marseille 43.3 5.4|tolosa/toulouse 43.6 1.4|bordeaux 44.8 -.6|lilla/lille 50.6 3.1|nantes 47.2 -1.6|strasburgo/strasbourg 48.6 7.8|montpellier 43.6 3.9|nizza/nice 43.7 7.3|grenoble 45.2 5.7|rennes 48.1 -1.7|digione/dijon 47.3 5|aix en provence 43.5 5.4|reims 49.3 4|tours 47.4 .7|angers 47.5 -.6|clermont ferrand 45.8 3.1|poitiers 46.6 .3|limoges 45.8 1.3|amiens 49.9 2.3|rouen 49.4 1.1|caen 49.2 -.4|nancy 48.7 6.2|metz 49.1 6.2|besancon 47.2 6|chambery 45.6 5.9|le mans 48 .2|orleans 47.9 1.9|brest 48.4 -4.5|pau 43.3 -.4|perpignan 42.7 2.9
DE berlino/berlin 52.5 13.4|monaco di baviera/monaco/munchen/munich 48.1 11.6|amburgo/hamburg 53.6 10|colonia/koln/cologne 50.9 7|francoforte/frankfurt/frankfurt am main 50.1 8.7|lipsia/leipzig 51.3 12.4|dresda/dresden 51 13.7|heidelberg 49.4 8.7|stoccarda/stuttgart 48.8 9.2|bonn 50.7 7.1|brema/bremen 53.1 8.8|hannover 52.4 9.7|norimberga/nurnberg 49.5 11.1|erlangen 49.6 11|friburgo/freiburg/freiburg im breisgau 48 7.8|tubinga/tubingen 48.5 9.1|gottinga/gottingen 51.5 9.9|jena 50.9 11.6|halle 51.5 12|mainz/magonza 50 8.3|munster 52 7.6|marburg 50.8 8.8|kassel 51.3 9.5|bochum 51.5 7.2|dortmund 51.5 7.5|dusseldorf 51.2 6.8|augsburg 48.4 10.9|regensburg/ratisbona 49 12.1|wurzburg 49.8 9.9|mannheim 49.5 8.5|bamberg 49.9 10.9|bayreuth 49.9 11.6|passau 48.6 13.4|potsdam 52.4 13.1|kiel 54.3 10.1|rostock 54.1 12.1|bielefeld 52 8.5|aachen/aquisgrana 50.8 6.1|trier/treviri 49.8 6.6
BE bruxelles/brussels/brussel 50.8 4.4|gand/gent/ghent 51.1 3.7|anversa/antwerpen/antwerp 51.2 4.4|lovanio/leuven 50.9 4.7|liegi/liege 50.6 5.6|louvain la neuve 50.7 4.6|bruges/brugge 51.2 3.2|mons 50.5 3.9|namur 50.5 4.9
NL amsterdam 52.4 4.9|rotterdam 51.9 4.5|utrecht 52.1 5.1|leida/leiden 52.2 4.5|groninga/groningen 53.2 6.6|maastricht 50.9 5.7|nimega/nijmegen 51.8 5.9|eindhoven 51.4 5.5|l aia/den haag/the hague 52.1 4.3|tilburg 51.6 5.1|delft 52 4.4
PL varsavia/warszawa/warsaw 52.2 21|cracovia/krakow 50.1 19.9|breslavia/wroclaw 51.1 17|danzica/gdansk 54.4 18.6|poznan 52.4 16.9|lodz 51.8 19.5|lublino/lublin 51.2 22.6|katowice 50.3 19|torun 53 18.6|stettino/szczecin 53.4 14.6|rzeszow 50 22|bialystok 53.1 23.2|opole 50.7 17.9|bydgoszcz 53.1 18
AT vienna/wien 48.2 16.4|graz 47.1 15.4|salisburgo/salzburg 47.8 13|innsbruck 47.3 11.4|linz 48.3 14.3|klagenfurt 46.6 14.3
SE stoccolma/stockholm 59.3 18.1|goteborg/gothenburg 57.7 12|lund 55.7 13.2|uppsala 59.9 17.6|malmo 55.6 13|umea 63.8 20.3|linkoping 58.4 15.6|orebro 59.3 15.2
DK copenaghen/kobenhavn/copenhagen 55.7 12.6|aarhus/arhus 56.2 10.2|odense 55.4 10.4|aalborg 57 9.9
FI helsinki 60.2 24.9|turku 60.5 22.3|tampere 61.5 23.8|oulu 65 25.5|jyvaskyla 62.2 25.7|vaasa 63.1 21.6|rovaniemi 66.5 25.7
IE dublino/dublin 53.3 -6.3|cork 51.9 -8.5|galway 53.3 -9.1|limerick 52.7 -8.6
GR atene/athina/athens 38 23.7|salonicco/thessaloniki 40.6 22.9|patrasso/patra/patras 38.2 21.7|creta/rethymno 35.4 24.5|heraklion 35.3 25.1|ioannina 39.7 20.9|volos 39.4 22.9
RO bucarest/bucuresti/bucharest 44.4 26.1|cluj/cluj napoca 46.8 23.6|iasi 47.2 27.6|timisoara 45.8 21.2|brasov 45.7 25.6|craiova 44.3 23.8|sibiu 45.8 24.2|costanza/constanta 44.2 28.6|oradea 47.1 21.9
CZ praga/praha/prague 50.1 14.4|brno 49.2 16.6|olomouc 49.6 17.3|ostrava 49.8 18.3|plzen/pilsen 49.7 13.4
HU budapest 47.5 19|szeged 46.3 20.1|debrecen 47.5 21.6|pecs 46.1 18.2|gyor 47.7 17.6|miskolc 48.1 20.8
NO oslo 59.9 10.8|bergen 60.4 5.3|trondheim 63.4 10.4|tromso 69.6 19|stavanger 59 5.7
CH zurigo/zurich 47.4 8.5|ginevra/geneve/geneva 46.2 6.1|losanna/lausanne 46.5 6.6|berna/bern 46.9 7.4|basilea/basel 47.6 7.6
TR istanbul 41 29|ankara 39.9 32.9|smirne/izmir 38.4 27.1|antalya 36.9 30.7|eskisehir 39.8 30.5|bursa 40.2 29.1
HR zagabria/zagreb 45.8 16|spalato/split 43.5 16.4|fiume/rijeka 45.3 14.4|zara/zadar 44.1 15.2|osijek 45.6 18.7|pola/pula 44.9 13.8|dubrovnik 42.6 18.1
SI lubiana/ljubljana 46.1 14.5|maribor 46.6 15.6|capodistria/koper 45.5 13.7
LT vilnius 54.7 25.3|kaunas 54.9 23.9|klaipeda 55.7 21.1|siauliai 55.9 23.3
LV riga 56.9 24.1|daugavpils 55.9 26.5
EE tallinn 59.4 24.7|tartu 58.4 26.7
SK bratislava 48.1 17.1|kosice 48.7 21.3|nitra 48.3 18.1|trnava 48.4 17.6|banska bystrica 48.7 19.1|zilina 49.2 18.7
BG sofia/sofija 42.7 23.3|plovdiv 42.1 24.7|varna 43.2 27.9|burgas 42.5 27.5|veliko tarnovo 43.1 25.6
CY nicosia 35.2 33.4|limassol 34.7 33
MT msida 35.9 14.5|la valletta/valletta 35.9 14.5
LU lussemburgo/luxembourg 49.6 6.1
IS reykjavik 64.1 -21.9|akureyri 65.7 -18.1
GB londra/london 51.5 -.1|edimburgo/edinburgh 55.9 -3.2
RS belgrado/beograd/belgrade 44.8 20.5
AL tirana 41.3 19.8
MK skopje 42 21.4`;
  const byCity = new Map(), byCountry = new Map();
  for (const [code, [, , ...names]] of Object.entries(COUNTRIES)) for (const n of names) byCountry.set(n, code);
  for (const line of CITIES.split('\n')) for (const entry of line.slice(3).split('|')) {
    const [, names, lat, lon] = entry.match(/^(.+?) (-?[\d.]+) (-?[\d.]+)$/);
    for (const n of names.split('/')) byCity.set(n, {code: line.slice(0, 2), lat: +lat, lon: +lon});
  }
  const italian = code => code === 'PE' ? 'Perù' : COUNTRIES[code][2].replace(/\b(?!del\b|ed\b)[a-z]/g, c => c.toUpperCase());
  const ORIGIN = {name: 'Chieti', lat: 42.35, lon: 14.17};

  function locate(d) {
    const code = byCountry.get(plain(d.country)), city = byCity.get(plain(d.city));
    // Una città omonima di un altro paese non si disegna: si usa il centro del paese.
    if (city && (!code || city.code === code)) return {...city, exact: true};
    return code ? {code, lat: COUNTRIES[code][0], lon: COUNTRIES[code][1], exact: false} : null;
  }

  // Poche sedi: una tappa per città. Molte: una tappa per paese, altrimenti la mappa è illeggibile.
  function stops(destinations) {
    const group = key => {
      const map = new Map();
      destinations.forEach((d, i) => {
        const k = key(d);
        if (!map.has(k.id)) map.set(k.id, {name: k.name, sub: k.sub, at: k.at, items: []});
        map.get(k.id).items.push(i);
      });
      return [...map.values()].map(stop => {
        const pins = new Map();
        for (const i of stop.items) { const at = locate(destinations[i]); if (at?.exact) pins.set(plain(destinations[i].city), {name: destinations[i].city, lat: at.lat, lon: at.lon}); }
        return {...stop, pins: [...pins.values()]};
      });
    };
    const cities = group(d => {
      const at = locate(d), name = d.city || d.country || d.university;
      return {id: plain(d.country) + '|' + plain(name), name, sub: d.city ? (at?.code ? italian(at.code) : d.country) : '', at};
    });
    if (cities.length <= 6) return {by: 'city', list: cities};
    const countries = group(d => {
      const code = byCountry.get(plain(d.country)) || locate(d)?.code;
      return {id: code || plain(d.country), name: code ? italian(code) : d.country || 'Paese non indicato', sub: '', at: code ? {code, lat: COUNTRIES[code][0], lon: COUNTRIES[code][1]} : null};
    });
    return {by: 'country', list: countries.sort((a, b) => b.items.length - a.items.length)};
  }

  const W = 360, H = 290, EUROPE = window.SchenglyEuropa || {shapes: {}, other: ''};
  const base = p => [p.lon * 10, -Math.log(Math.tan(Math.PI / 4 + p.lat * Math.PI / 360)) * 1800 / Math.PI];
  const flag = code => code ? String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0))) : '';
  const ease = p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, out = p => 1 - (1 - p) ** 3;
  const JET = 'M17 0C17-1.4 14-2.3 10-2.3H4.5L-5-15.5H-8.5L-4-2.3H-9.5L-13-6.8H-15.5L-13.8 0-15.5 6.8H-13L-9.5 2.3H-4L-8.5 15.5H-5L4.5 2.3H10C14 2.3 17 1.4 17 0Z';

  function createMap(box, onPick) {
    box.classList.add('bv-map');
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
      <g>${Array.from({length: 54}, (_, i) => `<circle class="bv-star" cx="${(i * 197) % 840 - 240}" cy="${(i * 47) % 150}" r="${(.5 + i % 3 * .35).toFixed(2)}" style="animation-delay:-${(i % 7 * .6).toFixed(1)}s"/>`).join('')}</g>
      <g class="bv-world"><path class="bv-land" d="${EUROPE.other}"/>${Object.entries(EUROPE.shapes).map(([c, s]) => `<path class="bv-land" data-c="${c}" d="${s[4]}"/>`).join('')}<g class="bv-arcs"></g><path class="bv-trail"/></g>
      <g class="bv-stops"></g><g class="bv-labels"></g>
      <path class="bv-shadow" d="${JET}"/><g class="bv-plane"><path d="M1.5-9.6h2.4v2.5H.4zM1.5 9.6h2.4V7.1H.4z"/><path d="${JET}"/></g></svg>
      <div class="bv-arrival" hidden></div><button type="button" class="bv-out" hidden>Tutte le rotte</button>`;
    const q = s => box.querySelector(s), plane = q('.bv-plane'), shadow = q('.bv-shadow'), world = q('.bv-world'), trail = q('.bv-trail'), arrival = q('.bv-arrival'), back = q('.bv-out');
    let mode = 'idle', angle = 0, last = 0, frame = 0, steps = [], seen = true, wait = 0, stopsNow = [], cam = null, wide = null, globe = null, atWorld = false, home = base(ORIGIN), drawn = [];

    const fit = ([x0, y0, x1, y1], pad, min) => {
      const k = Math.min((W - pad * 2) / Math.max(x1 - x0, min), (H - pad * 2) / Math.max(y1 - y0, min * .8));
      return {x: (x0 + x1) / 2, y: (y0 + y1) / 2, k};
    };
    const around = points => [Math.min(...points.map(p => p[0])), Math.min(...points.map(p => p[1])), Math.max(...points.map(p => p[0])), Math.max(...points.map(p => p[1]))];
    const EUROPA = fit(around([base({lon: -10, lat: 36}), base({lon: 29, lat: 60})]), 4, 10);
    const screen = ([x, y]) => [(x - cam.x) * cam.k + W / 2, (y - cam.y) * cam.k + H / 2];
    const look = c => {
      cam = c;
      world.setAttribute('transform', `translate(${W / 2 - c.x * c.k} ${H / 2 - c.y * c.k}) scale(${c.k})`);
      for (const [el, p] of drawn) { const [x, y] = screen(p); el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`); }
    };
    // Quota da 0 (a terra) a 1 (in volo): cambia grandezza dell'aereo e distanza dell'ombra.
    const put = ([x, y], turn, height) => {
      const size = .62 + .5 * height;
      plane.setAttribute('transform', `translate(${x} ${y}) rotate(${turn}) scale(${size})`);
      shadow.setAttribute('transform', `translate(${x + 2 + 9 * height} ${y + 2 + 13 * height}) rotate(${turn}) scale(${size * .92})`);
    };
    const circle = () => {
      const a = angle * Math.PI * 2, r = [118, 78], p = [W / 2 + Math.cos(a) * r[0], H / 2 + Math.sin(a) * r[1]];
      put(p, Math.atan2(Math.cos(a) * r[1], -Math.sin(a) * r[0]) * 180 / Math.PI, .9);
    };
    const tick = t => {
      frame = 0;
      const dt = Math.min(50, t - (last || t)); last = t;
      if (mode === 'reading' && wait > 0) wait -= dt;
      else if (mode === 'reading') { angle = (angle + dt * .00026) % 1; circle(); }
      else if (mode === 'done' && steps.length) {
        const s = steps[0];
        if (!s.time) s.begin?.();
        s.time = (s.time || 0) + dt;
        const p = Math.min(1, s.time / s.ms);
        s.draw?.(p);
        if (p === 1) { steps.shift(); s.end?.(); }
      }
      if (seen && (mode === 'reading' || steps.length)) frame = requestAnimationFrame(tick);
    };
    const run = () => { if (!frame && seen && !CALM.matches) { last = 0; frame = requestAnimationFrame(tick); } };
    const play = list => {
      if (!CALM.matches) { steps = list; run(); return; }
      steps = [];
      for (const s of list) { s.begin?.(); s.draw?.(1); s.end?.(); }
    };
    // Fuori dallo schermo l'animazione si ferma, per non consumare batteria.
    new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; run(); }).observe(box);

    const curve = to => {
      const far = Math.hypot(to[0] - home[0], to[1] - home[1]);
      // Curva di lato rispetto alla rotta, sempre verso l'alto: anche chi va a nord fa un arco.
      const side = to[0] < home[0] ? 1 : -1, dx = (to[0] - home[0]) / (far || 1), dy = (to[1] - home[1]) / (far || 1);
      return [home, [(to[0] + home[0]) / 2 - dy * far * .25 * -side, (to[1] + home[1]) / 2 - Math.abs(dx) * far * .25], to];
    };
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const move = (to, ms) => { let from; return {ms, begin() { from = cam; }, draw(p) { const t = ease(p); look({x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, k: from.k * (to.k / from.k) ** t}); if (parked) put(screen(parked.at), parked.turn, 0); }}; };
    let parked = null;

    function pins(list, big) {
      const g = q('.bv-stops');
      g.innerHTML = list.map(p => `<g ${p.i == null ? '' : `data-i="${p.i}"`} class="${p.home ? 'bv-home' : ''}"><circle class="bv-hit" r="18"/><circle class="bv-halo" r="${big ? 11 : 8}"/><circle class="bv-dot" r="${big ? 4.2 : 3.2}"/></g>`).join('');
      drawn = list.map((p, n) => [g.children[n], p.at]);
      look(cam);
    }
    // Ogni nome va dove non copre gli altri; se non c'è posto resta solo il punto.
    function labels(list) {
      const shown = list.map(p => ({...p, xy: screen(p.at)})).filter(p => p.xy[0] > 0 && p.xy[0] < W && p.xy[1] > 0 && p.xy[1] < H);
      const taken = shown.map(({xy: [x, y]}) => [x - 6, y - 6, x + 6, y + 6]), html = [];
      if (parked) { const [x, y] = screen(parked.at); taken.push([x - 13, y - 13, x + 13, y + 13]); }
      for (const p of shown) {
        const [x, y] = p.xy, name = p.name.length > 22 ? p.name.slice(0, 21) + '…' : p.name, w = name.length * 6.3 + 6;
        const spot = [[x - w / 2, y - 32], [x - w / 2, y + 16], [x + 16, y - 8], [x - w - 16, y - 8]]
          .map(([l, t]) => [Math.max(4, Math.min(W - w - 4, l)), Math.max(4, Math.min(H - 20, t))])
          .find(([l, t]) => !taken.some(b => l < b[2] && l + w > b[0] && t < b[3] && t + 16 > b[1]));
        if (!spot) continue;
        taken.push([spot[0], spot[1], spot[0] + w, spot[1] + 16]);
        html.push(`<text x="${(spot[0] + w / 2).toFixed(1)}" y="${(spot[1] + 12).toFixed(1)}">${esc(name)}</text>`);
      }
      q('.bv-labels').innerHTML = html.join('');
    }
    // Le mete fuori dall'Europa hanno una vista loro: insieme alle altre, i Paesi europei sarebbero illeggibili.
    const distant = at => at.lon < -30 || at.lon > 36 || at.lat < 30;
    const overview = (all = atWorld) => [{name: ORIGIN.name, at: home, home: true}, ...stopsNow.map((s, i) => s.at && distant(s.at) === all && {i, name: s.name, at: base(s.at)}).filter(Boolean)];
    const scope = () => atWorld ? globe : wide;
    // Dalle rotte europee si passa a quelle nel mondo e viceversa, solo se il corso ha entrambe.
    const swap = () => { back.textContent = atWorld ? 'Torna all’Europa' : 'Tutto il mondo'; back.dataset.go = 'swap'; back.hidden = !globe || overview(false).length < 2; };
    const light = code => { for (const x of box.querySelectorAll('.bv-land[data-c]')) x.classList.toggle('lit', !!code && x.dataset.c === code); };
    const clear = () => { arrival.hidden = back.hidden = true; q('.bv-labels').innerHTML = ''; light(null); };

    q('.bv-stops').addEventListener('click', e => { const g = e.target.closest('[data-i]'); if (g) onPick(+g.dataset.i); });
    back.onclick = () => {
      if (back.dataset.go === 'swap') atWorld = !atWorld;
      clear(); trail.style.opacity = 0; pins(overview()); play([{...move(scope(), 900), end() { labels(overview()); swap(); }}]);
    };

    const roam = next => {
      mode = next; steps = []; parked = null; stopsNow = []; drawn = [];
      box.dataset.mode = next; clear();
      q('.bv-stops').innerHTML = q('.bv-arcs').innerHTML = ''; trail.setAttribute('d', '');
      for (const x of box.querySelectorAll('.bv-land.on')) x.classList.remove('on');
      look(EUROPA); angle = .75; wait = 1850; circle(); run(); // fermo in alto al centro finché il foglio, diventato aereo, non lo raggiunge
    };
    return {
      idle() { roam('idle'); },
      reading() { roam('reading'); return q('.bv-plane').getBoundingClientRect(); },
      show(list) {
        roam('done');
        stopsNow = list;
        const near = overview(false), far = overview(true), all = [...near, ...far.slice(1)];
        wide = near.length > 1 ? fit(around(near.map(p => p.at)), 42, 90) : EUROPA;
        globe = far.length > 1 ? fit(around(far.flatMap(p => curve(p.at))), 30, 90) : null;
        atWorld = !!globe && near.length < 2;
        for (const s of list) if (s.at) box.querySelector(`.bv-land[data-c="${s.at.code}"]`)?.classList.add('on');
        q('.bv-arcs').innerHTML = all.slice(1).map(p => { const [a, c, b] = curve(p.at); return `<path data-i="${p.i}" d="M${a}Q${c} ${b}"/>`; }).join('');
        look(scope()); pins(overview()); labels(overview()); swap();
        parked = {at: home, turn: -90}; put(screen(home), -90, 0);
      },
      pick(i) {
        const stop = stopsNow[i];
        for (const x of box.querySelectorAll('.bv-arcs [data-i]')) x.classList.toggle('sel', +x.dataset.i === i);
        clear();
        if (!stop?.at) { parked = {at: home, turn: -90}; trail.setAttribute('d', ''); pins(overview()); play([{...move(scope(), 600), end() { labels(overview()); swap(); }}]); return; }
        const inside = stop.pins.map(p => ({name: p.name, at: base(p)}));
        const target = inside[0]?.at || base(stop.at), [a, c, b] = curve(target), shape = EUROPE.shapes[stop.at.code];
        // Il paese sta tra il pulsante in alto e il nome in basso, senza esserne coperto.
        const area = shape || [target[0] - 30, target[1] - 25, target[0] + 30, target[1] + 25];
        const near = {x: (area[0] + area[2]) / 2, k: Math.min((W - 70) / Math.max(area[2] - area[0], 5), (H - 136) / Math.max(area[3] - area[1], 4))};
        near.y = (area[1] + area[3]) / 2 + 10 / near.k;
        // Verso le mete lontane si inquadra la rotta intera, da Chieti all'arrivo.
        atWorld = distant(stop.at);
        const view = atWorld ? fit(around([a, mix(mix(a, c, .5), mix(c, b, .5), .5), b]), 46, 90) : wide;
        let turn = 0;
        const start = {ms: 1, begin() { parked = {at: home, turn: -90}; trail.setAttribute('d', ''); trail.style.opacity = 1; pins(overview()); }};
        const fly = {ms: atWorld ? 2400 : 1700, begin() { parked = null; }, draw(p) {
          const t = ease(p), m = mix(a, c, t), n = mix(c, b, t), at = mix(m, n, t);
          if (t < 1) turn = Math.atan2(n[1] - m[1], n[0] - m[0]) * 180 / Math.PI;
          trail.setAttribute('d', `M${a}Q${m} ${at}`);
          put(screen(at), turn, Math.sin(Math.PI * t));
        }, end() { parked = {at: target, turn}; light(stop.at.code); }};
        const land = {...move(near, atWorld ? 1500 : 1100), end() {
          const list = inside.length ? inside : [{name: stop.name, at: target}];
          pins(list, true); labels(list);
          const name = stop.at.code ? italian(stop.at.code) : stop.sub || stop.name;
          arrival.innerHTML = `<span>Arrivo in</span><b${name.length > 15 ? ' class="long"' : ''}>${esc(name)} <i>${flag(stop.at.code)}</i></b>`;
          back.textContent = 'Tutte le rotte'; back.dataset.go = 'back'; arrival.hidden = back.hidden = false;
        }};
        play([...(Math.abs(cam.k - view.k) + Math.abs(cam.x - view.x) > 1e-6 ? [move(view, atWorld ? 1000 : 700)] : []), start, {ms: 250}, fly, land]);
      }
    };
  }

  const euro = n => Number(n).toLocaleString('it-IT', {maximumFractionDigits: 2, useGrouping: 'always'}) + ' €';
  const days = iso => { const [y, m, d] = iso.split('-').map(Number), n = new Date(); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); };
  const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(new Date(v + 'T12:00:00'));
  const more = (n, one, many) => n > 0 ? `<p class="bv-more">${n === 1 ? 'Un altro ' + one : 'Altri ' + n + ' ' + many} in «Tutti i dettagli del bando», più in basso</p>` : '';
  const rows = items => `<ul>${items.map(([a, b]) => `<li><span>${esc(a)}</span>${b ? `<b>${esc(b)}</b>` : ''}</li>`).join('')}</ul>`;
  const NONE = text => `<p class="bv-none">${text}</p>`;

  function cards(d, gpa) {
    const dated = d.deadlines.filter(x => isDate(x.date)).sort((a, b) => a.date < b.date ? -1 : 1);
    const next = dated.find(x => days(x.date) >= 0), left = next && days(next.date);
    const when = next
      ? `<div><div class="bv-huge" data-count="${left}">${left === 0 ? 'Oggi' : left}</div>${left === 0 ? 'è l’ultimo giorno' : left === 1 ? 'giorno alla scadenza' : 'giorni alla scadenza'}</div><p class="bv-foot"><b>${esc(date(next.date))}</b><br>${esc(next.label)}</p>`
      : dated.length ? `<div><div class="bv-large">Scadenze passate</div></div><p class="bv-foot">L’ultima era il <b>${esc(date(dated[dated.length - 1].date))}</b></p>`
      : NONE('Nel bando non ho trovato una data di scadenza. Cercala nel testo ufficiale.');

    const reqs = d.requirements;
    const can = reqs.length ? rows(reqs.slice(0, 4).map(x => [x.description])) + more(reqs.length - 4, 'requisito', 'requisiti')
      : NONE('Nel bando non ho trovato requisiti. Controlla il testo ufficiale.');

    const paid = d.grants.filter(x => x.monthly_amount_eur != null), sums = paid.map(x => x.monthly_amount_eur);
    const low = Math.min(...sums), high = Math.max(...sums);
    const coins = '<div class="bv-coins" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
    // Bando pronto: ogni fascia con i Paesi che hanno sedi nell'area; quelli oltre il quarto si aprono a richiesta.
    const zone = x => {
      const here = x.countries.filter(c => d.destinations.some(s => s.country === c)), away = /extra UE/i.test(x.label);
      if (!here.length) return '';
      const first = away ? 'Paesi extra UE, più il viaggio' : here.slice(0, 4).join(', '), rest = away ? here : here.slice(4);
      return `<li><span>${esc(first)}${rest.length ? `<details class="bv-lands"><summary>${away ? `Vedi i Paesi (${rest.length})` : rest.length === 1 ? 'e un altro' : `e altri ${rest.length}`}</summary>${esc(rest.join(', '))}</details>` : ''}</span><b>${esc(euro(x.monthly_amount_eur))}</b></li>`;
    };
    const money = d.ready
      ? `<div>Al mese, secondo il Paese</div><ul>${paid.map(zone).join('')}</ul><p class="bv-foot"><b>Hai un ISEE fino a 50.000 €?</b><br>Ricevi da 100 a 450 € in più al mese, se sei al massimo al primo anno fuori corso.</p><p class="bv-foot"><b>Fondi del dipartimento</b><br>Alcuni ne aggiungono di propri: chiedi al delegato Erasmus del tuo.</p>`
      : paid.length
      ? coins + `<div><div class="bv-large">${low === high ? euro(low) : 'Da ' + euro(low) + ' a ' + euro(high)}</div>al mese</div><p class="bv-foot">${
          low === high && paid.length === 1 && paid[0].countries.length ? 'Per: ' + esc(paid[0].countries.slice(0, 5).join(', ')) + (paid[0].countries.length > 5 ? ' e altri paesi' : '')
          : low === high ? 'I Paesi sono in «Tutti i dettagli del bando», più in basso' : 'Dipende dal Paese: le cifre sono in «Tutti i dettagli del bando», più in basso'}</p>`
      : NONE('Nel bando non ho trovato l’importo della borsa.');

    const g = d.scoring.find(x => x.criterion === 'gpa' && x.max_points > 0 && x.input_min != null && x.input_max != null && x.input_max > x.input_min && x.input_min >= 0 && x.input_max <= 31);
    const start = Math.max(18, Math.min(30, gpa ?? 26));
    const score = g
      ? `<div><div class="bv-huge" id="bv-points"></div>punti su ${esc(g.max_points)}, solo per la media</div><div><div class="bv-track"><i></i></div><label class="bv-range"><span>${gpa == null ? 'Prova con la tua media' : 'La tua media'}: <b id="bv-gpa"></b></span><input type="range" min="18" max="30" step="0.5" value="${start}"></label></div>`
      : d.ready ? rows(d.scoring.filter(x => !x.level || x.level === d.level).map(x => [x.description]))
        + (!d.level && d.scoring.some(x => x.level) ? '<p class="bv-foot"><b>Sei alla magistrale?</b><br>La media si calcola in modo diverso: scegli «Magistrale» in alto.</p>' : '')
        + (d.level === 'magistrale' ? '<p class="bv-foot"><b>Contano anche i CFU della triennale?</b><br>Il bando non lo dice: chiedi all’ufficio Erasmus.</p>' : '')
      : d.scoring.length ? rows(d.scoring.slice(0, 4).map(x => [x.description, x.max_points != null ? 'max ' + x.max_points : ''])) + more(d.scoring.length - 4, 'criterio', 'criteri')
      : NONE('Il bando non spiega come si calcola il punteggio.');
    return {html: [['Entro quando?', when], ['Cosa serve?', can], ['Quanto ricevo?', money], [g ? 'Quanti punti vale la mia media?' : 'Come si fa la graduatoria?', score]], gpa: g};
  }

  function createDeck(box, d, gpa, onGpa) {
    const c = cards(d, gpa), n = c.html.length;
    box.innerHTML = `<div class="bv-ticks" aria-hidden="true">${'<i></i>'.repeat(n)}</div>
      <div class="bv-deck">${c.html.map(([t, h], i) => `<article class="bv-card bv-c${i}" aria-label="Carta ${i + 1} di ${n}"><h4>${t}</h4>${h}</article>`).join('')}</div>
      <div class="bv-nav"><button type="button" aria-label="Carta precedente">←</button><span aria-live="polite"></span><button type="button" aria-label="Carta successiva">→</button></div>`;
    const deck = box.querySelector('.bv-deck'), all = [...deck.children], ticks = box.querySelectorAll('.bv-ticks i');
    const [prev, next] = box.querySelectorAll('.bv-nav button'), count = box.querySelector('.bv-nav span');
    let at = 0, drag = null;
    const lay = () => {
      all.forEach((k, i) => {
        const depth = i - at;
        k.classList.toggle('top', !depth); k.inert = depth !== 0; k.style.zIndex = n - i;
        k.style.opacity = depth < 0 || depth > 2 ? 0 : 1;
        k.style.transform = depth < 0 ? 'translateX(-120%) rotate(-14deg)' : `translateY(${-Math.min(depth, 3) * 13}px) scale(${1 - Math.min(depth, 3) * .05})`;
      });
      ticks.forEach((t, i) => t.classList.toggle('on', i <= at));
      prev.disabled = !at; next.disabled = at === n - 1; count.textContent = `${at + 1} di ${n}`;
    };
    // Le frasi restano intere: il mazzo si allunga quanto la carta più lunga.
    let queued = 0;
    const fit = () => {
      queued = 0;
      deck.classList.add('measure');
      const tall = Math.max(430, ...all.map(k => k.offsetHeight));
      deck.classList.remove('measure');
      deck.style.height = tall + 'px';
    };
    const refit = () => { if (!queued) queued = requestAnimationFrame(fit); };
    let wide = 0;
    new ResizeObserver(() => { if (deck.offsetWidth !== wide) { wide = deck.offsetWidth; refit(); } }).observe(deck);
    new MutationObserver(refit).observe(deck, {childList: true, subtree: true, characterData: true});
    deck.addEventListener('toggle', refit, true);
    document.fonts?.ready.then(refit);
    const go = step => { at = Math.max(0, Math.min(n - 1, at + step)); lay(); };
    prev.onclick = () => go(-1); next.onclick = () => go(1);
    deck.onpointerdown = e => {
      if (e.target.closest('label,input,summary') || e.button) return;
      drag = {x: e.clientX, dx: 0, card: all[at]};
      drag.card.classList.add('drag');
      try { deck.setPointerCapture(e.pointerId); } catch (_) { /* puntatore già rilasciato */ }
    };
    deck.onpointermove = e => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x;
      drag.card.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 22}deg)`;
    };
    deck.onpointerup = deck.onpointercancel = e => {
      if (!drag) return;
      const {dx, card} = drag; drag = null; card.classList.remove('drag');
      go(e.type === 'pointerup' && Math.abs(dx) > 60 ? (dx < 0 ? 1 : -1) : 0);
    };
    const range = box.querySelector('input[type=range]');
    if (range) {
      const g = c.gpa, num = v => Number(v).toLocaleString('it-IT', {maximumFractionDigits: 1});
      const score = () => {
        const share = Math.max(0, Math.min(1, (range.value - g.input_min) / (g.input_max - g.input_min)));
        box.querySelector('#bv-points').textContent = num(share * g.max_points);
        box.querySelector('#bv-gpa').textContent = num(range.value);
        box.querySelector('.bv-track i').style.transform = `scaleX(${share})`;
      };
      range.oninput = () => { score(); onGpa(Number(range.value)); };
      score();
    }
    lay();
    const big = box.querySelector('[data-count]'), goal = Number(big?.dataset.count);
    if (goal > 1 && !CALM.matches) {
      const t0 = performance.now(), step = t => {
        const p = Math.max(0, Math.min(1, (t - t0) / 1000));
        big.textContent = Math.round(goal * (1 - (1 - p) ** 4));
        if (p < 1 && big.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }

  window.SchenglyBandoViaggio = {createMap, createDeck, stops, euro};
})();
