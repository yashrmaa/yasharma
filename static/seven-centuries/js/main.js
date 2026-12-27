// main.js: place and year switching, story panel, evidence cards, trend charts, two films and page controls.
{
const P = DATA, ORDER = ['india', 'london', 'manhattan', 'lagos'], me = View.me, body = document.body;
const LEVELS = { past: [['My best guess', '#ff4d7d', 'Invented to fill a gap, using what was normal nearby.'], ['Reasoned', '#ff8a2a', 'Worked out from digs, similar places and later evidence.'], ['Recorded', '#ffc928', 'Someone wrote it down, drew it or measured it then.'], ['Still standing', '#4ea1ff', 'You can go and touch it, or its remains.']],
  future: [['My guess', '#ff8fa3', 'No data behind it. One reasonable idea out of many.'], ['Trend line', '#ffb35c', 'A measured line, carried forward.'], ['On the plans', '#ffe26b', 'Someone official has drawn it. Plans slip.'], ['Under way', '#8fd0ff', 'Already built, or already happening.']] }, LV = () => LEVELS[scene().era];
let cur = { place: 'india', i: 0, s: 0 }, busy = false, asked = 0, film = null, touched = 0, glide = null, T = 0;
const scene = () => P[cur.place].scenes[cur.i], spot = () => scene().spots[cur.s], wait = ms => new Promise(r => setTimeout(r, ms)), on = (id, f) => $(id).onclick = f;

// the wider history around the scene you are standing in
const theme = () => body.classList.toggle('future', scene().era == 'future' && !body.classList.contains('intro')), narrow = () => innerWidth < 1000;
function story(v) { $('story').hidden = !v; press('bstory', v); if (!v) return; $('story').scrollTop = 0; if (narrow()) { card(null); $('say').hidden = true; } const d = scene(), t = d.story, li = a => a.map(x => `<li>${x}</li>`).join('');
  $('shead').textContent = t.head; $('sbody').innerHTML = t.text.map(x => `<p>${x}</p>`).join(''); $('stime').innerHTML = (t.time || t.between).map(([y, x]) => `<li${y[0] == '*' ? ' class="now"' : ''}><b>${y.replace('*', '')}</b><span>${x}</span></li>`).join(''); $('sworld').innerHTML = li(t.world || []); $('snext').textContent = t.next || ''; $('slines').innerHTML = (d.lines || []).map(l => chart(l, d.year)).join(''); }
// one trend line: solid for the past, dashed for the forecast, a band for the range, a marker for the year on screen
function chart(l, year) {
  const W = 370, H = 170, x0 = 1900, x1 = 2150, L = 8, R = 8, T = 22, B = 24, all = [...l.past, ...l.mid, ...(l.lo || []), ...(l.hi || [])].map(q => q[1]), a = Math.min(0, ...all), b = Math.max(...all) * 1.08;
  const X = v => L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => H - B - (v - a) / (b - a) * (H - T - B), P = q => q.map(([u, v]) => X(u).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
  const at = (q, y) => { for (let i = 1; i < q.length; i++) if (y <= q[i][0] && y >= q[i - 1][0]) return q[i - 1][1] + (q[i][1] - q[i - 1][1]) * (y - q[i - 1][0]) / (q[i][0] - q[i - 1][0]); return null; }, v = at(l.mid, year), f = n => (Math.abs(n) >= 10 ? n.toFixed(0) : n.toFixed(Math.abs(n) >= 3 ? 1 : 2)) + (l.u == 'm' && /opulation/.test(l.t) ? ' million' : l.u == 'bn' ? ' billion' : l.u == 'm' ? ' m' : ' ' + l.u);
  const lo = l.lo && at(l.lo, year), hi = l.hi && at(l.hi, year), mx = X(year), txt = v === null ? 'The line stops before ' + year : (year + ': about ' + f(v) + (lo != null && hi != null ? ' (' + f(lo) + ' to ' + f(hi) + ')' : ''));
  return `<figure><figcaption><b>${l.t}</b><span>${txt}</span></figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${l.t}. ${txt}">` + [1900, 1950, 2000, 2060, 2100, 2150].map(y => `<text x="${X(y)}" y="${H - 6}" text-anchor="${y == 1900 ? 'start' : y == 2150 ? 'end' : 'middle'}">${y}</text>`).join('') + `<line class="ax" x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}"/>` + (l.lo ? `<polygon points="${P(l.lo)} ${P([...l.hi].reverse())}"/>` : '') + `<polyline class="pa" points="${P(l.past)}"/><polyline class="fu" points="${P(l.mid)}"/><line class="now" x1="${mx}" x2="${mx}" y1="${T - 8}" y2="${H - B}"/>` + (v === null ? '' : `<circle cx="${mx}" cy="${Y(v)}" r="5"/>`) + `</svg><p>${l.note}${l.guess ? ' ' + l.guess : ''}</p></figure>`;
}

async function go(place, i, s = 0, o = {}) {
  const turn = ++asked; while (busy) { await wait(40); if (turn != asked) return; } // the latest choice waits its turn
  busy = true; const y0 = View.cur ? scene().year : 1400, d = P[place].scenes[i], q = d.spots[s]; card(null); $('say').hidden = true; story(false); glide = null;
  const same = !o.soft && !o.film && View.cur && place == cur.place && d.era == 'future' && scene().era == 'future' && !body.classList.contains('intro'); if (same) o = { ...o, soft: 1, keep: 1 };
  if (!o.soft) { $('veil').classList.add('on'); $('vplace').textContent = d.at; }
  const ready = View.show(q, o.keep ? { T: 1.6 } : { yaw: q.yaw, pitch: q.pitch, T: o.soft ? 1.6 : .01 }); let err = null; ready.catch(e => { err = e; });
  if (!o.soft) { const n = View.still ? 1 : 12; for (let k = 0; k <= n; k++) { $('vyear').textContent = Math.round(y0 + (d.year - y0) * k / n); await wait(45); } }
  try { await ready; } catch { } if (err) { $('vyear').textContent = 'Lost'; $('vplace').textContent = 'That picture did not load. Check your connection and try again.'; $('veil').classList.add('on'); busy = false; await wait(2600); $('veil').classList.remove('on'); return; }
  cur = { place, i, s }; if (!o.keep) me.fov = 72; ui(); story(!film && (!o.soft || !!o.keep)); sound.set(d.audio || {}); await wait(60); $('veil').classList.remove('on'); busy = false; if (o.hash !== false) history.replaceState?.(null, '', '#' + place + '-' + d.year); near();
}
async function step(n, yaw) { if (busy) return; busy = true; card(null); $('say').hidden = true; const q = scene().spots[n]; try { await View.show(q, { step: 1, dir: yaw, T: 1.2 }); cur.s = n; pins(); $('spot').textContent = q.name; } finally { busy = false; } }
// fetch what the visitor is likely to open next
function near() { const d = scene(); const l = d.spots.filter((_, k) => k != cur.s); if (View.big) for (const s of l) for (const f of View.file(s)) f && View.load(f).catch(() => { }); }

function pins() {
  const q = spot(), box = $('pins'), L = []; box.replaceChildren();
  const add = (yaw, pitch, cls, label, fn, col) => { const b = document.createElement('button'); b.className = 'pin ' + cls; if (col) b.style.setProperty('--c', col); const s = document.createElement('span'); s.textContent = label; b.append(s); b.onclick = fn; box.append(b); L.push({ yaw, pitch, b, on: () => !film && !body.classList.contains('intro') }); };
  q.pins.forEach(([y, p, k]) => { const c = scene().poi[k]; add(y, p, '', c[1], () => card(c), LV()[c[0]][1]); }); (q.say || []).forEach(([y, p, n, text, src]) => add(y, p, 'who', n, () => speak(n, text, src)));
  (q.go || []).forEach(([y, p, n]) => add(y, p, 'walk', 'Walk to ' + scene().spots[n].name, () => step(n, y))); View.pins = L;
}
function card(c) { $('card').hidden = !c; if (!c) return; if (narrow()) story(false); $('say').hidden = true; const [lv, title, text, how, odds] = c; $('oddsbox').hidden = odds === undefined; if (odds !== undefined) { $('codds').textContent = odds + '%'; $('cbar').style.width = odds + '%'; $('cq').textContent = /^What is missing/.test(title) ? 'My odds that I missed something big' : 'My odds that this is roughly right'; } $('chq').textContent = scene().era == 'past' ? 'How we know.' : 'Why I think so.'; $('ctitle').textContent = title; $('ctext').textContent = text; $('chow').textContent = how; $('clv').textContent = LV()[lv][0]; $('clv').style.setProperty('--c', LV()[lv][1]); }
function speak(n, text, src) { card(null); if (narrow()) story(false); $('say').hidden = false; $('sname').textContent = n; $('stext').textContent = text; $('ssrc').textContent = src ? 'Real words. ' + src : 'Imagined line, built on what we know.'; }

function ui() {
  const p = P[cur.place], d = scene(); theme(); $('where').textContent = d.at; $('when').textContent = d.label; $('ttl').textContent = d.title; $('spot').textContent = spot().name;
  $('places').innerHTML = ORDER.map(k => `<button data-p="${k}" aria-pressed="${k == cur.place}">${P[k].name}</button>`).join(''); $('years').innerHTML = p.scenes.map((s, i) => `<button data-i="${i}" aria-pressed="${i == cur.i}" class="${s.era}">${s.year}</button>`).join('');
  const n = [0, 0, 0, 0]; d.poi.forEach(q => n[q[0]]++); $('bar').innerHTML = [3, 2, 1, 0].filter(i => n[i]).map(i => `<i style="flex:${n[i]};background:${LV()[i][1]}">${n[i]}</i>`).join(''); $('levels').innerHTML = [3, 2, 1, 0].map(i => `<li style="--c:${LV()[i][1]}"><b>${LV()[i][0]}</b> ${LV()[i][2]}</li>`).join('');
  const rows = l => l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('line').textContent = d.line; $('life').innerHTML = rows(d.life); $('myth').innerHTML = rows(d.myth); $('liberty').textContent = d.liberty;
  $('list').innerHTML = d.poi.map((q, i) => `<button data-k="${i}" style="--c:${LV()[q[0]][1]}">${q[1]}</button>`).join(''); $('src').innerHTML = d.src.map(([a, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${a}</a></li>`).join(''); pins();
}
on('places', e => { const b = e.target.closest('button'); if (b) { stop(); go(b.dataset.p, near2(b.dataset.p, scene().year)); } }); on('years', e => { const b = e.target.closest('button'); if (b) { stop(); if (+b.dataset.i != cur.i) go(cur.place, +b.dataset.i); } });
on('list', async e => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k, S = scene().spots; let n = [cur.s, ...S.keys()].find(j => S[j].pins.some(q => q[2] == k)); if (innerWidth < 900) notes(false); if (n !== undefined) { if (n != cur.s) await step(n); const [y, p] = S[n].pins.find(q => q[2] == k); face(y, p); } card(scene().poi[k]); });
function near2(k, y) { let n = 0; P[k].scenes.forEach((s, i) => { if (Math.abs(s.year - y) < Math.abs(P[k].scenes[n].year - y)) n = i; }); return n; }
function face(y, p) { const d = ((y - me.yaw) % 360 + 540) % 360 - 180; glide = { y0: me.yaw, y1: me.yaw + d, p0: me.pitch, p1: innerWidth < innerHeight ? p - 13 : p * .6, k: 0 }; if (View.still) { me.yaw = glide.y1; me.pitch = glide.p1; glide = null; } }
const notes = v => { if (v && narrow()) story(false); $('notes').hidden = !v; press('bnotes', v); }; on('bnotes', () => notes($('notes').hidden)); on('nx', () => notes(false)); on('cx', () => card(null)); on('sx', () => { $('say').hidden = true; });
on('bstory', () => story($('story').hidden)); on('tx', () => story(false)); on('bfilm', () => film ? stop() : play()); on('bsound', () => sound.toggle()); on('bhome', () => { stop(); intro(true); });
$('ages').lastElementChild.innerHTML = AGES.map(([c, t, x]) => `<article><b>${c}</b><h3>${t}</h3><p>${x}</p></article>`).join('');
const tiles = (k, e) => P[k].scenes.map((s, i) => s.era != e ? '' : `<button data-p="${k}" data-i="${i}"><img src="img/${s.img}.webp" width="640" height="400" alt="${s.title}" loading="lazy"><b>${s.label}</b><span>${s.story.head}</span></button>`).join('');
$('grid').innerHTML = ORDER.map(k => `<section><h2>${P[k].name}</h2><p>${P[k].blurb}</p>${['past', 'future'].map(e => tiles(k, e) && `<h3>${e == 'past' ? 'As it was' : 'As it might be'}</h3><div>${tiles(k, e)}</div>`).join('')}</section>`).join('');
function intro(v) { body.classList.toggle('intro', v); theme(); $('intro').hidden = !v; $('intro').scrollTop = 0; }
on('grid', async e => { const b = e.target.closest('button'); if (!b) return; $('vplace').textContent = P[b.dataset.p].name; intro(false); sound.start(); await go(b.dataset.p, +b.dataset.i); hint(); }); for (const [id, e] of [['film0', 'past'], ['film1', 'future']]) on(id, async () => { intro(false); sound.start(); await play(e); });
let hinted = 0; function hint() { if (hinted++ || film) return; $('hint').hidden = false; setTimeout(() => { $('hint').hidden = true; }, 7000); }

// guided film: slow camera moves inside the same pictures you can look around in
async function play(era) {
  const whole = era; era = era || scene().era;
  $('hint').hidden = true; notes(false); story(false); card(null); $('say').hidden = true; press('bfilm', true); $('bfilm').textContent = 'Stop film'; body.classList.add('filming'); const f = film = {}; const all = ORDER.flatMap(k => P[k].scenes.map((s, n) => [k, n, s.era])).filter(q => q[2] == era); let at = whole ? 0 : all.findIndex(q => q[0] == cur.place && q[1] == cur.i);
  for (; at < all.length && film === f; at++) { const [k, n] = all[at], d = P[k].scenes[n]; for (let j = 0; j < d.film.length && film === f; j++) { const h = d.film[j], q = d.spots[h[0]]; $('cap').hidden = true;
    if (j == 0 && !(View.cur && k == cur.place && n == cur.i)) { while (busy) await wait(50); await go(k, n, h[0], { film: 1 }); } if (film !== f) return; f.shot = null; try { await View.show(q, { yaw: h[1], pitch: h[2], T: 1.3 }); } catch { break; } cur = { place: k, i: n, s: h[0] }; me.fov = h[3];
    if (film !== f) return; $('cap').textContent = h[7]; theme(); $('cap').hidden = false; f.shot = h; f.k = 0; f.D = Math.max(6.5, h[7].length * .075); while (film === f && f.k < 1) await wait(80); } }
  if (film === f) { stop(); intro(true); }
}
function stop() { if (!film) return; film = null; press('bfilm', false); $('bfilm').textContent = 'Play film'; body.classList.remove('filming'); $('cap').hidden = true; me.fov = 72; if (View.cur) ui(); }

const keys = {}, drag = {}; let zoom = 0;
View.onframe(dt => { T += dt; if (film) { const h = film.shot; if (h) { film.k = Math.min(1, film.k + dt / film.D); const k = View.still ? .5 : film.k, e = k * k * (3 - 2 * k) * .5 + k * .5; me.yaw = h[1] + (h[4] - h[1]) * e; me.pitch = h[2] + (h[5] - h[2]) * e; me.fov = h[3] + (h[6] - h[3]) * e; } return; }
  if (body.classList.contains('intro')) { if (!View.still) me.yaw += dt * 1.1; return; }
  if (glide) { glide.k = Math.min(1, glide.k + dt / .9); const e = 1 - (1 - glide.k) ** 3; me.yaw = glide.y0 + (glide.y1 - glide.y0) * e; me.pitch = glide.p0 + (glide.p1 - glide.p0) * e; if (glide.k >= 1) glide = null; return; }
  const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0); if (kx || ky) { me.vy += (kx * 62 - me.vy) * Math.min(1, dt * 7); me.vp += (ky * 42 - me.vp) * Math.min(1, dt * 7); }
  if (!drag.id) { me.yaw += me.vy * dt; me.pitch += me.vp * dt; const k = Math.exp(-dt * 4.2); me.vy *= k; me.vp *= k; } });
{ const el = View.cv, pt = new Map(); let gap = 0; el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); drag.id = 1; me.vy = me.vp = 0; glide = null; $('hint').hidden = true; if (film) stop(); });
  el.addEventListener('pointermove', e => { const a = pt.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size == 2) { const [p, q] = [...pt.values()], g = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap) me.fov = Math.max(42, Math.min(88, me.fov * gap / g)); gap = g; return; } const k = me.fov / Math.max(innerWidth, 700); me.yaw -= dx * k; me.pitch += dy * k; const n = performance.now(), dt = Math.max(8, n - touched) / 1000; touched = n; me.vy = me.vy * .6 - dx * k / dt * .4; me.vp = me.vp * .6 + dy * k / dt * .4; });
  const up = e => { pt.delete(e.pointerId); gap = 0; if (!pt.size) { drag.id = 0; if (performance.now() - touched > 90) me.vy = me.vp = 0; me.vy = Math.max(-160, Math.min(160, me.vy)); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); if (!film) me.fov = Math.max(42, Math.min(88, me.fov * Math.exp(e.deltaY * .0012))); }, { passive: false }); }
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code == 'Escape') { if (film) stop(); else if (!$('card').hidden || !$('say').hidden) { card(null); $('say').hidden = true; } else if (!$('notes').hidden) notes(false); else story(false); return; } if (body.classList.contains('intro') || $('notes').contains(e.target) || $('story').contains(e.target)) return; if (/^(Arrow|Key[WASD])/.test(e.code)) { keys[e.code] = 1; e.preventDefault(); $('hint').hidden = true; glide = null; if (film) stop(); } }); addEventListener('keyup', e => { delete keys[e.code]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
const parse = () => { const m = location.hash.slice(1).match(/^(\w+)-(\d+)$/); if (m && /^(chittor|mumbai)$/.test(m[1])) m[1] = 'india'; const i = m && P[m[1]] ? P[m[1]].scenes.findIndex(s => s.year == m[2]) : -1; return i < 0 ? null : [m[1], i]; };
addEventListener('hashchange', () => { const a = parse(); if (a && !(a[0] == cur.place && a[1] == cur.i && !body.classList.contains('intro'))) { stop(); intro(false); go(...a); } });
window.APP = { go, step, play, stop, get cur() { return cur; }, get film() { return film; }, get busy() { return busy; } };
const a = parse(), first = a || ['london', 1]; body.style.setProperty('--first', `url(../img/${P[first[0]].scenes[first[1]].img}.webp)`); // small preview until the big picture is ready
const shown = () => View.cur && body.classList.add('ready');
if (a) { intro(false); go(...a).then(() => { shown(); hint(); }); } else { intro(true); go('london', 1, 0, { soft: 1, hash: false }).then(shown); }
}
