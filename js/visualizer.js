export class AudioVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    this.width = rect.width;
    this.height = rect.height;

    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear() {
    this.ctx.fillStyle = '#020617';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawIdle(message = 'Chargez un fichier ou lancez la démo pour afficher la FFT') {
    this.clear();
    this.ctx.fillStyle = '#64748b';
    this.ctx.font = '14px system-ui, sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(message, this.width / 2, this.height / 2);
  }

  drawSpectrum(frequencyData, specs) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const paddingTop = 28;
    const paddingBottom = 26;
    const plotHeight = this.height - paddingTop - paddingBottom;
    const binCount = frequencyData.length;

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let step = 1; step <= 3; step++) {
      const y = paddingTop + (plotHeight * step) / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    const barWidth = this.width / binCount;
    let peakValue = 0;
    let peakIndex = 0;

    for (let i = 0; i < binCount; i++) {
      const value = frequencyData[i];
      if (value > peakValue) {
        peakValue = value;
        peakIndex = i;
      }

      const normalized = value / 255;
      const barHeight = normalized * plotHeight;
      const x = i * barWidth;
      const y = paddingTop + (plotHeight - barHeight);

      const hue = 195 + (i / binCount) * 115;
      const lightness = 45 + normalized * 20;
      ctx.fillStyle = `hsl(${hue}, 85%, ${lightness}%)`;

      ctx.fillRect(x, y, Math.ceil(barWidth), barHeight);
    }

    const axisY = this.height - paddingBottom;
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(0, axisY);
    ctx.lineTo(this.width, axisY);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textBaseline = 'top';

    const freqStep = 4000;
    for (let freq = 0; freq <= specs.nyquist; freq += freqStep) {
      const x = (freq / specs.nyquist) * this.width;
      const label = freq === 0 ? '0 Hz' : `${freq / 1000} kHz`;

      ctx.textAlign = freq === 0 ? 'left' : 'center';
      ctx.fillText(label, freq === 0 ? 4 : x, axisY + 6);
    }

    if (peakValue > 10) {
      const peakFreq = Math.round(peakIndex * specs.frequencyResolution);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(`Pic dominant : ${peakFreq} Hz`, this.width - 10, 8);
    }
  }

  drawWaveform(timeDomainData) {
    this.clear();
    if (!timeDomainData) return;

    const ctx = this.ctx;
    const midY = this.height / 2;

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(this.width, midY);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();

    const sliceWidth = this.width / timeDomainData.length;
    let x = 0;

    for (let i = 0; i < timeDomainData.length; i++) {
      const normalized = timeDomainData[i] / 128.0;
      const y = (normalized * this.height) / 2;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
      x += sliceWidth;
    }

    ctx.stroke();
  }
}