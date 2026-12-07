import { AudioEngine } from './audioEngine.js';
import { AudioVisualizer } from './visualizer.js';

const STYLED_MODES = new Set(['ncs', 'trapnation', 'dsg', 'syrex', 'monstercat']);

const fileInput = document.getElementById('audioFileInput');
const demoTrackBtn = document.getElementById('demoTrackBtn');
const bgImageInput = document.getElementById('bgImageInput');
const clearBgBtn = document.getElementById('clearBgBtn');
const logoImageInput = document.getElementById('logoImageInput');
const clearLogoBtn = document.getElementById('clearLogoBtn');
const recordBtn = document.getElementById('recordBtn');
const canvasWrapper = document.getElementById('canvasWrapper');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const audioPlayer = document.getElementById('audioPlayer');
const statusText = document.getElementById('statusText');

const canvas = document.getElementById('visualizerCanvas');
const modeSelect = document.getElementById('modeSelect');
const themeSelect = document.getElementById('themeSelect');
const fftSizeSelect = document.getElementById('fftSizeSelect');
const smoothingSlider = document.getElementById('smoothingSlider');
const smoothingValue = document.getElementById('smoothingValue');
const blurSlider = document.getElementById('blurSlider');
const blurValue = document.getElementById('blurValue');
const shakeSlider = document.getElementById('shakeSlider');
const shakeValue = document.getElementById('shakeValue');
const trackTitleInput = document.getElementById('trackTitleInput');

const specsBox = document.getElementById('specsBox');
const specSampleRate = document.getElementById('specSampleRate');
const specFftSize = document.getElementById('specFftSize');
const specBinCount = document.getElementById('specBinCount');
const specResolution = document.getElementById('specResolution');

const engine = new AudioEngine(
  audioPlayer,
  Number(fftSizeSelect.value),
  Number(smoothingSlider.value)
);
const visualizer = new AudioVisualizer(canvas);

visualizer.setBlurAmount(Number(blurSlider.value));
visualizer.setShakeIntensity(Number(shakeSlider.value) / 100);

let animationFrameId = null;
let mediaRecorder = null;
let recordedChunks = [];
let activeVideoStream = null;
let isScrubbing = false;

visualizer.drawIdle();

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle('error', isError);
}

function formatTrackTitle(filename) {
  return filename.replace(/\.[^/.]+$/, '');
}

function setTrackTitle(title) {
  trackTitleInput.value = title;
  visualizer.setTrackTitle(title.trim());
}

function updateSpecsDisplay() {
  const specs = engine.getAudioSpecs();
  if (!specs) return;

  specSampleRate.textContent = `${specs.sampleRate} Hz`;
  specFftSize.textContent = `${specs.fftSize} échantillons`;
  specBinCount.textContent = `${specs.binCount} bandes`;
  specResolution.textContent = `${specs.frequencyResolution.toFixed(2)} Hz / bande`;
  specsBox.hidden = false;
}

function renderSingleFrame() {
  const mode = modeSelect.value;
  const playback = {
    currentTime: audioPlayer.currentTime,
    duration: audioPlayer.duration,
  };

  if (mode === 'ncs') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawNCS(frequencies, specs, themeSelect.value, playback);
  } else if (mode === 'trapnation') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawTrapNation(frequencies, specs, themeSelect.value, playback);
  } else if (mode === 'dsg') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawDSG(frequencies, specs, themeSelect.value, playback);
  } else if (mode === 'syrex') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawSyrex(frequencies, specs, themeSelect.value, playback);
  } else if (mode === 'monstercat') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawMonstercat(frequencies, specs, themeSelect.value, playback);
  } else if (mode === 'fft') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawSpectrum(frequencies, specs, themeSelect.value);
  } else {
    const waveform = engine.getTimeDomainData();
    visualizer.drawWaveform(waveform, themeSelect.value);
  }
}

function redrawIfIdle() {
  if (animationFrameId) return;

  if (audioPlayer.src && !audioPlayer.ended && engine.getAudioSpecs()) {
    renderSingleFrame();
  } else {
    visualizer.drawIdle();
  }
}

function startRenderLoop() {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);

  const loop = () => {
    renderSingleFrame();
    animationFrameId = requestAnimationFrame(loop);
  };

  loop();
}

function stopRenderLoop() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

function canSeekOnCanvas() {
  return (
    STYLED_MODES.has(modeSelect.value) &&
    Boolean(audioPlayer.src) &&
    Number.isFinite(audioPlayer.duration) &&
    audioPlayer.duration > 0
  );
}

function getCanvasPointerCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function seekToRatio(ratio) {
  if (!canSeekOnCanvas()) return;
  audioPlayer.currentTime = ratio * audioPlayer.duration;
  if (audioPlayer.paused) {
    renderSingleFrame();
  }
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await canvasWrapper.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (err) {
    console.error(err);
  }
}

async function togglePlayPause() {
  if (!audioPlayer.src) return;

  try {
    if (audioPlayer.paused) {
      await engine.resumeContext();
      await audioPlayer.play();
    } else {
      audioPlayer.pause();
    }
  } catch (err) {
    console.error(err);
  }
}

function getSupportedWebmMimeType() {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function resetRecordButton() {
  recordBtn.classList.remove('recording');
  recordBtn.textContent = 'Enregistrer (WebM)';
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
}

async function startRecording() {
  if (!audioPlayer.src) {
    setStatus('Chargez une source audio avant de démarrer l\'enregistrement.', true);
    return;
  }

  if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
    setStatus('L\'enregistrement vidéo WebM n\'est pas supporté par ce navigateur.', true);
    return;
  }

  try {
    await engine.resumeContext();

    if (audioPlayer.paused) {
      await audioPlayer.play();
    }

    activeVideoStream = canvas.captureStream(60);
    const audioStream = engine.getAudioStream();
    const combinedStream = new MediaStream([
      ...activeVideoStream.getVideoTracks(),
      ...audioStream.getAudioTracks(),
    ]);

    const mimeType = getSupportedWebmMimeType();
    const options = mimeType
      ? { mimeType, videoBitsPerSecond: 6000000 }
      : { videoBitsPerSecond: 6000000 };

    recordedChunks = [];
    mediaRecorder = new MediaRecorder(combinedStream, options);

    mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    mediaRecorder.onstop = () => {
      if (activeVideoStream) {
        activeVideoStream.getTracks().forEach((track) => track.stop());
        activeVideoStream = null;
      }

      if (recordedChunks.length > 0) {
        const blob = new Blob(recordedChunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

        link.href = url;
        link.download = `visualiseur-fft-${timestamp}.webm`;
        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus('Enregistrement WebM téléchargé.');
      }

      recordedChunks = [];
      mediaRecorder = null;
      resetRecordButton();
    };

    mediaRecorder.onerror = (event) => {
      console.error(event.error);
      setStatus('Erreur pendant l\'enregistrement WebM.', true);
      resetRecordButton();
    };

    mediaRecorder.start(250);
    recordBtn.classList.add('recording');
    recordBtn.textContent = 'Arrêter l\'enregistrement';
    setStatus('Enregistrement WebM en cours...');
  } catch (err) {
    console.error(err);
    setStatus('Impossible de démarrer l\'enregistrement.', true);
    resetRecordButton();
  }
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !canSeekOnCanvas()) return;

  const { x, y } = getCanvasPointerCoords(event);
  const ratio = visualizer.getProgressRatioAtPoint(x, y);
  if (ratio === null) return;

  isScrubbing = true;
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = 'grabbing';
  visualizer.setHoverProgress(ratio);
  seekToRatio(ratio);
});

canvas.addEventListener('pointermove', (event) => {
  if (!canSeekOnCanvas()) {
    if (visualizer.hoverProgress !== null) {
      visualizer.setHoverProgress(null);
      redrawIfIdle();
    }
    canvas.style.cursor = '';
    return;
  }

  const { x, y } = getCanvasPointerCoords(event);

  if (isScrubbing) {
    const ratio = visualizer.getProgressRatioAtPoint(x, y, true);
    if (ratio !== null) {
      visualizer.setHoverProgress(ratio);
      seekToRatio(ratio);
    }
    return;
  }

  const ratio = visualizer.getProgressRatioAtPoint(x, y);
  const prevHover = visualizer.hoverProgress;
  visualizer.setHoverProgress(ratio);
  canvas.style.cursor = ratio !== null ? 'pointer' : '';

  if (audioPlayer.paused && prevHover !== ratio) {
    renderSingleFrame();
  }
});

function endScrubbing(event) {
  if (!isScrubbing) return;

  isScrubbing = false;
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }

  const { x, y } = getCanvasPointerCoords(event);
  const ratio = canSeekOnCanvas() ? visualizer.getProgressRatioAtPoint(x, y) : null;
  visualizer.setHoverProgress(ratio);
  canvas.style.cursor = ratio !== null ? 'pointer' : '';
  redrawIfIdle();
}

canvas.addEventListener('pointerup', endScrubbing);
canvas.addEventListener('pointercancel', endScrubbing);

canvas.addEventListener('pointerleave', () => {
  if (isScrubbing) return;

  if (visualizer.hoverProgress !== null) {
    visualizer.setHoverProgress(null);
    redrawIfIdle();
  }
  canvas.style.cursor = '';
});

recordBtn.addEventListener('click', () => {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    stopRecording();
  } else {
    startRecording();
  }
});

fileInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    setTrackTitle(formatTrackTitle(file.name));
    await engine.loadLocalFile(file);
    setStatus(`Lecture du fichier local : ${file.name}`);
    updateSpecsDisplay();
  } catch (err) {
    console.error(err);
    setStatus('Impossible de lire ce fichier audio.', true);
  }
});

demoTrackBtn.addEventListener('click', async () => {
  try {
    setTrackTitle('Piste de démonstration');
    await engine.loadTrackUrl('./assets/demo.mp3');
    setStatus('Lecture de la piste de démonstration (assets/demo.mp3)');
    updateSpecsDisplay();
  } catch (err) {
    console.error(err);
    setStatus('Fichier assets/demo.mp3 introuvable ou illisible.', true);
  }
});

bgImageInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    await visualizer.setBackgroundImage(file);
    clearBgBtn.hidden = false;
    redrawIfIdle();
  } catch (err) {
    console.error(err);
    setStatus('Impossible de charger cette image de fond.', true);
  }
});

clearBgBtn.addEventListener('click', () => {
  visualizer.clearBackgroundImage();
  bgImageInput.value = '';
  clearBgBtn.hidden = true;
  redrawIfIdle();
});

logoImageInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    await visualizer.setLogoImage(file);
    clearLogoBtn.hidden = false;
    redrawIfIdle();
  } catch (err) {
    console.error(err);
    setStatus('Impossible de charger ce logo.', true);
  }
});

clearLogoBtn.addEventListener('click', () => {
  visualizer.clearLogoImage();
  logoImageInput.value = '';
  clearLogoBtn.hidden = true;
  redrawIfIdle();
});

trackTitleInput.addEventListener('input', (event) => {
  visualizer.setTrackTitle(event.target.value.trim());
  redrawIfIdle();
});

modeSelect.addEventListener('change', () => {
  visualizer.setHoverProgress(null);
  canvas.style.cursor = '';
  redrawIfIdle();
});

themeSelect.addEventListener('change', () => {
  redrawIfIdle();
});

fullscreenBtn.addEventListener('click', toggleFullscreen);

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.target;
  const tag = target ? target.tagName : '';
  const isFormField =
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    (tag === 'INPUT' && !['range', 'file'].includes(target.type)) ||
    (target && target.isContentEditable);

  if (isFormField) return;

  if (event.code === 'Space') {
    event.preventDefault();
    togglePlayPause();
  } else if (event.key.toLowerCase() === 'f' && !event.repeat) {
    event.preventDefault();
    toggleFullscreen();
  }
});

document.addEventListener('fullscreenchange', () => {
  const isFullscreen = document.fullscreenElement === canvasWrapper;
  fullscreenBtn.textContent = isFullscreen ? 'Quitter plein écran' : 'Plein écran';
  requestAnimationFrame(() => {
    visualizer.resize();
    redrawIfIdle();
  });
});

window.addEventListener('resize', () => {
  redrawIfIdle();
});

fftSizeSelect.addEventListener('change', (event) => {
  engine.setFftSize(event.target.value);
  updateSpecsDisplay();
});

smoothingSlider.addEventListener('input', (event) => {
  const value = Number(event.target.value);
  smoothingValue.textContent = value.toFixed(2);
  engine.setSmoothing(value);
});

blurSlider.addEventListener('input', (event) => {
  const value = Number(event.target.value);
  blurValue.textContent = `${value} px`;
  visualizer.setBlurAmount(value);
  redrawIfIdle();
});

shakeSlider.addEventListener('input', (event) => {
  const value = Number(event.target.value);
  shakeValue.textContent = `${value} %`;
  visualizer.setShakeIntensity(value / 100);
});

audioPlayer.addEventListener('play', async () => {
  await engine.resumeContext();
  updateSpecsDisplay();
  startRenderLoop();
});

audioPlayer.addEventListener('seeked', () => {
  if (audioPlayer.paused) {
    redrawIfIdle();
  }
});

audioPlayer.addEventListener('pause', stopRenderLoop);
audioPlayer.addEventListener('ended', () => {
  stopRecording();
  stopRenderLoop();
  visualizer.setHoverProgress(null);
  canvas.style.cursor = '';
  visualizer.drawIdle('Lecture terminée');
});

audioPlayer.addEventListener('error', () => {
  stopRecording();
  setStatus('Erreur lors du chargement de la source audio.', true);
  stopRenderLoop();
});