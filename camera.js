// Finds your face in the front camera. Runs on the phone; no picture is stored or sent.
let detector = null, loading = null, stream = null;
const at = f => new URL('vendor/' + f, import.meta.url).href;

export function loadDetector() {
  return loading ||= (async () => {
    const { FaceDetector } = await import('./vendor/vision_bundle.mjs');
    const model = new Uint8Array(await (await fetch(at('face.bin'))).arrayBuffer());
    detector = await FaceDetector.createFromOptions(
      { wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') },
      { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'VIDEO', minDetectionConfidence: .5 });
  })().catch(e => { loading = null; throw e; });
}

export async function openCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('No camera', 'NotFoundError');
  stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
  video.srcObject = stream;
  await video.play();
}

export function closeCamera(video) {
  stream?.getTracks().forEach(t => t.stop());
  stream = null; video.srcObject = null;
}

// Width of the nearest face as a share of the frame's short side, or null.
export function faceSize(video, t) {
  const { detections } = detector.detectForVideo(video, t);
  const w = Math.max(0, ...detections.map(d => d.boundingBox.width));
  return w ? w / Math.min(video.videoWidth, video.videoHeight) : null;
}
