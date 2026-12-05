(() => {
'use strict';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));

/* ================= SVG art ================= */

function capySvg() {
  return `<svg class="art" viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <g class="c-tail"><ellipse cx="193" cy="181" rx="11" ry="7" transform="rotate(24 193 181)" fill="#cc9564" stroke="#a8754e" stroke-width="2"/></g>
  <g class="c-leg c-leg1"><rect x="61" y="165" width="17" height="34" rx="8.5" fill="#c98f60" stroke="#a8754e" stroke-width="2"/></g>
  <g class="c-leg c-leg2"><rect x="99" y="168" width="17" height="32" rx="8.5" fill="#c98f60" stroke="#a8754e" stroke-width="2"/></g>
  <g class="c-leg c-leg3"><rect x="144" y="168" width="17" height="32" rx="8.5" fill="#c98f60" stroke="#a8754e" stroke-width="2"/></g>
  <g class="c-leg c-leg4"><rect x="179" y="164" width="17" height="35" rx="8.5" fill="#c98f60" stroke="#a8754e" stroke-width="2"/></g>
  <g class="c-body"><ellipse cx="126" cy="145" rx="82" ry="47" fill="#d5a06e" stroke="#a8754e" stroke-width="2"/><ellipse cx="137" cy="156" rx="43" ry="25" fill="#edc69c" opacity="0.82"/></g>
  <g class="c-head">
    <path d="M25 62 Q26 47 43 46 L76 47 Q101 50 106 70 L106 91 Q101 110 83 116 L37 115 Q17 111 15 94 L15 77 Q16 67 25 62Z" fill="#d5a06e" stroke="#a8754e" stroke-width="2.5" stroke-linejoin="round"/>
    <ellipse cx="39" cy="51" rx="8" ry="6" transform="rotate(-18 39 51)" fill="#d5a06e" stroke="#a8754e" stroke-width="2"/>
    <ellipse cx="82" cy="53" rx="7" ry="5.5" transform="rotate(12 82 53)" fill="#d5a06e" stroke="#a8754e" stroke-width="2"/>
  </g>
  <g class="c-snout">
    <path d="M18 88 Q28 83 47 88 L72 98 Q81 102 76 111 Q72 121 58 122 L28 116 Q12 111 12 101 Q12 93 18 88Z" fill="#edc69c" stroke="#b98559" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="15" cy="98" rx="7" ry="5.5" transform="rotate(-10 15 98)" fill="#49352c"/>
    <circle cx="67" cy="72" r="5.5" fill="#fff"/><circle cx="68" cy="73" r="2.8" fill="#38271f"/>
    <circle cx="91" cy="78" r="4.5" fill="#fff"/><circle cx="92" cy="79" r="2.4" fill="#38271f"/>
    <path d="M17 110 Q32 119 47 118" fill="none" stroke="#a8754e" stroke-width="1.5" stroke-linecap="round"/>
    <ellipse cx="45" cy="105" rx="5" ry="3" fill="#e78ba0" opacity=".7"/>
  </g>
</svg>`;
}

function tulipSvg() {
  let petals = '', petals2 = '';
  for (let i = 0; i < 6; i++) {
    petals += `<g transform="rotate(${i * 60} 60 54)"><ellipse cx="60" cy="54" rx="15" ry="30" fill="#ff8fbf" stroke="#f06292" stroke-width="2"/></g>`;
  }
  for (let i = 0; i < 6; i++) {
    petals2 += `<g transform="rotate(${i * 60 + 30} 60 60)"><ellipse cx="60" cy="60" rx="11" ry="22" fill="#ff5f9e" stroke="#e0448a" stroke-width="2"/></g>`;
  }
  return `<svg class="art" viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <path d="M60 160 C58 120 62 90 60 56" fill="none" stroke="#5fae6a" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="46" cy="118" rx="10" ry="18" transform="rotate(-28 46 118)" fill="#7cc47f"/>
  <ellipse cx="74" cy="106" rx="9" ry="15" transform="rotate(24 74 106)" fill="#7cc47f"/>
  <g>${petals}${petals2}</g>
  <circle cx="60" cy="56" r="7" fill="#ffd54a"/>
</svg>`;
}

function peonySvg() {
  const blobs = [[70,26,17],[52,44,15],[88,44,15],[48,62,13],[92,62,13],[60,58,14],[80,58,14],[70,48,19],[58,50,12],[82,50,12]];
  let cs = '';
  blobs.forEach(([x, y, r], i) => {
    cs += `<circle cx="${x}" cy="${y}" r="${r}" fill="${['#ffc2dd','#ff8fc0','#ffb3d9','#ffd6e8'][i % 4]}"/>`;
  });
  return `<svg class="art" viewBox="0 0 140 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <path d="M70 160 C68 118 72 88 70 56" fill="none" stroke="#5fae6a" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="52" cy="118" rx="10" ry="16" transform="rotate(-26 52 118)" fill="#7cc47f"/>
  <ellipse cx="90" cy="108" rx="9" ry="14" transform="rotate(24 90 108)" fill="#7cc47f"/>
  <g class="p-blobs">${cs}</g>
</svg>`;
}

function ranunculusSvg() {
  const petals = [[60,38,20,25],[43,48,18,24],[77,48,18,24],[35,66,16,22],[52,65,17,23],[68,65,17,23],[85,66,16,22],[44,82,14,19],[60,82,16,20],[76,82,14,19],[60,52,12,15]];
  const layers = petals.map(([x,y,rx,ry], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${['#ff9fc7','#ff7fb5','#ffc0dc','#f86ca8'][i % 4]}" stroke="#ec639a" stroke-width="1.5" transform="rotate(${(i % 3 - 1) * 12} ${x} ${y})"/>`).join('');
  return `<svg class="art" viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <path d="M60 160 C58 122 62 91 60 76" fill="none" stroke="#5fae6a" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="45" cy="123" rx="9" ry="16" transform="rotate(-30 45 123)" fill="#7cc47f"/>
  <ellipse cx="75" cy="111" rx="8" ry="14" transform="rotate(25 75 111)" fill="#7cc47f"/>
  <g>${layers}</g><circle cx="60" cy="57" r="5" fill="#ffd45a"/>
</svg>`;
}

function heartSvg(size) {
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="currentColor"/></svg>`;
}

function fillLikeIcon(el) {
  const kind = el.dataset.like;
  if (kind === 'capybara') el.innerHTML = capySvg();
  else if (kind === 'tulip') el.innerHTML = tulipSvg();
  else if (kind === 'peony') el.innerHTML = peonySvg();
  else el.innerHTML = heartSvg(72);
}

/* ================= build garden items ================= */

function makeItem(id, kind) {
  const wrap = document.createElement('button');
  wrap.type = 'button';
  wrap.className = 'g-item';
  wrap.dataset.id = id;
  wrap.dataset.kind = kind;
  if (kind === 'cap') {
    wrap.classList.add('garden-capy');
    wrap.setAttribute('aria-label', id === 'c1' ? 'Say hi to the capybara' : 'Say hi to her capybara friend');
    wrap.innerHTML = capySvg();
  } else {
    wrap.classList.add('flower-item');
    const flowerName = kind === 'tulip' ? 'pink tulip' : kind === 'peony' ? 'pink peony' : 'pink ranunculus';
    wrap.setAttribute('aria-pressed', 'false');
    wrap.setAttribute('aria-label', 'Add ' + flowerName + ' to the bouquet');
    const bud = document.createElement('div');
    bud.className = 'bud-wrap';
    bud.innerHTML = kind === 'tulip' ? tulipSvg() : kind === 'peony' ? peonySvg() : ranunculusSvg();
    wrap.appendChild(bud);
  }
  return wrap;
}

['t1', 't2', 't3'].forEach((id) => $('#gardenRow').appendChild(makeItem(id, 'tulip')));
['p1', 'p2', 'p3'].forEach((id) => $('#gardenRow').appendChild(makeItem(id, 'peony')));
['r1', 'r2'].forEach((id) => $('#gardenRow').appendChild(makeItem(id, 'ranunculus')));
['c1', 'c2'].forEach((id) => $('#capyRow').appendChild(makeItem(id, 'cap')));
$('#bouquetCapy').innerHTML = capySvg();

const bouquetScene = $('#bouquetScene');
const bouquetFlowers = $('#bouquetFlowers');
const bouquetCapy = $('#bouquetCapy');
const flowerItems = $$('.flower-item');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const bouquetStorageKey = 'coco19-bouquet-v2';
let collectedFlowers = new Set();
const activeFlights = new Set();

function readSavedFlowers() {
  try {
    const saved = JSON.parse(localStorage.getItem(bouquetStorageKey) || '[]');
    return Array.isArray(saved) ? saved.filter((id) => flowerItems.some((item) => item.dataset.id === id)) : [];
  } catch (_) { return []; }
}

function saveFlowers() {
  try { localStorage.setItem(bouquetStorageKey, JSON.stringify(Array.from(collectedFlowers))); } catch (_) { /* Storage can be disabled. */ }
}

function flowerArt(kind) { return kind === 'tulip' ? tulipSvg() : kind === 'peony' ? peonySvg() : ranunculusSvg(); }

function makeBouquetFlower(item, animateFrom) {
  const flower = document.createElement('span');
  flower.className = 'bouquet-flower';
  flower.dataset.id = item.dataset.id;
  flower.innerHTML = flowerArt(item.dataset.kind);
  flower.setAttribute('aria-hidden', 'true');
  bouquetFlowers.appendChild(flower);

  if (!animateFrom || reducedMotion.matches) {
    flower.classList.add('landed');
    return;
  }

  const target = flower.getBoundingClientRect();
  const startX = animateFrom.left + animateFrom.width / 2;
  const startY = animateFrom.top + animateFrom.height / 2;
  const endX = target.left + target.width / 2;
  const endY = target.top + target.height / 2;
  const flight = document.createElement('span');
  flight.className = 'flower-flight';
  flight.innerHTML = flowerArt(item.dataset.kind);
  flight.setAttribute('aria-hidden', 'true');
  flight.style.width = Math.max(44, Math.min(58, animateFrom.width * 0.58)) + 'px';
  flight.style.left = startX + 'px';
  flight.style.top = startY + 'px';
  document.body.appendChild(flight);

  requestAnimationFrame(() => {
    const animation = flight.animate([
      { transform: 'translate(-50%, -50%) scale(.72) rotate(-10deg)', opacity: .65 },
      { transform: 'translate(calc(-50% + ' + (endX - startX) + 'px), calc(-50% + ' + (endY - startY) + 'px)) scale(1) rotate(0deg)', opacity: 1 }
    ], { duration: 760, easing: 'cubic-bezier(.18,.72,.24,1)' });
    activeFlights.add(animation);
    animation.onfinish = () => { activeFlights.delete(animation); if (flower.isConnected) flower.classList.add('landed'); flight.remove(); };
    animation.oncancel = () => { activeFlights.delete(animation); flight.remove(); };
  });
}

function updateCollectInfo(announce) {
  const count = collectedFlowers.size;
  $('#collectCount').textContent = count;
  $('#bouquetCount').textContent = count;
  $('#bouquetBadge').setAttribute('aria-label', 'Bouquet progress: ' + count + ' of 8 flowers');
  $('#resetGarden').disabled = count === 0;
  if (announce) $('#collectionStatus').textContent = count === 8
    ? 'All eight flowers collected. The capybara is bringing Coco her bouquet.'
    : count + ' of 8 flowers in the bouquet.';
}

function completeBouquet(announce) {
  bouquetScene.classList.add('complete');
  $('#handoffArt').setAttribute('aria-hidden', 'false');
  $('#bouquetPrompt').textContent = 'A little garden, gathered just for you.';
  $('#bouquetMessage').textContent = 'A bouquet picked just for you, Coco.';
  if (announce) {
    const box = $('#handoffArt').getBoundingClientRect();
    spawnHearts(box.left + box.width / 2, box.top + box.height / 2, 18);
  }
}

function collectFlower(item) {
  if (collectedFlowers.has(item.dataset.id)) return;
  const origin = item.getBoundingClientRect();
  collectedFlowers.add(item.dataset.id);
  item.classList.add('collected');
  item.setAttribute('aria-pressed', 'true');
  const flowerName = item.dataset.kind === 'tulip' ? 'pink tulip' : item.dataset.kind === 'peony' ? 'pink peony' : 'pink ranunculus';
  item.setAttribute('aria-label', 'Collected ' + flowerName);
  saveFlowers();
  updateCollectInfo(true);
  $('#bouquetPrompt').textContent = collectedFlowers.size === 8 ? 'She has a flower for every part of your day.' : 'She found one! Choose another flower for the bouquet.';

  bouquetCapy.classList.remove('picking');
  void bouquetCapy.offsetWidth;
  bouquetCapy.classList.add('picking');
  setTimeout(() => {
    if (collectedFlowers.has(item.dataset.id)) makeBouquetFlower(item, origin);
  }, reducedMotion.matches ? 0 : 220);
  setTimeout(() => bouquetCapy.classList.remove('picking'), reducedMotion.matches ? 0 : 760);

  if (collectedFlowers.size === 8) {
    setTimeout(() => {
      if (collectedFlowers.size === 8) completeBouquet(true);
    }, reducedMotion.matches ? 0 : 1120);
  }
}

flowerItems.forEach((item) => item.addEventListener('click', () => collectFlower(item)));

$$('.garden-capy').forEach((item) => item.addEventListener('click', () => {
  item.classList.remove('hop');
  void item.offsetWidth;
  item.classList.add('hop');
  setTimeout(() => item.classList.remove('hop'), reducedMotion.matches ? 0 : 700);
  const box = item.getBoundingClientRect();
  if (!reducedMotion.matches) spawnHearts(box.left + box.width / 2, box.top + box.height / 2, 5);
}));

$('#resetGarden').addEventListener('click', () => {
  activeFlights.forEach((animation) => animation.cancel());
  activeFlights.clear();
  collectedFlowers.clear();
  try { localStorage.removeItem(bouquetStorageKey); } catch (_) { /* Storage can be disabled. */ }
  flowerItems.forEach((item) => {
    item.classList.remove('collected');
    item.setAttribute('aria-pressed', 'false');
    const flowerName = item.dataset.kind === 'tulip' ? 'pink tulip' : item.dataset.kind === 'peony' ? 'pink peony' : 'pink ranunculus';
    item.setAttribute('aria-label', 'Add ' + flowerName + ' to the bouquet');
  });
  bouquetFlowers.replaceChildren();
  bouquetCapy.classList.remove('picking');
  bouquetScene.classList.remove('complete');
  $('#bouquetGift').setAttribute('aria-hidden', 'true');
  $('#handoffArt').setAttribute('aria-hidden', 'true');
  $('#bouquetPrompt').textContent = 'Pick a flower to help her get started.';
  $('#bouquetMessage').textContent = '';
  updateCollectInfo(false);
  $('#collectionStatus').textContent = 'Garden reset. Choose eight flowers to build a new bouquet.';
});

collectedFlowers = new Set(readSavedFlowers());
flowerItems.forEach((item) => {
  if (!collectedFlowers.has(item.dataset.id)) return;
  item.classList.add('collected');
  item.setAttribute('aria-pressed', 'true');
  const flowerName = item.dataset.kind === 'tulip' ? 'pink tulip' : item.dataset.kind === 'peony' ? 'pink peony' : 'pink ranunculus';
  item.setAttribute('aria-label', 'Collected ' + flowerName);
  makeBouquetFlower(item, null);
});
updateCollectInfo(false);
if (collectedFlowers.size === 8) completeBouquet(false);
else if (collectedFlowers.size > 0) {
  $('#bouquetPrompt').textContent = collectedFlowers.size + ' flowers gathered. Choose ' + (8 - collectedFlowers.size) + ' more.';
}

/* hearts burst helper */
function spawnHearts(x, y, n) {
  for (let i = 0; i < n; i++) {
    const h = document.createElement('div');
    h.className = 'heart-fly';
    h.innerHTML = heartSvg(randi(14, 26));
    h.style.left = x + 'px';
    h.style.top = y + 'px';
    h.style.setProperty('--dx', (Math.random() - 0.5) * 160 + 'px');
    h.style.setProperty('--dy', (-30 - Math.random() * 80) + 'px');
    document.body.appendChild(h);
    h.addEventListener('animationend', () => h.remove());
  }
}

const wishBtn = $('#wishBtn');
if (wishBtn) {
  wishBtn.addEventListener('click', () => {
    const r = wishBtn.getBoundingClientRect();
    if (!reducedMotion.matches) spawnHearts(r.left + r.width / 2, r.top + r.height / 2, 8);
    if (!wishBtn.dataset.wished) {
      wishBtn.dataset.wished = '1';
      wishBtn.textContent = 'Wish sent';
    }
  });
}

/* like icons */
$$('[data-like]').forEach(fillLikeIcon);

/* scroll progress + nav state */
function updateScrollUI() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - doc.clientHeight;
  const p = max > 0 ? doc.scrollTop / max : 0;
  const bar = $('#scrollProgress');
  if (bar) bar.style.transform = 'scaleX(' + p + ')';
  const nav = $('#nav');
  if (nav) nav.classList.toggle('scrolled', doc.scrollTop > 40);
}
window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

/* nav scroll-spy: highlight the nav link of the section in view */
function updateNavSpy() {
  const probe = window.scrollY + window.innerHeight * 0.4;
  const links = $$('.nav-links a');
  let activeId = links.length ? links[0].getAttribute('href') : null;
  links.forEach((a) => {
    const id = a.getAttribute('href');
    if (!id || id.charAt(0) !== '#') return;
    const el = document.getElementById(id.slice(1));
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    if (top <= probe) activeId = id;
  });
  links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === activeId));
}
window.addEventListener('scroll', updateNavSpy, { passive: true });
updateNavSpy();

/* reveal on scroll */
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) {
      en.target.classList.add('in');
      revealIO.unobserve(en.target);
    }
  });
}, { threshold: 0.15 });
document.documentElement.classList.add('reveal-ready');
$$('[data-reveal]').forEach((el) => {
  // reveal immediately if already in view (helps first paint)
  const r = el.getBoundingClientRect();
  if (r.top < window.innerHeight) {
    el.classList.add('in');
  } else {
    revealIO.observe(el);
  }
});

/* Compact navigation on small screens */
const navToggle = $('#navToggle');
const navLinks = $('#navLinks');
function closeNav() {
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Open navigation');
  navLinks.classList.remove('open');
}
navToggle.addEventListener('click', () => {
  const open = navToggle.getAttribute('aria-expanded') !== 'true';
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  navLinks.classList.toggle('open', open);
});
navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNav));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeNav(); });
document.addEventListener('click', (event) => {
  if (!navToggle.contains(event.target) && !navLinks.contains(event.target)) closeNav();
});

/* ================= canvas particle background ================= */

const canvas = $('#bg');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;
const dpr = Math.min(devicePixelRatio || 1, 2);
function resizeCanvas() {
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const mouse = { x: W / 2, y: H / 2 };
window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

const PETAL_COLORS = ['#ff8fc7', '#ffb3d9', '#ff5fa8', '#ffc2dd', '#e0aaff'];

let particles = [];

function randPetal(x, y) {
  return { kind: 'petal', x, y, vx: rand(-0.4, 0.4), vy: rand(0.1, 0.6), rot: rand(0, Math.PI * 2), vr: rand(-0.01, 0.01), phase: rand(0, 6.28), size: rand(0.12, 0.2), color: PETAL_COLORS[randi(0, 4)], ttl: rand(5, 10), born: 0 };
}
function randStar(x, y) {
  return { kind: 'star', x, y, vx: rand(-0.1, 0.1), vy: rand(0.05, 0.3), rot: 0, vr: 0, phase: 0, size: rand(1, 2.5), color: '#ffffff', ttl: 6 + Math.random() * 4, born: 0 };
}
function randSparkle(x, y) {
  return { kind: 'sparkle', x, y, vx: rand(-0.2, 0.2), vy: rand(0.2, 0.8), rot: 0, vr: rand(-0.01, 0.01), phase: 0, size: rand(4, 8), color: '#ffd6e8', ttl: 2 + Math.random() * 2, born: 0 };
}
function spawnBokeh() {
  const x = rand(0, W), y = rand(0, H), r = rand(40, 90);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(255,159,199,0.22)');
  g.addColorStop(1, 'rgba(255,159,199,0)');
  return { kind: 'bokeh', x, y, vx: rand(-0.1, 0.1), vy: rand(0.1, 0.4), rot: 0, vr: 0, phase: 0, r, g, ttl: 10 + Math.random() * 6, born: 0 };
}

for (let i = 0; i < 14; i++) { const p = randPetal(rand(0, W), rand(0, H)); p.ttl = 0; p.born = performance.now(); particles.push(p); }
for (let i = 0; i < 10; i++) { const p = randStar(rand(0, W), rand(0, H)); p.ttl = 0; p.born = performance.now(); particles.push(p); }
for (let i = 0; i < 4; i++) { const p = randSparkle(rand(0, W), rand(0, H)); p.ttl = 0; p.born = performance.now(); particles.push(p); }
for (let i = 0; i < 3; i++) { const p = spawnBokeh(); p.ttl = 0; p.born = performance.now(); particles.push(p); }

function drawPetal(p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(p.size, p.size);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(10, -4, 16, -16, 0, -34);
  ctx.bezierCurveTo(-16, -16, -10, -4, 0, 0);
  ctx.closePath();
  ctx.fillStyle = p.color;
  ctx.fill();
  ctx.restore();
}
function drawStar(p) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size * 2, 0, Math.PI * 2);
  ctx.fillStyle = p.color;
  ctx.fill();
}
function drawSparkle(p) {
  const s = p.size * 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - s);
  ctx.quadraticCurveTo(p.x, p.y, p.x + s, p.y);
  ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + s);
  ctx.quadraticCurveTo(p.x, p.y, p.x - s, p.y);
  ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - s);
  ctx.closePath();
  ctx.fillStyle = p.color;
  ctx.fill();
}

let lastTime = performance.now();
let backgroundFrame = 0;
function frame() {
  if (document.hidden || reducedMotion.matches) { backgroundFrame = 0; return; }
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  for (const p of particles) {
    p.phase += dt * 1.5;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.y < -20) { p.y = H + 20; p.x = rand(0, W); }
    if (p.x < -20) { p.x = W + 20; }
    if (p.x > W + 20) { p.x = -20; }
    if (p.y > H + 20) { p.y = -20; }
  }
  for (const p of particles) {
    const dx = p.x - mouse.x, dy = p.y - mouse.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 140) {
      const f = (140 - d) / 140;
      p.x += (dx / d) * f * 1.5;
      p.y += (dy / d) * f * 1.5;
    }
  }

  ctx.clearRect(0, 0, W, H);
  for (const p of particles) {
    const age = (now - p.born) / 1000;
    let a = 1;
    if (p.ttl) a = Math.max(0, 1 - (age / p.ttl));
    if (a <= 0) continue;
    ctx.save();
    ctx.globalAlpha = a;
    if (p.kind === 'petal') drawPetal(p);
    else if (p.kind === 'star') drawStar(p);
    else if (p.kind === 'sparkle') drawSparkle(p);
    else if (p.kind === 'bokeh') {
      ctx.fillStyle = p.g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  backgroundFrame = requestAnimationFrame(frame);
}
if (!reducedMotion.matches) backgroundFrame = requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && backgroundFrame) {
    cancelAnimationFrame(backgroundFrame);
    backgroundFrame = 0;
  }
  else if (!document.hidden && !reducedMotion.matches && !backgroundFrame) {
    lastTime = performance.now();
    backgroundFrame = requestAnimationFrame(frame);
  }
});
reducedMotion.addEventListener?.('change', () => {
  if (reducedMotion.matches && backgroundFrame) {
    cancelAnimationFrame(backgroundFrame);
    backgroundFrame = 0;
    ctx.clearRect(0, 0, W, H);
  } else if (!reducedMotion.matches && !document.hidden && !backgroundFrame) {
    lastTime = performance.now();
    backgroundFrame = requestAnimationFrame(frame);
  }
});
})();
