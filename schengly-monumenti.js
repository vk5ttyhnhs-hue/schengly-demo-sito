(() => {
  // Ogni monumento resta qualche secondo, poi sfuma nel successivo. Dopo l'ultimo compare l'Europa,
  // con i confini dei paesi che si accendono da ovest a est. Con «riduci movimento» resta il primo monumento.
  const LIST = ['parigi', 'roma', 'barcellona', 'atene', 'lisbona'];
  const STAY = 5500, MAP_STAY = 9000;
  const hero = document.querySelector('body.smw3 .hero');
  if (!hero) return;
  const box = document.createElement('figure');
  box.className = 'hero-monuments'; box.setAttribute('aria-hidden', 'true');
  // Nel tema notte usa le foto notturne, con i monumenti illuminati.
  const root = document.documentElement;
  const night = () => root.dataset.theme === 'night';
  const src = f => `monumenti/${night() ? 'notte/' : ''}${f}.webp`;
  const E = window.SchenglyEuropaLuci;
  const map = E ? `<svg class="hero-europe" viewBox="${E.box.join(' ')}">${E.paesi.map((d, i) =>
    `<path d="${d}" pathLength="1" style="--i:${i}"/>`).join('')}</svg>` : '';
  box.innerHTML = LIST.map(f => `<img alt="" decoding="async" src="${src(f)}">`).join('') + map;
  hero.prepend(box); hero.classList.add('has-monuments');
  const slides = [...box.querySelectorAll('img'), ...box.querySelectorAll('.hero-europe')];
  let at = 0, timer = 0;
  const show = i => {
    slides.forEach((p, k) => {
      if (k === i && p.tagName === 'svg') { p.classList.remove('on'); void p.getBoundingClientRect(); }
      p.classList.toggle('on', k === i);
    });
    box.classList.toggle('mappa', slides[i].tagName === 'svg');
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const next = () => {
    clearTimeout(timer);
    if (document.hidden || calm.matches) return;
    timer = setTimeout(() => { at = (at + 1) % slides.length; show(at); next(); }, slides[at].tagName === 'svg' ? MAP_STAY : STAY);
  };
  // Il fondo della prima parte sfuma nel colore vero della sezione sotto (sfondo semitrasparente sopra quello della pagina).
  const fade = hero.querySelector('.hero-fade'), below = hero.nextElementSibling;
  const rgba = c => (c.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number).concat([1]).slice(0, 4);
  const paintFade = () => {
    if (!fade || !below) return;
    const [r, g, b, a] = rgba(getComputedStyle(below).backgroundColor), [R, G, B] = rgba(getComputedStyle(document.body).backgroundColor);
    const mix = (x, y) => Math.round(x * a + y * (1 - a)), c = `${mix(r, R)},${mix(g, G)},${mix(b, B)}`;
    fade.style.background = `linear-gradient(rgba(${c},0),rgb(${c}))`;
  };
  paintFade(); setTimeout(paintFade, 900);
  let wasNight = night();
  new MutationObserver(() => {
    paintFade(); setTimeout(paintFade, 900);
    if (night() === wasNight) return;
    wasNight = night(); box.querySelectorAll('img').forEach((p, k) => { p.src = src(LIST[k]); });
  }).observe(root, {attributes: true, attributeFilter: ['data-theme']});
  show(0); next();
  document.addEventListener('visibilitychange', next);
})();
