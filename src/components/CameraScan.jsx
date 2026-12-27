// "Use the camera": one side at a time, a 3x3 grid over the video, live colours,
// Capture and Retake. Photos work the same way when the live camera is not available.
// Pictures stay in memory on this device: nothing is uploaded or saved, and the camera
// is turned off when the scan is finished, closed, cancelled or the page is hidden.

import { useCallback, useEffect, useRef, useState } from 'react';
import { COLOR_NAME } from '../cube/model.js';
import { assignColours, gridRegion, looksLike, sampleGrid } from '../scan/color.js';

// The order to show the sides in, and how to hold the cube for each
export const SIDES = [
  { face: 'F', top: 'U', hold: 'Green side to the camera, white on top.' },
  { face: 'R', top: 'U', hold: 'Turn the cube: red side to the camera, white still on top.' },
  { face: 'B', top: 'U', hold: 'Blue side to the camera, white still on top.' },
  { face: 'L', top: 'U', hold: 'Orange side to the camera, white still on top.' },
  { face: 'U', top: 'B', hold: 'White side to the camera, with blue at the top of the picture.' },
  { face: 'D', top: 'F', hold: 'Yellow side to the camera, with green at the top of the picture.' },
];
const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];
const MAX_SIDE = 480; // pictures are read at this size at most

const PROBLEM = {
  insecure: 'The live camera only works on a secure (https) address, so use photos or tap the colours here.',
  nocamera: 'No camera was found on this device, so use photos or tap the colours.',
  denied: 'Camera access was refused, so use photos or tap the colours (you can allow the camera in the site settings).',
  busy: 'The camera is in use by another app, so close that app and try again, or use photos.',
  failed: 'The camera could not start, so use photos or tap the colours.',
  hidden: 'The camera turned off while the page was hidden. Start it again to go on.',
};

function problemFor(err) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'nocamera';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy';
  return 'failed';
}

const rgb = ({ r, g, b }) => `rgb(${r | 0}, ${g | 0}, ${b | 0})`;

/** Read the 9 colours from a video frame or picture, unmirrored, at a small size. */
function readFrame(source, width, height, canvas) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  return sampleGrid(ctx.getImageData(0, 0, w, h));
}

function Guide({ face, top }) {
  // a small cube: the side to show in front, the colour that should be on top above it
  return (
    <svg className="scan-guide" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path className={`g-${top}`} d="M10 16 L22 6 H58 L46 16 Z" />
      <path className="g-side" d="M46 16 L58 6 V46 L46 58 Z" />
      <rect className={`g-${face}`} x="10" y="16" width="36" height="42" rx="3" />
      <path className="g-lines" d="M22 16 V58 M34 16 V58 M10 30 H46 M10 44 H46" />
    </svg>
  );
}

function Swatches({ colours, mirrored, label }) {
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => (mirrored ? Math.floor(k / 3) * 3 + 2 - (k % 3) : k));
  return (
    <span className="scan-swatches" role="img" aria-label={label}>
      {order.map((k) => <span key={k} style={{ '--c': colours ? rgb(colours[k]) : undefined }} />)}
    </span>
  );
}

export default function CameraScan({ onDone, onCancel }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const aliveRef = useRef(true);
  const [source, setSource] = useState(null); // null | 'camera' | 'photo'
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState(() => (window.isSecureContext === false ? 'insecure' : null));
  const [size, setSize] = useState({ w: 4, h: 3 });
  const [mirrored, setMirrored] = useState(false);
  const [live, setLive] = useState(null);
  const [photo, setPhoto] = useState(null); // object URL of the chosen picture
  const [shot, setShot] = useState(null);
  const [step, setStep] = useState(0);
  const [captured, setCaptured] = useState({});

  const canvas = () => {
    if (!canvasRef.current) canvasRef.current = document.createElement('canvas');
    return canvasRef.current;
  };

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  // never leave the camera on: unmount (finish, close, cancel, Escape), page hidden or left
  useEffect(() => {
    aliveRef.current = true;
    const hide = () => {
      if (!streamRef.current) return;
      stopCamera();
      setSource(null);
      setLive(null);
      setProblem('hidden');
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') hide(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', hide);
    return () => {
      aliveRef.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', hide);
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const startCamera = async () => {
    if (window.isSecureContext === false) { setProblem('insecure'); return; }
    if (!navigator.mediaDevices?.getUserMedia) { setProblem('nocamera'); return; }
    setStarting(true);
    setProblem(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (!aliveRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      const facing = stream.getVideoTracks()[0]?.getSettings?.().facingMode;
      // laptop cameras face you: mirror the picture shown, never the colours read
      setMirrored(facing ? facing !== 'environment' : !window.matchMedia?.('(pointer: coarse)').matches);
      setPhoto(null);
      setSource('camera');
    } catch (err) {
      if (aliveRef.current) setProblem(problemFor(err));
    } finally {
      if (aliveRef.current) setStarting(false);
    }
  };

  // attach the stream once the video element is on screen
  useEffect(() => {
    const video = videoRef.current;
    if (source !== 'camera' || !video || !streamRef.current) return undefined;
    video.srcObject = streamRef.current;
    const onMeta = () => setSize({ w: video.videoWidth || 4, h: video.videoHeight || 3 });
    video.addEventListener('loadedmetadata', onMeta);
    video.play?.().catch(() => {});
    const id = setInterval(() => {
      if (video.readyState < 2 || !video.videoWidth) return;
      setLive(readFrame(video, video.videoWidth, video.videoHeight, canvas()));
    }, 160);
    return () => { clearInterval(id); video.removeEventListener('loadedmetadata', onMeta); };
  }, [source]);

  const choosePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!aliveRef.current) return;
      stopCamera();
      setSize({ w: img.naturalWidth, h: img.naturalHeight });
      setMirrored(false);
      setSource('photo');
      setPhoto(url);
      setShot(readFrame(img, img.naturalWidth, img.naturalHeight, canvas()));
    };
    img.onerror = () => { URL.revokeObjectURL(url); setProblem('failed'); };
    img.src = url;
  };

  const side = SIDES[step];
  const capture = () => { if (live) setShot(live); };
  const retake = () => {
    setShot(null);
    if (source === 'photo') fileRef.current?.click();
  };

  const earlier = Object.fromEntries(Object.entries(captured).filter(([f]) => f !== side.face).map(([f, s]) => [f, s[4]]));
  const same = shot ? looksLike(shot[4], earlier) : null;

  const next = () => {
    const all = { ...captured, [side.face]: shot };
    setCaptured(all);
    setShot(null);
    if (step < SIDES.length - 1) {
      setStep(step + 1);
      if (source === 'photo') setPhoto(null);
      return;
    }
    stopCamera();
    const samples = FACE_ORDER.flatMap((f) => all[f]);
    onDone(assignColours(samples));
  };

  const region = gridRegion(size.w, size.h);
  const gridStyle = {
    left: `${(region.x / size.w) * 100}%`,
    top: `${(region.y / size.h) * 100}%`,
    width: `${(region.size / size.w) * 100}%`,
    height: `${(region.size / size.h) * 100}%`,
  };
  const showing = shot || live;

  return (
    <div className="scan">
      <p className="scan-privacy">Pictures stay on this device. They are never uploaded or saved.</p>

      <ol className="scan-steps" aria-label="Sides">
        {SIDES.map((s, k) => (
          <li key={s.face} className={k === step ? 'is-now' : captured[s.face] ? 'is-done' : ''} aria-current={k === step ? 'step' : undefined}>
            <span className={`scan-step-chip st-${s.face}`} aria-hidden="true" />
            <span className="sr-only">{COLOR_NAME[s.face]}{captured[s.face] ? ', done' : ''}</span>
          </li>
        ))}
      </ol>

      <div className="scan-instruction">
        <Guide face={side.face} top={side.top} />
        <p>
          <strong>Side {step + 1} of 6: {COLOR_NAME[side.face]}.</strong> {side.hold} Fit the side inside the grid.
        </p>
      </div>

      {source && (
        <div className="scan-view" style={{ aspectRatio: `${size.w} / ${size.h}` }}>
          {source === 'camera' && (
            <video ref={videoRef} className={mirrored ? 'is-mirrored' : ''} playsInline muted autoPlay aria-label="Camera picture" />
          )}
          {source === 'photo' && photo && <img src={photo} alt={`Photo of the ${COLOR_NAME[side.face]} side`} />}
          <div className="scan-grid" style={gridStyle} aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
              const idx = mirrored ? Math.floor(k / 3) * 3 + 2 - (k % 3) : k;
              return <span key={k} style={{ '--c': showing ? rgb(showing[idx]) : undefined }} />;
            })}
          </div>
        </div>
      )}

      {problem && <p className="scan-problem" role="alert">{PROBLEM[problem]}</p>}

      {shot && (
        <div className="scan-result">
          <Swatches colours={shot} label={`Colours read for the ${COLOR_NAME[side.face]} side`} />
          <p>
            {same
              ? `This centre looks like the ${COLOR_NAME[same]} side again. Show the ${COLOR_NAME[side.face]} side, then retake.`
              : 'Read as you look at this side. Retake if a colour looks wrong.'}
          </p>
        </div>
      )}

      <div className="scan-actions">
        {!source && (
          <button type="button" className="btn btn--primary" onClick={startCamera} disabled={starting || problem === 'insecure'}>
            {starting ? 'Starting the camera...' : problem === 'hidden' ? 'Start the camera again' : 'Start the camera'}
          </button>
        )}
        {source === 'camera' && !shot && (
          <button type="button" className="btn btn--primary" onClick={capture} disabled={!live}>Capture</button>
        )}
        {source === 'photo' && !shot && (
          <button type="button" className="btn btn--primary" onClick={() => fileRef.current?.click()}>
            Choose a photo of the {COLOR_NAME[side.face]} side
          </button>
        )}
        {shot && (
          <>
            <button type="button" className="btn btn--secondary" onClick={retake}>Retake</button>
            <button type="button" className="btn btn--primary" onClick={next}>
              {step < SIDES.length - 1 ? 'Next side' : 'Finish'}
            </button>
          </>
        )}
        <label className="btn btn--quiet scan-file">
          {source === 'photo' ? 'Choose another photo' : 'Use photos instead'}
          <input ref={fileRef} type="file" accept="image/*" onChange={choosePhoto} />
        </label>
        <button type="button" className="btn btn--quiet" onClick={() => { stopCamera(); onCancel(); }}>
          Tap the colours instead
        </button>
      </div>
    </div>
  );
}
