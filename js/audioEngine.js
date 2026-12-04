export class AudioEngine {
  constructor(audioElement, fftSize = 2048, smoothing = 0.8) {
    this.audioElement = audioElement;
    this.fftSize = fftSize;
    this.smoothing = smoothing;

    this.audioCtx = null;
    this.sourceNode = null;
    this.analyserNode = null;
    this.streamDestination = null;
    this.frequencyData = null;
    this.timeDomainData = null;
    this.currentObjectUrl = null;
  }

  init() {
    if (this.audioCtx) return;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContextClass();

    this.analyserNode = this.audioCtx.createAnalyser();
    this.analyserNode.fftSize = this.fftSize;
    this.analyserNode.smoothingTimeConstant = this.smoothing;
    this.allocateBuffers();

    this.streamDestination = this.audioCtx.createMediaStreamDestination();

    this.sourceNode = this.audioCtx.createMediaElementSource(this.audioElement);
    this.sourceNode.connect(this.analyserNode);
    this.analyserNode.connect(this.audioCtx.destination);
    this.analyserNode.connect(this.streamDestination);
  }

  getAudioStream() {
    this.init();
    return this.streamDestination.stream;
  }

  allocateBuffers() {
    if (!this.analyserNode) return;
    this.frequencyData = new Uint8Array(this.analyserNode.frequencyBinCount);
    this.timeDomainData = new Uint8Array(this.analyserNode.fftSize);
  }

  setFftSize(newSize) {
    this.fftSize = Number(newSize);
    if (this.analyserNode) {
      this.analyserNode.fftSize = this.fftSize;
      this.allocateBuffers();
    }
  }

  setSmoothing(value) {
    this.smoothing = Number(value);
    if (this.analyserNode) {
      this.analyserNode.smoothingTimeConstant = this.smoothing;
    }
  }

  async resumeContext() {
    this.init();
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
  }

  clearPreviousObjectUrl() {
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }

  async loadLocalFile(file) {
    await this.resumeContext();
    this.clearPreviousObjectUrl();

    this.currentObjectUrl = URL.createObjectURL(file);
    this.audioElement.src = this.currentObjectUrl;
    await this.audioElement.play();
  }

  async loadTrackUrl(url) {
    await this.resumeContext();
    this.clearPreviousObjectUrl();

    this.audioElement.src = url;
    await this.audioElement.play();
  }

  getFrequencyData() {
    if (!this.analyserNode || !this.frequencyData) return null;
    this.analyserNode.getByteFrequencyData(this.frequencyData);
    return this.frequencyData;
  }

  getTimeDomainData() {
    if (!this.analyserNode || !this.timeDomainData) return null;
    this.analyserNode.getByteTimeDomainData(this.timeDomainData);
    return this.timeDomainData;
  }

  getAudioSpecs() {
    if (!this.audioCtx || !this.analyserNode) return null;

    const sampleRate = this.audioCtx.sampleRate;
    const fftSize = this.analyserNode.fftSize;
    const binCount = this.analyserNode.frequencyBinCount;

    return {
      sampleRate,
      fftSize,
      binCount,
      nyquist: sampleRate / 2,
      frequencyResolution: sampleRate / fftSize,
    };
  }
}