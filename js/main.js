import { AudioEngine } from './audioEngine.js';
import { AudioVisualizer } from './visualizer.js';

const fileInput = document.getElementById('audioFileInput');
const demoTrackBtn = document.getElementById('demoTrackBtn');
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
const shakeSlider = document.getElementById('shakeSlider');
const shakeValue = document.getElementById('shakeValue');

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

visualizer.setShakeIntensity(Number(shakeSlider.value) / 100);

let animationFrameId = null;

visualizer.drawIdle();

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle('error', isError);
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

  if (mode === 'ncs') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawNCS(frequencies, specs, themeSelect.value);
  } else if (mode === 'fft') {
    const frequencies = engine.getFrequencyData();
    const specs = engine.getAudioSpecs();
    visualizer.drawSpectrum(frequencies, specs);
  } else {
    const waveform = engine.getTimeDomainData();
    visualizer.drawWaveform(waveform);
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

fileInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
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
    await engine.loadTrackUrl('./assets/demo.mp3');
    setStatus('Lecture de la piste de démonstration (assets/demo.mp3)');
    updateSpecsDisplay();
  } catch (err) {
    console.error(err);
    setStatus('Fichier assets/demo.mp3 introuvable ou illisible.', true);
  }
});

modeSelect.addEventListener('change', () => {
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

audioPlayer.addEventListener('pause', stopRenderLoop);
audioPlayer.addEventListener('ended', () => {
  stopRenderLoop();
  visualizer.drawIdle('Lecture terminée');
});

audioPlayer.addEventListener('error', () => {
  setStatus('Erreur lors du chargement de la source audio.', true);
  stopRenderLoop();
});
