/* Girar el cubo con la mano delante de la cámara.
   Se «agarra» pellizcando con pulgar e índice, o cerrando el puño, y el cubo sigue a la mano hasta soltarlo.
   La imagen se analiza en este equipo con MediaPipe; no se guarda ni se envía. */
const hand = { on: false, run: 0, stream: null, model: null, grabbing: false, from: null, seen: 0 };
const GRAB = .3, RELEASE = .45;                          // separación pulgar-índice respecto al tamaño de la mano
const TURN = 5.2;                                        // radianes al cruzar toda la imagen
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];

const gap = (a, b, aspect) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
function isFist(p, aspect) {
  return [[8, 6], [12, 10], [16, 14], [20, 18]].every(([tip, joint]) => gap(p[tip], p[0], aspect) < gap(p[joint], p[0], aspect));
}
// p: los 21 puntos de la mano (0 a 1), o null si no se ve ninguna
function followHand(p, aspect, now) {
  if (!p) {
    if (now - hand.seen > 250) { hand.grabbing = false; hand.from = null; }
    return;
  }
  hand.seen = now;
  const size = Math.max(gap(p[0], p[9], aspect), gap(p[5], p[17], aspect) * 1.2) || 1;
  const closed = gap(p[4], p[8], aspect) / size < (hand.grabbing ? RELEASE : GRAB) || isFist(p, aspect);
  // Los nudillos apenas se mueven al abrir o cerrar los dedos, así que el cubo no da un tirón al soltarlo
  const at = { x: (p[5].x + p[9].x) / 2, y: (p[5].y + p[9].y) / 2 };
  if (!closed) { hand.grabbing = false; hand.from = null; return; }
  hand.grabbing = true;
  if (hand.from) {
    const dx = at.x - hand.from.x, dy = at.y - hand.from.y;
    if (Math.hypot(dx, dy) < .4) {                       // un salto mayor es otra mano o un error de detección
      if (Math.hypot(dx, dy) < .0025) return;            // temblor
      drift.yaw += dx * TURN;                            // la cámara ve la mano en espejo
      drift.pitch += dy * TURN / aspect;
    }
  }
  hand.from = at;
}

function drawHand(p) {
  const c = $('camDots'), g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  if (!p) return;
  g.strokeStyle = g.fillStyle = hand.grabbing ? '#ffd60a' : '#ffffff';
  g.lineWidth = 4; g.lineJoin = g.lineCap = 'round';
  for (const bone of BONES) {
    g.beginPath(); for (const i of bone) g.lineTo(p[i].x * c.width, p[i].y * c.height); g.stroke();
  }
  for (const i of [4, 8]) { g.beginPath(); g.arc(p[i].x * c.width, p[i].y * c.height, 8, 0, 7); g.fill(); }
}
function camText(text) { if ($('camText').textContent !== text) $('camText').textContent = text; }

// El modelo se carga una sola vez y se reutiliza al volver a encender la cámara
function loadModel() {
  if (hand.model) return hand.loading;
  const worker = hand.model = new Worker('manos-worker.js');
  return hand.loading = new Promise((ok, fail) => {
    const broken = why => { worker.terminate(); hand.model = null; fail(new Error(why)); };
    worker.onmessage = ({ data }) => data.ready ? ok() : broken(data.failed);
    worker.onerror = e => broken(e.message || 'worker');
  });
}

async function startHands() {
  if (hand.on) return;
  if (location.protocol === 'file:') return note('Para usar la cámara, abre el cubo con «Abrir cubo.cmd».', true);
  if (!navigator.mediaDevices?.getUserMedia) return note('Este navegador no permite usar la cámara.', true);
  const run = ++hand.run, current = () => hand.on && hand.run === run;
  hand.on = true; showCamera(true); camText('Permite la cámara');
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false });
    if (!current()) return stream.getTracks().forEach(t => t.stop());
    hand.stream = stream;
    const video = $('camVideo');
    video.srcObject = stream; await video.play();
    camText('Preparando. La primera vez tarda más');
    await loadModel();
    if (!current()) return;
    stream.getVideoTracks()[0].onended = () => { if (current()) { stopHands(); note('La cámara se ha desconectado.', true); } };
    const aspect = video.videoWidth / video.videoHeight;
    let last = -1, busy = false;
    hand.model.onmessage = ({ data }) => {
      busy = false;
      if (!current()) return;
      if (data.failed) { stopHands(); hand.model.terminate(); hand.model = null; note('El seguimiento de la mano ha fallado. Vuelve a activar la cámara.', true); console.error(data.failed); return; }
      followHand(data.points, aspect, performance.now()); drawHand(data.points);
      camText(hand.grabbing ? 'Girando' : data.points ? 'Pellizca para agarrar' : 'Enseña la mano');
    };
    const look = async () => {
      if (!current()) return;
      requestAnimationFrame(look);
      if (busy || video.currentTime === last || video.readyState < 2) return;
      busy = true; last = video.currentTime;
      try {
        const image = await createImageBitmap(video, { resizeWidth: Math.round(360 * aspect), resizeHeight: 360 });
        if (current()) hand.model.postMessage({ image, time: performance.now() }, [image]);
        else image.close();
      } catch { busy = false; }
    };
    requestAnimationFrame(look);
  } catch (e) {
    if (!current()) return;
    stopHands();
    note({
      NotAllowedError: 'El navegador no me deja usar la cámara. Permítela en el icono junto a la dirección e inténtalo otra vez.',
      NotFoundError: 'No encuentro ninguna cámara conectada.',
      NotReadableError: 'Otra aplicación está usando la cámara. Ciérrala e inténtalo otra vez.',
    }[e.name] || 'No he podido preparar el seguimiento de la mano.', true);
    console.error(e);
  }
}
function stopHands() {
  hand.on = hand.grabbing = false; hand.from = null;
  hand.stream?.getTracks().forEach(t => t.stop());
  hand.stream = null; $('camVideo').srcObject = null;
  drawHand(null); showCamera(false);
}
function showCamera(on) {
  $('cam').hidden = !on;
  $('camBtn').textContent = on ? 'Apagar cámara' : 'Girar con la mano';
  $('camBtn').dataset.say = on ? 'apaga la cámara' : 'activa la cámara';
}
