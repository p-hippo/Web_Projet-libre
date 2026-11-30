export class AudioVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.particles = [];
    this.shakeIntensity = 1;
    this.shakePad = 64;

    this.resize();
    this.initParticles(75);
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

  setShakeIntensity(factor) {
    this.shakeIntensity = Number(factor);
  }


  initParticles(count) {
    this.particles = [];
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle(true));
    }
  }


  createParticle(randomDistance = false) {
    const maxDist = Math.hypot(this.width, this.height) * 0.55;
    const baseRadius = Math.min(this.width, this.height) * 0.18;
    return {
      angle: Math.random() * Math.PI * 2,
      distance: randomDistance ? baseRadius + Math.random() * maxDist : baseRadius,
      speed: 0.4 + Math.random() * 1.1,
      size: 1 + Math.random() * 2.2,
      alpha: 0.25 + Math.random() * 0.65,
    };
  }


  hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean;
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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

  getBassEnergy(frequencyData) {
    const bassBins = Math.min(12, frequencyData.length);
    let sum = 0;
    for (let i = 0; i < bassBins; i++) {
      sum += frequencyData[i];
    }
    return sum / (bassBins * 255);
  }


  getPeakFrequency(frequencyData, specs) {
    let peakValue = 0;
    let peakIndex = 0;
    for (let i = 0; i < frequencyData.length; i++) {
      if (frequencyData[i] > peakValue) {
        peakValue = frequencyData[i];
        peakIndex = i;
      }
    }
    return peakValue > 10 ? Math.round(peakIndex * specs.frequencyResolution) : 0;
  }


  sampleSymmetricSpectrum(frequencyData, halfPoints, exponent = 1.45, rangeRatio = 0.45) {
    const maxBin = Math.max(halfPoints, Math.floor(frequencyData.length * rangeRatio));
    const sampled = new Float32Array(halfPoints);

    for (let i = 0; i < halfPoints; i++) {
      const ratio = Math.pow(i / (halfPoints - 1), exponent);
      const binIndex = Math.min(maxBin - 1, Math.floor(ratio * maxBin));
      sampled[i] = frequencyData[binIndex] / 255;
    }

    const smoothed = new Float32Array(halfPoints);
    for (let i = 0; i < halfPoints; i++) {
      const prev = sampled[Math.max(0, i - 1)];
      const curr = sampled[i];
      const next = sampled[Math.min(halfPoints - 1, i + 1)];
      smoothed[i] = prev * 0.25 + curr * 0.5 + next * 0.25;
    }

    return smoothed;
  }


  drawBackdrop(cx, cy, bass, color, tintStrength = 0) {
    const ctx = this.ctx;
    const pad = this.shakePad;

    const bgGrad = ctx.createRadialGradient(
      cx,
      cy,
      20,
      cx,
      cy,
      Math.max(this.width, this.height) * 0.62
    );
    bgGrad.addColorStop(
      0,
      tintStrength > 0
        ? this.hexToRgba(color, 0.08 + bass * tintStrength)
        : `rgba(255, 255, 255, ${0.04 + bass * 0.1})`
    );
    bgGrad.addColorStop(0.45, '#090d1f');
    bgGrad.addColorStop(1, '#020617');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-pad, -pad, this.width + pad * 2, this.height + pad * 2);
  }

  applyCameraTransform(cx, cy, bass, threshold, baseMaxShake, zoomFactor = 0, rotFactor = 0.001) {
    const ctx = this.ctx;
    const maxShake = baseMaxShake * this.shakeIntensity;
    const shakePower = bass > threshold && maxShake > 0
      ? Math.pow((bass - threshold) / (1 - threshold), 1.6) * maxShake
      : 0;
    const shakeX = (Math.random() * 2 - 1) * shakePower;
    const shakeY = (Math.random() * 2 - 1) * shakePower;
    const shakeRotation = (Math.random() * 2 - 1) * Math.min(shakePower, 20) * rotFactor;
    const scale = 1 + zoomFactor;

    ctx.translate(cx + shakeX, cy + shakeY);
    ctx.rotate(shakeRotation);
    if (scale !== 1) {
      ctx.scale(scale, scale);
    }
    ctx.translate(-cx, -cy);
  }


  updateAndDrawParticles(cx, cy, bass, color) {
    const ctx = this.ctx;
    const maxDist = Math.hypot(this.width, this.height) * 0.58;
    const boost = 1 + Math.pow(bass, 2) * 14;

    ctx.save();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.distance += p.speed * boost;

      if (p.distance > maxDist) {
        this.particles[i] = this.createParticle(false);
        continue;
      }

      const x = cx + Math.cos(p.angle) * p.distance;
      const y = cy + Math.sin(p.angle) * p.distance;
      const fade = Math.min(1, (maxDist - p.distance) / 100);

      ctx.globalAlpha = p.alpha * fade;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, p.size * (1 + bass * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  buildNcsPoints(cx, cy, radius, maxSpike, halfSpectrum) {
    const halfCount = halfSpectrum.length;
    const totalCount = halfCount * 2;
    const points = [];

    for (let i = 0; i < totalCount; i++) {
      const mirrorIndex = i < halfCount ? i : totalCount - 1 - i;
      const amplitude = Math.pow(halfSpectrum[mirrorIndex], 1.25);
      const angle = (i / totalCount) * Math.PI * 2 - Math.PI / 2;
      const r = radius + amplitude * maxSpike;

      points.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        angle,
        amplitude,
      });
    }

    return points;
  }


  traceSmoothClosedPath(points) {
    const ctx = this.ctx;
    const len = points.length;
    if (len < 3) return;

    const firstMidX = (points[len - 1].x + points[0].x) / 2;
    const firstMidY = (points[len - 1].y + points[0].y) / 2;

    ctx.beginPath();
    ctx.moveTo(firstMidX, firstMidY);

    for (let i = 0; i < len; i++) {
      const curr = points[i];
      const next = points[(i + 1) % len];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
    }

    ctx.closePath();
  }


  drawNCS(frequencyData, specs, color = '#00f2ff') {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height * 0.5;
    const bass = this.getBassEnergy(frequencyData);

    ctx.save();
    this.applyCameraTransform(cx, cy, bass, 0.45, 14, 0, 0.001);
    this.drawBackdrop(cx, cy, bass, color, 0);
    this.updateAndDrawParticles(cx, cy, bass, color);

    const minDim = Math.min(this.width, this.height);
    const baseRadius = minDim * 0.195;
    const radius = baseRadius + Math.pow(bass, 1.5) * 24;
    const maxSpike = minDim * 0.2;

    const halfSpectrum = this.sampleSymmetricSpectrum(frequencyData, 64);
    const outerPoints = this.buildNcsPoints(cx, cy, radius, maxSpike, halfSpectrum);
    const secondaryPoints = this.buildNcsPoints(cx, cy, radius + 3, maxSpike * 0.65, halfSpectrum);

    ctx.save();
    this.traceSmoothClosedPath(outerPoints);
    ctx.shadowColor = color;
    ctx.shadowBlur = 24 + bass * 18;
    ctx.fillStyle = this.hexToRgba(color, 0.16);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    this.traceSmoothClosedPath(secondaryPoints);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < outerPoints.length; i += 2) {
      const p = outerPoints[i];
      if (p.amplitude < 0.04) continue;
      const startX = cx + Math.cos(p.angle) * radius;
      const startY = cy + Math.sin(p.angle) * radius;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#020617';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();

    const peakFreq = this.getPeakFrequency(frequencyData, specs);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(baseRadius * 0.34)}px system-ui, sans-serif`;
    ctx.fillText('FFT', cx, cy - 8);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${peakFreq} Hz`, cx, cy + 16);
    ctx.restore();

    ctx.restore();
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
