import { AudioEngine } from './audioEngine.js';
import { AudioVisualizer } from './visualizer.js';

const fileInput = document.getElementById('audioFileInput');
const demoTrackBtn = document.getElementById('demoTrackBtn');
const audioPlayer = document.getElementById('audioPlayer');
const statusText = document.getElementById('statusText');

const canvas = document.getElementById('visualizerCanvas');
const modeSelect = document.getElementById('modeSelect');
const fftSizeSelect = document.getElementById('fftSizeSelect');
const smoothingSlider = document.getElementById('smoothingSlider');
const smoothingValue = document.getElementById('smoothingValue');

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
  if (mode === 'fft') {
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

modeSelect.addEventListener('change', redrawIfIdle);
window.addEventListener('resize', redrawIfIdle);

fftSizeSelect.addEventListener('change', (event) => {
  engine.setFftSize(event.target.value);
  updateSpecsDisplay();
});

smoothingSlider.addEventListener('input', (event) => {
  const value = Number(event.target.value);
  smoothingValue.textContent = value.toFixed(2);
  engine.setSmoothing(value);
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