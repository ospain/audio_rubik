/* Analiza las imágenes de la cámara aparte, para que el cubo se mueva fluido mientras tanto. */
let model = null;
async function load() {
  const { FilesetResolver, HandLandmarker } = await import('./lib/manos/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(new URL('lib/manos', location.href).href);
  const make = delegate => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('lib/manos/hand_landmarker.task', location.href).href, delegate }, runningMode: 'VIDEO', numHands: 1 });
  model = await make('GPU').catch(() => make('CPU'));
}
const ready = load();
ready.then(() => postMessage({ ready: true }), e => postMessage({ failed: String(e) }));
onmessage = ({ data: { image, time } }) => {
  let points = null;
  try { points = model.detectForVideo(image, time).landmarks[0] || null; }
  catch (e) { postMessage({ failed: String(e) }); return; }
  finally { image.close(); }
  postMessage({ points });
};
