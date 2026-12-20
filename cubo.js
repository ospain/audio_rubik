const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Modelo del cubo ----------
   Cada pieza guarda su sitio original (home), su posición (p) y su orientación (m, matriz 3x3 de enteros).
   Ejes: x hacia la derecha, y hacia arriba, z hacia quien mira. */
const AXES = { x: 0, y: 1, z: 2 };
// letra: [eje, capas que mueve, sentido visto desde el lado positivo del eje]
const TURNS = {
  R: ['x', [1], -1], L: ['x', [-1], 1], U: ['y', [1], -1], D: ['y', [-1], 1], F: ['z', [1], -1], B: ['z', [-1], 1],
  M: ['x', [0], 1], E: ['y', [0], 1], S: ['z', [0], -1],
  r: ['x', [0, 1], -1], l: ['x', [-1, 0], 1], u: ['y', [0, 1], -1], d: ['y', [-1, 0], 1], f: ['z', [0, 1], -1], b: ['z', [-1, 0], 1],
  x: ['x', [-1, 0, 1], -1], y: ['y', [-1, 0, 1], -1], z: ['z', [-1, 0, 1], -1],
};
function readMove(m) {
  const [axis, layers, dir] = TURNS[m[0]];
  return { axis: AXES[axis], layers, quarters: dir * (m.endsWith('2') ? 2 : m.endsWith("'") ? -1 : 1) };
}
function newCube() {
  const cube = [];
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++)
    if (x || y || z) cube.push({ home: [x, y, z], p: [x, y, z], m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
  return cube;
}
function turnVector(v, axis, quarters) {
  const a = (axis + 1) % 3, b = (axis + 2) % 3, out = [...v];
  for (let q = ((quarters % 4) + 4) % 4; q--;) [out[a], out[b]] = [-out[b], out[a]];
  return out.map(n => n + 0 || 0);
}
// m guarda a dónde apunta cada eje propio de la pieza
function applyMove(cube, move) {
  const { axis, layers, quarters } = readMove(move);
  for (const c of cube) if (layers.includes(c.p[axis])) {
    c.p = turnVector(c.p, axis, quarters);
    c.m = c.m.map(v => turnVector(v, axis, quarters));
  }
}
// Lista de pegatinas: { at: posición, to: hacia dónde mira, face: cara original }
function stickers(cube) {
  const out = [];
  for (const c of cube) c.home.forEach((h, i) => {
    if (h) out.push({ at: c.p, to: c.m[i].map(n => n * h || 0), face: 'RUFLDB'[i + (h < 0 ? 3 : 0)] });
  });
  return out;
}
function isSolved(cube) {
  const seen = {};
  return stickers(cube).every(s => (seen[s.to] ??= s.face) === s.face);
}

/* ---------- Escena ---------- */
const canvas = $('cube'), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .1, 60);
scene.add(new THREE.HemisphereLight('#ffffff', '#a893f0', 2.1));
const key = new THREE.DirectionalLight('#ffffff', 2.1), rim = new THREE.DirectionalLight('#ffffff', .9);
key.position.set(3, 7, 6); rim.position.set(-6, 2, -5);
scene.add(key, rim);

function roundedSquare(size, r) {
  const s = new THREE.Shape(), h = size / 2;
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0);
  s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2);
  s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
const slab = (size, r, depth, bevel) => {
  const g = new THREE.ExtrudeGeometry(roundedSquare(size - bevel * 2, r), { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 5 });
  return g.center();
};
const bodyGeo = slab(.985, .07, .985, .05), stickerGeo = slab(.84, .13, .05, .018);
const plastic = new THREE.MeshStandardMaterial({ color: '#17121f', roughness: .5 });
const COLORS = { U: '#ffffff', D: '#ffd60a', F: '#00a651', B: '#0b5bd9', R: '#e0162f', L: '#ff7a00' };
const paint = Object.fromEntries(Object.entries(COLORS).map(([f, color]) => [f, new THREE.MeshStandardMaterial({ color, roughness: .32 })]));

const root = new THREE.Group();
scene.add(root);
let visual = newCube();
const meshes = visual.map(c => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(bodyGeo, plastic));
  c.home.forEach((h, i) => {
    if (!h) return;
    const s = new THREE.Mesh(stickerGeo, paint['RUFLDB'[i + (h < 0 ? 3 : 0)]]), n = new THREE.Vector3().setComponent(i, h);
    s.position.copy(n).multiplyScalar(.497);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    g.add(s);
  });
  root.add(g);
  return g;
});
const shade = new THREE.Mesh(new THREE.CircleGeometry(2.5, 48), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 q; void main(){ q = position.xy / 2.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec2 q; void main(){ gl_FragColor = vec4(.17, .09, .4, .42 * pow(1. - min(1., length(q)), 1.4)); }' }));
shade.rotation.x = -Math.PI / 2; shade.position.y = -2.15; shade.scale.setScalar(1.25);
scene.add(shade);

const VIEW = { yaw: .62, pitch: .5 };
const view = { ...VIEW };
let dirty = true;
const drift = { yaw: 0, pitch: 0 };                     // giro pedido con la mano que falta por aplicar
function followDrift() {
  if (Math.abs(drift.yaw) + Math.abs(drift.pitch) < .0005) return;
  const a = drift.yaw * .3, b = drift.pitch * .3;
  drift.yaw -= a; drift.pitch -= b;
  view.yaw += a; view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch + b)); dirty = true;
}
function place(turn) {                                  // turn: giro a medias { axis, layers, angle }
  const spin = new THREE.Matrix4(), base = new THREE.Matrix4();
  if (turn) spin.makeRotationAxis(new THREE.Vector3().setComponent(turn.axis, 1), turn.angle);
  visual.forEach((c, i) => {
    base.makeBasis(...c.m.map(v => new THREE.Vector3(...v))).setPosition(...c.p);
    if (turn && turn.layers.includes(c.p[turn.axis])) base.premultiply(spin);
    base.decompose(meshes[i].position, meshes[i].quaternion, meshes[i].scale);
  });
  dirty = true;
}
function fit() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true;
}
const sizer = new ResizeObserver(fit);
sizer.observe(stage);
const LETTERS = 'RUFLDB'.split('').map(letter => {
  const t = document.createElement('canvas'); t.width = t.height = 128;
  const map = new THREE.CanvasTexture(t); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  scene.add(mesh);
  return { letter, mesh, t, map };
});
function paintLetters() {
  for (const { letter, t, map } of LETTERS) {
    const g = t.getContext('2d');
    g.clearRect(0, 0, 128, 128); g.font = '700 96px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.strokeText(letter, 64, 70); g.fillStyle = '#1c1433'; g.fillText(letter, 64, 70);
    map.needsUpdate = true;
  }
  dirty = true;
}
function placeLetters() {
  const frame = currentFrame(), hide = current && current.layers.includes(0);   // al mover los centros estorbarían
  LETTERS.forEach(({ mesh }, i) => {
    const axis = i % 3, sign = i < 3 ? 1 : -1, n = new THREE.Vector3(...frame[axis]).multiplyScalar(sign);
    const up = axis === 1 ? new THREE.Vector3(...frame[2]).multiplyScalar(-sign) : new THREE.Vector3(...frame[1]);
    mesh.matrixAutoUpdate = false; mesh.visible = !hide;
    mesh.matrix.makeBasis(up.clone().cross(n), up, n).setPosition(n.clone().multiplyScalar(1.535));
  });
}
function render() {
  placeLetters();
  const dist = 11 * Math.max(1, 1.02 / camera.aspect);
  camera.position.set(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch)).multiplyScalar(dist);
  camera.lookAt(0, -.22, 0);
  shade.visible = view.pitch > 0;
  renderer.render(scene, camera);
}
let grab = null;
canvas.addEventListener('pointerdown', e => { grab = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!grab) return;
  view.yaw -= (e.clientX - grab[0]) * .009;
  view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch + (e.clientY - grab[1]) * .009));
  grab = [e.clientX, e.clientY]; dirty = true;
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => grab = null);

/* ---------- Letras relativas a quien mira ----------
   La cara que tienes delante es siempre F; R, U y las demás se cuentan desde ella.
   Un marco son tres vectores: [derecha, arriba, delante]. */
const facing = { quarter: 0, tilt: 0 };
function currentFrame() {
  const q = Math.PI / 2;
  // Cambia de cara al pasar de 50 grados, no de 45, para que no baile justo en el borde
  if (Math.abs(view.yaw - facing.quarter * q) > q * 50 / 90) facing.quarter = Math.round(view.yaw / q);
  const limit = facing.tilt ? .9 : 1.05;                 // casi desde arriba o desde abajo, esa cara es la de delante
  facing.tilt = view.pitch > limit ? 1 : view.pitch < -limit ? -1 : 0;
  const near = turnVector([0, 0, 1], 1, facing.quarter), right = turnVector([1, 0, 0], 1, facing.quarter);
  const away = near.map(n => -n || 0);
  return facing.tilt > 0 ? [right, away, [0, 1, 0]] : facing.tilt < 0 ? [right, near, [0, -1, 0]] : [right, [0, 1, 0], near];
}
const moveKey = (axis, layers, quarters) => `${axis}|${[...layers].sort()}|${((quarters % 4) + 4) % 4}`;
const MOVE_BY_KEY = {};
for (const letter in TURNS) for (const end of ['', "'", '2']) {
  const t = readMove(letter + end);
  MOVE_BY_KEY[moveKey(t.axis, t.layers, t.quarters)] = letter + end;
}
// Del punto de vista de quien mira a los ejes fijos de la escena, y al revés
function toFixed(move, frame) {
  const { axis, layers, quarters } = readMove(move), k = frame[axis].findIndex(n => n), sign = frame[axis][k];
  return MOVE_BY_KEY[moveKey(k, layers.map(l => l * sign || 0), quarters * sign)];
}
function toRelative(move, frame) {
  return Object.values(MOVE_BY_KEY).find(m => toFixed(m, frame) === move);
}
// Color que tiene ahora el centro de la capa que se mueve
function movingFace(cube, move) {
  const { axis, layers } = readMove(move), side = layers.filter(l => l);
  if (side.length !== 1) return '';
  return stickers(cube).find(s => s.at[axis] === side[0] && s.at.filter(n => n).length === 1).face;
}

/* ---------- Cola de movimientos ---------- */let logic = newCube();                                  // estado tras todo lo pedido; «visual» va por detrás
let queue = [], current = null, past = [], lastMoves = null, pace = 230;
const isRotation = m => 'xyz'.includes(m[0]);

// moves viene en las letras de quien mira; devuelve los mismos giros en ejes fijos
function enqueue(moves, kind, frame = currentFrame()) {
  const tiles = $('tiles'), fixed = moves.map(m => toFixed(m, frame));
  moves.forEach((m, i) => {
    const face = movingFace(logic, fixed[i]);
    applyMove(logic, fixed[i]);
    const el = document.createElement('span');
    el.className = 'tile wait ' + face;
    el.textContent = m.replace("'", '′');
    tiles.append(el);
    queue.push({ move: fixed[i], kind, el });
  });
  trimTiles();
  return fixed;
}
// Quita las fichas ya ejecutadas que no caben en las dos filas
function trimTiles() {
  const tiles = $('tiles'), room = innerWidth > 820 ? 26 : 16;
  while (tiles.childElementCount > room && !tiles.firstChild.classList.contains('wait')) tiles.firstChild.remove();
}
function finish(q) {
  applyMove(visual, q.move); place();
  q.el.classList.remove('wait'); trimTiles();
  if (timer.state === 'run' && q.kind === 'user' && isSolved(visual)) stopTimer();
}
function advance(now) {
  if (!current && queue.length) {
    const q = queue.shift(), t = readMove(q.move);
    const rush = Math.max(.45, 1 - queue.length * .02);
    current = { q, ...t, from: now, ms: calm.matches ? 1 : q.kind === 'mix' ? 75 : pace * rush * (Math.abs(t.quarters) === 2 ? 1.35 : 1) };
  }
  if (!current) return;
  const k = Math.min(1, (now - current.from) / current.ms);
  if (k === 1) { const q = current.q; current = null; finish(q); }
  else place({ axis: current.axis, layers: current.layers, angle: current.quarters * Math.PI / 2 * (k * k * (3 - 2 * k)) });
}
function resetCube() {
  queue = []; current = null; past = []; visual = newCube(); logic = newCube();
  $('tiles').textContent = ''; place();
}
function makeScramble() {
  const out = [], axisOf = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
  while (out.length < 20) {
    const f = 'RLUDFB'[Math.floor(Math.random() * 6)], a = out.at(-1)?.[0], b = out.at(-2)?.[0];
    if (f === a || (f === b && axisOf[a] === axisOf[f])) continue;
    out.push(f + ['', "'", '2'][Math.floor(Math.random() * 3)]);
  }
  return out;
}
function scramble() {
  resetCube(); enqueue(makeScramble(), 'mix');
}

/* ---------- Cronómetro: empieza con el primer giro y para al resolver ---------- */
const timer = { state: 'off', from: 0, ms: 0, moves: 0 };
let times = [];
try { times = JSON.parse(localStorage.getItem('cubo-voz-tiempos')) || []; } catch {}
const format = ms => {
  const c = Math.floor(ms / 10), s = Math.floor(c / 100), cc = String(c % 100).padStart(2, '0');
  return s < 60 ? `${s}.${cc}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${cc}`;
};
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function setTimer(state, status) {
  timer.state = state;
  $('clock').className = state === 'run' ? 'run' : '';
  $('status').textContent = status;
  $('timeBtn').textContent = state === 'off' ? 'Cronometrar' : 'Parar tiempo';
  $('timeBtn').dataset.say = state === 'off' ? 'cronometrar' : 'parar tiempo';
}
function armTimer() {
  timer.ms = timer.moves = 0; $('clock').textContent = '0.00';
  setTimer('ready', 'Listo. El tiempo empieza con tu primer giro');
}
function stopTimer() {
  timer.ms = performance.now() - timer.from; $('clock').textContent = format(timer.ms);
  times.push({ ms: Math.round(timer.ms), n: timer.moves });
  try { localStorage.setItem('cubo-voz-tiempos', JSON.stringify(times)); } catch {}
  const best = times.length > 1 && times.slice(0, -1).every(t => t.ms > timer.ms);
  setTimer('off', `¡Resuelto en ${count(timer.moves, 'movimiento', 'movimientos')}!${best ? ' Es tu mejor tiempo' : ''}`);
  showTimes();
}
function showTimes() {
  const list = $('times'), best = Math.min(...times.map(t => t.ms));
  list.textContent = '';
  const add = (text, top) => { const li = document.createElement('li'); li.textContent = text; if (top) li.className = 'top'; list.append(li); };
  if (!times.length) add('Aquí aparecerán tus resoluciones.');
  else {
    add('Mejor ' + format(best), true);
    if (times.length >= 5) {
      const five = times.slice(-5).map(t => t.ms).sort((a, b) => a - b).slice(1, 4);
      add('Media de 5 ' + format(five.reduce((a, b) => a + b) / 3), true);
    }
    for (const t of times.slice(-8).reverse()) add(format(t.ms));
  }
  $('wipe').hidden = !times.length;
}

// Añade al último giro el «prima» o el «dos» que ha llegado tarde
let lastTurn = null;
function correctTurn(mark) {
  const t = lastTurn;
  if (!t || performance.now() - t.at > 6000 || past.at(-1) !== t.fixed) return null;
  const i = t.fixed.length - 1, old = t.fixed[i];
  if (old.length > 1) return null;
  const extra = mark === '2' ? old : old + '2';           // de U a U2 falta U; de U a U′ falta U2
  applyMove(logic, extra);
  t.fixed[i] = old + mark; t.moves[i] += mark;
  if (queue.includes(t.item)) t.item.move = old + mark;
  else queue.push({ move: extra, kind: 'user', el: t.item.el });
  t.item.el.textContent = t.moves[i].replace("'", '′');
  lastTurn = null;
  return t.moves[i].replace("'", '′');
}

/* ---------- Ejecutar órdenes ---------- */function userMoves(moves, frame = currentFrame(), remember = true) {
  if (queue.length + moves.length > 400) return false;
  if (timer.state === 'ready' && moves.some(m => !isRotation(m))) {
    timer.from = performance.now(); setTimer('run', 'Contando');
  }
  if (timer.state === 'run') timer.moves += moves.filter(m => !isRotation(m)).length;
  const fixed = enqueue(moves, 'user', frame);
  if (remember) {
    past.push(fixed); lastMoves = [...moves];
    lastTurn = { at: performance.now(), fixed, moves: lastMoves, item: queue.at(-1) };
  }
  return true;
}
// Devuelve la frase con la que responde la app
function run(r, frame = currentFrame()) {
  switch (r.cmd) {
    case 'mover':
      if (!userMoves(r.moves, frame)) return 'Hay demasiados movimientos en espera.';
      if (r.label) lastTurn = null;
      return r.label ? `${r.label}: ${count(r.moves.length, 'movimiento', 'movimientos')}` : r.moves.join(' ').replaceAll("'", '′');
    case 'corregir': {
      const fixed = correctTurn(r.mark);
      if (r.rest.length) userMoves(r.rest, frame);
      const rest = r.rest.join(' ').replaceAll("'", '′');
      return fixed ? `Corregido: ${fixed} ${rest}`.trim() : rest || 'No hay ningún giro reciente que corregir.';
    }
    case 'repetir':
      if (!lastMoves) return 'Aún no hay nada que repetir.';
      return userMoves(lastMoves, frame) ? 'Repetido: ' + lastMoves.join(' ').replaceAll("'", '′') : 'Hay demasiados movimientos en espera.';
    case 'deshacer': {
      const n = Math.min(r.n, past.length);
      if (!n) return 'No hay nada que deshacer.';
      for (let i = 0; i < n; i++) userMoves(invertAlg(past.pop()).map(m => toRelative(m, frame)), frame, false);
      return n === 1 ? 'Deshecha la última orden' : `Deshechas ${n} órdenes`;
    }
    case 'mezclar': {
      const timing = timer.state !== 'off';
      scramble();
      if (timing) armTimer();
      return 'Cubo mezclado con 20 movimientos';
    }
    case 'cronometrar': {
      if (timer.state === 'run' && !r.scramble) return 'El tiempo ya está corriendo.';
      if (r.scramble || isSolved(logic)) { scramble(); armTimer(); return 'Cubo mezclado. Empieza cuando quieras'; }
      armTimer(); return 'Empieza cuando quieras';
    }
    case 'parar':
      if (timer.state === 'off') return 'El cronómetro no está en marcha.';
      if (timer.state === 'run') $('clock').textContent = format(performance.now() - timer.from);
      setTimer('off', 'Parado sin resolver. No se guarda');
      return 'Cronómetro parado';
    case 'reiniciar':
      resetCube();
      if (timer.state !== 'off') { $('clock').textContent = '0.00'; setTimer('off', 'Cronómetro cancelado al reiniciar'); }
      return 'Cubo resuelto de nuevo';
    case 'velocidad': {
      const before = pace; pace = Math.max(60, Math.min(900, pace * r.by));
      return pace === before ? 'Ya no puedo cambiar más la velocidad.' : r.by < 1 ? 'Giros más rápidos' : 'Giros más lentos';
    }
    case 'camara':
      if (r.on === hand.on) return r.on ? 'La cámara ya está activada.' : 'La cámara ya está apagada.';
      if (!r.on) { stopHands(); return 'Cámara apagada'; }
      setTimeout(startHands); return 'Pellizca delante de la cámara para girar el cubo';
    case 'vista': Object.assign(view, VIEW); drift.yaw = drift.pitch = 0; dirty = true; return 'Vista inicial';
    case 'ayuda': if (!$('help').open) $('help').showModal(); return 'Estos son los comandos';
    case 'cerrar': $('help').close(); return 'Cerrado';
    case 'callar': setListening(false); return 'He dejado de escuchar';
  }
}
function respond(text, result, frame) {
  $('heard').className = ''; $('heard').textContent = text;
  const ok = result && !result.error;
  $('reply').className = ok ? '' : 'bad';
  $('reply').textContent = ok ? run(result, frame) : result ? result.error : 'No lo he entendido, así que no he movido nada.';
  return ok;
}

/* ---------- Micrófono ---------- */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let listening = false, rec = null, quickEnds = 0, startedAt = 0;
function note(text, bad) { $('reply').className = bad ? 'bad' : ''; $('reply').textContent = text; }
function setListening(on) {
  listening = on;
  $('mic').setAttribute('aria-pressed', on);
  $('mic').querySelector('span').textContent = on ? 'Escuchando' : 'Hablar al cubo';
  if (on) { quickEnds = 0; startRec(); } else if (rec) { const r = rec; rec = null; r.abort(); }
}
// Últimas frases con todas las versiones del reconocedor, para ver en la ayuda por qué falló algo
function remember(options, chosen) {
  const li = document.createElement('li');
  li.textContent = `«${chosen}»` + (options.length > 1 ? '. También pudo ser: ' + options.filter(o => o !== chosen).join(', ') : '');
  $('log').prepend(li); $('logBox').hidden = false;
  while ($('log').childElementCount > 10) $('log').lastChild.remove();
}
function startRec() {
  const r = rec = new Recognition(), frames = {}, heard = {};   // por frase: hacia dónde mirabas al empezar y lo que se fue oyendo
  r.lang = $('lang').value; r.continuous = true; r.interimResults = true; r.maxAlternatives = 6;
  r.onstart = () => { startedAt = performance.now(); if (rec === r) note('Te escucho.'); };
  r.onresult = e => {
    if (rec !== r) return;
    quickEnds = 0;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      frames[i] ??= currentFrame();
      const options = [...e.results[i]].map(a => a.transcript.trim()).filter(Boolean);
      if (!options.length) continue;
      if (e.results[i].isFinal) { 
        const { text, result } = interpretBest(options, heard[i]);
        remember(options, text); respond(text, result, frames[i]); delete frames[i]; delete heard[i];
      }
      else { (heard[i] ??= []).push(options[0]); $('heard').className = 'interim'; $('heard').textContent = options[0]; }
    }
  };
  r.onerror = e => {
    if (rec !== r || e.error === 'no-speech' || e.error === 'aborted') return;
    const why = {
      'not-allowed': 'El navegador no me deja usar el micrófono. Permítelo en el icono junto a la dirección y pulsa otra vez.',
      'service-not-allowed': 'Este navegador tiene desactivado el reconocimiento de voz. Prueba con Chrome o Edge.',
      'audio-capture': 'No encuentro ningún micrófono conectado.',
      network: 'El reconocimiento de voz necesita conexión a internet.',
      'language-not-supported': 'Este navegador no reconoce ese idioma. Elige otro en «Qué puedo decir».',
    }[e.error] || `El reconocimiento de voz ha fallado (${e.error}).`;
    setListening(false); note(why, true);
  };
  r.onend = () => {                                     // el navegador corta tras un silencio: se reanuda solo
    if (rec !== r || !listening) return;
    quickEnds = performance.now() - startedAt < 800 ? quickEnds + 1 : 0;
    if (quickEnds > 4) { setListening(false); note('El reconocimiento se corta todo el rato. Pulsa para intentarlo de nuevo.', true); return; }
    setTimeout(() => { if (rec === r && listening) startRec(); }, 150 + quickEnds * 300);
  };
  try { r.start(); } catch { setListening(false); note('No he podido activar el micrófono.', true); }
}
$('mic').onclick = () => {
  if (!Recognition) return note('Este navegador no reconoce voz. Abre la página en Chrome o Edge, o escribe los comandos.', true);
  setListening(!listening);
  if (!listening) note('Micrófono apagado.');
};
$('lang').onchange = () => { if (listening) { setListening(false); setListening(true); } };

/* ---------- Botones, texto y ayuda ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]');
  if (!b) return;
  if ($('help').open) $('help').close();
  respond(b.dataset.say, interpret(b.dataset.say));
});
$('form').onsubmit = e => {
  e.preventDefault();
  const text = $('text').value.trim();
  if (text && respond(text, interpret(text, true))) $('text').value = '';
};
$('helpBtn').onclick = () => $('help').showModal();
$('closeHelp').onclick = () => $('help').close();
$('wipe').onclick = () => {
  if (!confirm('¿Borrar todos tus tiempos guardados?')) return;
  times = []; try { localStorage.removeItem('cubo-voz-tiempos'); } catch {}
  showTimes();
};
{
  const card = (say, name, detail) => `<button data-say="${say}">${name}<small>${detail.replaceAll("'", '′')}</small></button>`;
  $('sayControl').innerHTML = [['mezclar', 'Mezclar', 'Nueva mezcla de 20 movimientos'], ['cronometrar', 'Cronometrar', 'Mezcla si hace falta y cuenta tiempo y giros'],
    ['parar tiempo', 'Parar tiempo', 'Cancela la cuenta'], ['deshacer', 'Deshacer', 'Anula la última orden entera'], ['repite', 'Repite', 'Vuelve a hacer lo último'],
    ['reiniciar', 'Reiniciar', 'Deja el cubo resuelto'], ['más rápido', 'Más rápido', 'También «más lento»'], ['vista', 'Vista', 'Vuelve al ángulo inicial'],
    ['activa la cámara', 'Activa la cámara', 'Gira el cubo con la mano'], ['apaga la cámara', 'Apaga la cámara', 'Deja de seguir tu mano'],
    ['deja de escuchar', 'Deja de escuchar', 'Apaga el micrófono']].map(a => card(...a)).join('');
  $('sayNamed').innerHTML = Object.values(NAMED).map(a => card(a.say, a.name, a.alg)).join('');
  $('sayPll').innerHTML = Object.entries(PLL).map(([n, a]) => card('permutación ' + n, 'Permutación ' + n, a)).join('');
  $('sayOll').innerHTML = OLL.map((a, i) => card('OLL ' + (i + 1), 'OLL ' + (i + 1), a)).join('');
}

/* ---------- Bucle ---------- */
function frame(now) {
  advance(now); followDrift();
  if (timer.state === 'run') $('clock').textContent = format(now - timer.from > 0 ? now - timer.from : 0);
  if (dirty) { dirty = false; render(); }
  requestAnimationFrame(frame);
}
paintLetters(); document.fonts?.load('700 96px Rubik').then(paintLetters, () => {});
place(); fit(); showTimes(); requestAnimationFrame(frame);
