(() => {
'use strict';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));

/* ================= SVG art ================= */

function capySvg() {
  return `<svg class="art" viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg">
  <g class="c-tail"><ellipse cx="188" cy="186" rx="16" ry="9" transform="rotate(24 188 186)" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/></g>
  <g class="c-leg c-leg1"><rect x="64" y="166" width="18" height="34" rx="9" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/></g>
  <g class="c-leg c-leg2"><rect x="100" y="166" width="18" height="34" rx="9" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/></g>
  <g class="c-leg c-leg3"><rect x="138" y="170" width="18" height="32" rx="9" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/></g>
  <g class="c-leg c-leg4"><rect x="176" y="170" width="18" height="32" rx="9" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/></g>
  <g class="c-body"><ellipse cx="120" cy="148" rx="78" ry="48" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/><ellipse cx="120" cy="166" rx="44" ry="26" fill="#f3d9b8" opacity="0.9"/></g>
  <g class="c-head">
    <circle cx="62" cy="88" r="40" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/>
    <ellipse cx="26" cy="50" rx="12" ry="8" transform="rotate(-16 26 50)" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/>
    <ellipse cx="98" cy="44" rx="10" ry="7" transform="rotate(14 98 44)" fill="#e3b27e" stroke="#b07a4e" stroke-width="2"/>
  </g>
  <g class="c-snout">
    <ellipse cx="24" cy="110" rx="20" ry="26" fill="#f7e3c8" stroke="#d9b98c" stroke-width="1.5"/>
    <ellipse cx="12" cy="104" rx="5" ry="7" fill="#e78ba0"/>
    <circle cx="42" cy="76" r="6" fill="#fff"/><circle cx="42" cy="79" r="3" fill="#3a2a20"/>
    <circle cx="62" cy="80" r="6" fill="#fff"/><circle cx="62" cy="83" r="3" fill="#3a2a20"/>
    <line x1="10" y1="100" x2="0" y2="94" stroke="#c9a27a" stroke-width="2" stroke-linecap="round"/>
    <line x1="34" y1="100" x2="44" y2="92" stroke="#c9a27a" stroke-width="2" stroke-linecap="round"/>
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
  return `<svg class="art" viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg">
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
  return `<svg class="art" viewBox="0 0 140 160" xmlns="http://www.w3.org/2000/svg">
  <path d="M70 160 C68 118 72 88 70 56" fill="none" stroke="#5fae6a" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="52" cy="118" rx="10" ry="16" transform="rotate(-26 52 118)" fill="#7cc47f"/>
  <ellipse cx="90" cy="108" rx="9" ry="14" transform="rotate(24 90 108)" fill="#7cc47f"/>
  <g class="p-blobs">${cs}</g>
</svg>`;
}

function heartSvg(size) {
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="currentColor"/></svg>`;
}

function giftSvg(size) {
  return `<svg class="gift-art" width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
  <polygon points="4,8 12,2 20,8" fill="#ff8fc0" stroke="#e0448a" stroke-width="1.5" stroke-linejoin="round"/>
  <rect x="4" y="8" width="16" height="12" rx="2" fill="#ff5fa8" stroke="#e0448a" stroke-width="1.5"/>
  <line x1="12" y1="8" x2="12" y2="20" stroke="#fff" stroke-width="2"/>
</svg>`;
}

function fillLikeIcon(el) {
  const kind = el.dataset.like;
  if (kind === 'capybara') el.innerHTML = capySvg();
  else if (kind === 'tulip') el.innerHTML = tulipSvg();
  else if (kind === 'peony') el.innerHTML = peonySvg();
  else el.innerHTML = heartSvg(72);
}

/* ================= build hero stage art ================= */

function addStageItem(svgHtml, left, top, size) {
  const d = document.createElement('div');
  d.className = 'stage-item';
  d.style.left = left;
  d.style.top = top;
  d.style.width = size + 'px';
  d.innerHTML = svgHtml;
  $('#stage').appendChild(d);
}

const stagePlan = [
  [capySvg(), '8%', '16%', 110],
  [capySvg(), '86%', '14%', 92],
  [tulipSvg(), '30%', '70%', 92],
  [peonySvg(), '58%', '66%', 104],
  [tulipSvg(), '16%', '54%', 84],
  [peonySvg(), '80%', '52%', 84]
];
stagePlan.forEach(([html, l, t, s]) => addStageItem(html, l, t, s));

/* ================= build garden items ================= */

function makeItem(id, kind) {
  const wrap = document.createElement('div');
  wrap.className = 'g-item treasure';
  wrap.dataset.id = id;
  wrap.dataset.kind = kind;
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'button');
  if (kind === 'cap') {
    wrap.innerHTML = capySvg();
  } else {
    const bud = document.createElement('div');
    bud.className = 'bud-wrap';
    bud.innerHTML = kind === 'tulip' ? tulipSvg() : peonySvg();
    wrap.appendChild(bud);
  }
  return wrap;
}

['t1', 't2', 't3'].forEach((id) => $('#gardenRow').appendChild(makeItem(id, 'tulip')));
['p1', 'p2', 'p3'].forEach((id) => $('#gardenRow').appendChild(makeItem(id, 'peony')));
['c1', 'c2'].forEach((id) => $('#capyRow').appendChild(makeItem(id, 'cap')));

/* collect info */
function updateCollectInfo() {
  const n = document.querySelectorAll('.g-item.collected').length;
  const countEl = $('#collectCount');
  if (countEl) countEl.textContent = n;
  const badge = $('#bouquetBadge b');
  if (badge) badge.textContent = n;
}

let bouquetFinished = false;

/* Click flowers to have the garden capybara collect them. */
$$('.g-item').forEach((wrap) => {
  wrap.addEventListener('click', () => {
    if (wrap.classList.contains('collected')) return;
    if (wrap.dataset.kind === 'cap') {
      wrap.classList.add('hop');
      setTimeout(() => wrap.classList.remove('hop'), 700);
    }
    wrap.classList.add('collected');
    updateCollectInfo();
    const r = wrap.getBoundingClientRect();
    const capy = $('#bouquetCapy');
    if (wrap.dataset.kind !== 'cap' && capy) {
      const flower = document.createElement('span');
      flower.className = 'picked-flower';
      flower.innerHTML = wrap.dataset.kind === 'tulip' ? tulipSvg() : peonySvg();
      flower.setAttribute('aria-hidden', 'true');
      $('#bouquetGift .bouquet-flowers').appendChild(flower);
      const box = capy.getBoundingClientRect();
      const startX = r.left + r.width / 2, startY = r.top + r.height / 2;
      flower.style.setProperty('--from-x', (startX - (box.left + box.width / 2)) + 'px');
      flower.style.setProperty('--from-y', (startY - (box.top + box.height / 2)) + 'px');
      flower.classList.add('flower-fly-in');
      flower.addEventListener('animationend', () => flower.classList.remove('flower-fly-in'), { once: true });
    }
    spawnHearts(r.left + r.width / 2, r.top + r.height / 2, 5);
    if (document.querySelectorAll('.g-item:not([data-kind="cap"]).collected').length === 6 && !bouquetFinished) {
      bouquetFinished = true;
      setTimeout(showBouquet, 650);
    }
  });
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      wrap.click();
    }
  });
});

function showBouquet() {
  const finale = $('#bouquetFinale');
  if (!finale) return;
  finale.classList.add('show');
  finale.setAttribute('aria-hidden', 'false');
  const r = finale.getBoundingClientRect();
  spawnHearts(r.left + r.width / 2, r.top + r.height / 2, 24);
  spawnGifts(r.left + r.width / 2, r.top + r.height / 2, 10);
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

/* gift burst helper (for capybaras given to coco) */
function spawnGifts(x, y, n) {
  for (let i = 0; i < n; i++) {
    const g = document.createElement('div');
    g.className = 'gift-fly';
    g.innerHTML = giftSvg(randi(18, 30));
    g.style.left = x + 'px';
    g.style.top = y + 'px';
    g.style.setProperty('--dx', (Math.random() - 0.5) * 160 + 'px');
    g.style.setProperty('--dy', (-30 - Math.random() * 80) + 'px');
    document.body.appendChild(g);
    g.addEventListener('animationend', () => g.remove());
  }
}

const wishBtn = $('#wishBtn');
if (wishBtn) {
  wishBtn.addEventListener('click', () => {
    const r = wishBtn.getBoundingClientRect();
    spawnHearts(r.left + r.width / 2, r.top + r.height / 2, 14);
    if (!wishBtn.dataset.wished) {
      wishBtn.dataset.wished = '1';
      wishBtn.textContent = 'Wish received 💗';
    }
  });
}

/* like icons */
$$('[data-like]').forEach(fillLikeIcon);

/* countdown */
const target = new Date();
target.setDate(target.getDate() + 1);
target.setHours(0, 0, 0, 0);
function pad(n) { return n < 10 ? '0' + n : n; }
function updateCountdown() {
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  const cSec = $('#countdown');
  if (diff <= 0) {
    if (cSec) cSec.classList.add('passed');
    ['cntDays', 'cntHours', 'cntMins', 'cntSecs'].forEach((id) => { const el = $('#' + id); if (el) el.textContent = '00'; });
    return;
  }
  if (cSec) cSec.classList.remove('passed');
  const s = Math.floor(diff / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const elD = $('#cntDays'), elH = $('#cntHours'), elM = $('#cntMins'), elS = $('#cntSecs');
  if (elD) elD.textContent = d;
  if (elH) elH.textContent = pad(h);
  if (elM) elM.textContent = pad(m);
  if (elS) elS.textContent = pad(sec);
}
setInterval(updateCountdown, 1000);
updateCountdown();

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
  $$('.nav-links a').forEach((a) => {
    const id = a.getAttribute('href');
    if (!id || id.charAt(0) !== '#') return;
    const el = document.getElementById(id.slice(1));
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    a.classList.toggle('active', top <= probe);
  });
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
$$('[data-reveal]').forEach((el) => {
  // reveal immediately if already in view (helps first paint)
  const r = el.getBoundingClientRect();
  if (r.top < window.innerHeight) {
    el.classList.add('in');
  } else {
    revealIO.observe(el);
  }
});

/* tilt on like cards */
$$('[data-tilt]').forEach((el) => {
  el.addEventListener('mousemove', (e) => {
    const r = el.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * 100;
    const my = ((e.clientY - r.top) / r.height) * 100;
    const rx = ((e.clientY + r.top) / r.height - 0.5) * -8;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 8;
    el.style.setProperty('--rx', rx + 'deg');
    el.style.setProperty('--ry', ry + 'deg');
    el.style.setProperty('--mx', mx + '%');
    el.style.setProperty('--my', my + '%');
  });
  el.addEventListener('mouseleave', () => {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  });
});

/* like cards: clickable -> hearts burst; keyboard accessible */
$$('.like').forEach((el) => {
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  const h3 = el.querySelector('h3');
  el.setAttribute('aria-label', h3 ? h3.textContent : 'like');
  el.addEventListener('click', () => {
    const r = el.getBoundingClientRect();
    spawnHearts(r.left + r.width / 2, r.top + r.height / 2, 8);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      el.click();
    }
  });
});

/* magnetic buttons/links */
$$('[data-magnetic]').forEach((el) => {
  el.addEventListener('mousemove', (e) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) / r.width;
    const y = (e.clientY - r.top - r.height / 2) / r.height;
    el.style.transform = 'translate(' + (x * 14) + 'px, ' + (y * 14) + 'px)';
  });
  el.addEventListener('mouseleave', () => {
    el.style.transform = '';
  });
});

/* custom cursor */
const dot = $('#cursorDot');
const ring = $('#cursorRing');
let mx = innerWidth / 2, my = innerHeight / 2;
let rx = mx, ry = my;
window.addEventListener('mousemove', (e) => {
  mx = e.clientX;
  my = e.clientY;
});
(function loopCursor() {
  rx += (mx - rx) * 0.18;
  ry += (my - ry) * 0.18;
  dot.style.transform = 'translate(' + mx + 'px, ' + my + 'px) translate(-50%,-50%)';
  ring.style.transform = 'translate(' + rx + 'px, ' + ry + 'px) translate(-50%,-50%)';
  requestAnimationFrame(loopCursor);
})();

/* hero stage parallax */
const stage = $('#stage');
window.addEventListener('mousemove', (e) => {
  if (!stage) return;
  const dx = (e.clientX - innerWidth / 2) / innerWidth;
  const dy = (e.clientY - innerHeight / 2) / innerHeight;
  stage.style.transform = 'translate(' + (dx * 40) + 'px, ' + (dy * 25) + 'px)';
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
  return { kind: 'petal', x, y, vx: rand(-0.4, 0.4), vy: rand(0.1, 0.6), rot: rand(0, Math.PI * 2), vr: rand(-0.01, 0.01), phase: rand(0, 6.28), size: rand(4, 9), color: PETAL_COLORS[randi(0, 4)], ttl: rand(5, 10), born: 0 };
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

for (let i = 0; i < 26; i++) { const p = randPetal(rand(0, W), rand(0, H)); p.born = performance.now(); particles.push(p); }
for (let i = 0; i < 36; i++) { const p = randStar(rand(0, W), rand(0, H)); p.born = performance.now(); particles.push(p); }
for (let i = 0; i < 14; i++) { const p = randSparkle(rand(0, W), rand(0, H)); p.born = performance.now(); particles.push(p); }
for (let i = 0; i < 5; i++) { const p = spawnBokeh(); p.born = performance.now(); particles.push(p); }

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
function frame() {
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  for (const p of particles) {
    p.phase += dt * 1.5;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.y < -20) { p.y = W + 20; p.x = rand(0, W); }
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
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* click burst on the background canvas */
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  for (let i = 0; i < 26; i++) {
    const p = randPetal(x, y);
    const r = rand(0, Math.PI * 2);
    const sp = rand(1, 3.5);
    p.vx = Math.cos(r) * sp;
    p.vy = Math.sin(r) * sp;
    if (Math.random() < 0.5) p.kind = 'sparkle';
    p.born = performance.now();
    particles.push(p);
  }
  for (let i = 0; i < 10; i++) {
    const p = randSparkle(x, y);
    const r = rand(0, Math.PI * 2);
    const sp = rand(0.5, 2.5);
    p.vx = Math.cos(r) * sp;
    p.vy = Math.sin(r) * sp - 1;
    p.born = performance.now();
    particles.push(p);
  }
});

updateCollectInfo();
})();
