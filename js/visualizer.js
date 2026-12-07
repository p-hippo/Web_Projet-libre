export class AudioVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.particles = [];
    this.bokehParticles = [];
    this.trapLayerBuffers = [];
    this.monstercatBuffer = null;
    this.ringRotation = 0;
    this.backgroundImage = null;
    this.backgroundObjectUrl = null;
    this.blurredBgCanvas = null;
    this.logoImage = null;
    this.logoObjectUrl = null;
    this.trackTitle = '';
    this.hoverProgress = null;
    this.blurAmount = 14;
    this.shakeIntensity = 1;
    this.shakePad = 64;

    this.resize();
    this.initParticles(75);
    this.initBokehParticles(55);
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
    this.updateBlurredBackground();
  }

  setTrackTitle(title) {
    this.trackTitle = title || '';
  }

  setHoverProgress(ratio) {
    this.hoverProgress = ratio;
  }

  setBlurAmount(px) {
    this.blurAmount = Number(px);
    this.updateBlurredBackground();
  }

  setShakeIntensity(factor) {
    this.shakeIntensity = Number(factor);
  }

  setBackgroundImage(file) {
    return new Promise((resolve, reject) => {
      if (this.backgroundObjectUrl) {
        URL.revokeObjectURL(this.backgroundObjectUrl);
      }

      const url = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        this.backgroundObjectUrl = url;
        this.backgroundImage = img;
        this.updateBlurredBackground();
        resolve();
      };

      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };

      img.src = url;
    });
  }

  clearBackgroundImage() {
    if (this.backgroundObjectUrl) {
      URL.revokeObjectURL(this.backgroundObjectUrl);
      this.backgroundObjectUrl = null;
    }
    this.backgroundImage = null;
    this.blurredBgCanvas = null;
  }

  setLogoImage(file) {
    return new Promise((resolve, reject) => {
      if (this.logoObjectUrl) {
        URL.revokeObjectURL(this.logoObjectUrl);
      }

      const url = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        this.logoObjectUrl = url;
        this.logoImage = img;
        resolve();
      };

      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };

      img.src = url;
    });
  }

  clearLogoImage() {
    if (this.logoObjectUrl) {
      URL.revokeObjectURL(this.logoObjectUrl);
      this.logoObjectUrl = null;
    }
    this.logoImage = null;
  }

  updateBlurredBackground() {
    if (!this.backgroundImage || this.width === 0 || this.height === 0) {
      this.blurredBgCanvas = null;
      return;
    }

    const pad = this.shakePad;
    const targetW = Math.ceil(this.width + pad * 2);
    const targetH = Math.ceil(this.height + pad * 2);

    const offscreen = this.blurredBgCanvas || document.createElement('canvas');
    offscreen.width = targetW;
    offscreen.height = targetH;
    const offCtx = offscreen.getContext('2d');

    const imgRatio = this.backgroundImage.width / this.backgroundImage.height;
    const canvasRatio = targetW / targetH;
    const blurBleed = Math.max(16, this.blurAmount * 2);

    let drawW;
    let drawH;
    if (imgRatio > canvasRatio) {
      drawH = targetH + blurBleed * 2;
      drawW = drawH * imgRatio;
    } else {
      drawW = targetW + blurBleed * 2;
      drawH = drawW / imgRatio;
    }

    const offsetX = (targetW - drawW) / 2;
    const offsetY = (targetH - drawH) / 2;

    offCtx.clearRect(0, 0, targetW, targetH);
    offCtx.filter = this.blurAmount > 0
      ? `blur(${this.blurAmount}px) brightness(0.45)`
      : 'brightness(0.45)';
    offCtx.drawImage(this.backgroundImage, offsetX, offsetY, drawW, drawH);
    offCtx.filter = 'none';

    this.blurredBgCanvas = offscreen;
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

  initBokehParticles(count) {
    this.bokehParticles = [];
    for (let i = 0; i < count; i++) {
      this.bokehParticles.push(this.createBokehParticle(true));
    }
  }

  createBokehParticle(randomY = false) {
    return {
      x: Math.random(),
      y: randomY ? Math.random() : 1.05 + Math.random() * 0.15,
      speedY: 0.0007 + Math.random() * 0.0018,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.01 + Math.random() * 0.02,
      driftAmp: 0.0004 + Math.random() * 0.001,
      radius: 1.8 + Math.random() * 4.5,
      alpha: 0.15 + Math.random() * 0.55,
      tinted: Math.random() > 0.45,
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

  hexToHsl(hex) {
    const clean = hex.replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean;
    const num = parseInt(full, 16);
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) {
        h = (g - b) / d + (g < b ? 6 : 0);
      } else if (max === g) {
        h = (b - r) / d + 2;
      } else {
        h = (r - g) / d + 4;
      }
      h *= 60;
    }

    return { h, s: s * 100, l: l * 100 };
  }

  isSpectrumColor(color) {
    return color === 'spectrum';
  }

  getFrequencyColor(ratio, alpha = 1, lightness = 56) {
    const clamped = Math.min(1, Math.max(0, ratio));
    const hue = clamped * 290;
    return `hsla(${hue}, 95%, ${lightness}%, ${alpha})`;
  }

  hslToHex(h, s, l) {
    const sat = s / 100;
    const light = l / 100;
    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = light - c / 2;

    let r = 0;
    let g = 0;
    let b = 0;
    if (h < 60) {
      r = c; g = x; b = 0;
    } else if (h < 120) {
      r = x; g = c; b = 0;
    } else if (h < 180) {
      r = 0; g = c; b = x;
    } else if (h < 240) {
      r = 0; g = x; b = c;
    } else if (h < 300) {
      r = x; g = 0; b = c;
    } else {
      r = c; g = 0; b = x;
    }

    const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  getSpectralAccentColor(frequencyData) {
    if (!frequencyData || frequencyData.length === 0) return '#00f2ff';
    const maxBin = Math.max(1, Math.floor(frequencyData.length * 0.45));
    let weightedSum = 0;
    let totalEnergy = 0;

    for (let i = 0; i < maxBin; i++) {
      const v = frequencyData[i];
      weightedSum += i * v;
      totalEnergy += v;
    }

    if (totalEnergy < 1) return '#00f2ff';
    const centroidRatio = Math.min(1, Math.pow(weightedSum / (totalEnergy * maxBin), 0.72));
    return this.hslToHex(centroidRatio * 290, 92, 56);
  }

  getAngleFrequencyRatio(angle) {
    let diff = (angle + Math.PI / 2) % (Math.PI * 2);
    if (diff < 0) diff += Math.PI * 2;
    const dist = diff <= Math.PI ? diff : Math.PI * 2 - diff;
    return dist / Math.PI;
  }

  createRadialSpectrumGradient(cx, cy, alpha = 1, hueShift = 0, lightness = 56) {
    const ctx = this.ctx;
    const stops = [
      [0.0, 0],
      [0.125, 42],
      [0.25, 138],
      [0.375, 198],
      [0.5, 288],
      [0.625, 198],
      [0.75, 138],
      [0.875, 42],
      [1.0, 0],
    ];

    if (typeof ctx.createConicGradient === 'function') {
      const grad = ctx.createConicGradient(-Math.PI / 2, cx, cy);
      for (const [offset, baseHue] of stops) {
        const hue = (baseHue + hueShift + 360) % 360;
        grad.addColorStop(offset, `hsla(${hue}, 95%, ${lightness}%, ${alpha})`);
      }
      return grad;
    }

    const span = Math.min(this.width, this.height) * 0.42;
    const grad = ctx.createLinearGradient(cx, cy - span, cx, cy + span);
    for (let i = 0; i <= 4; i++) {
      const offset = i / 4;
      const hue = (stops[i][1] + hueShift + 360) % 360;
      grad.addColorStop(offset, `hsla(${hue}, 95%, ${lightness}%, ${alpha})`);
    }
    return grad;
  }

  createHorizontalSpectrumGradient(x0, x1, alpha = 1, mirrored = false, lightness = 56) {
    const grad = this.ctx.createLinearGradient(x0, 0, x1, 0);
    if (mirrored) {
      grad.addColorStop(0.0, `hsla(288, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.18, `hsla(198, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.35, `hsla(138, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.5, `hsla(12, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.65, `hsla(138, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.82, `hsla(198, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(1.0, `hsla(288, 95%, ${lightness}%, ${alpha})`);
    } else {
      grad.addColorStop(0.0, `hsla(0, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.22, `hsla(42, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.48, `hsla(142, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(0.74, `hsla(200, 95%, ${lightness}%, ${alpha})`);
      grad.addColorStop(1.0, `hsla(288, 95%, ${lightness}%, ${alpha})`);
    }
    return grad;
  }

  clear() {
    this.ctx.fillStyle = '#020617';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawIdle(message = 'Chargez un fichier ou lancez la démo pour afficher la FFT') {
    this.clear();
    if (this.blurredBgCanvas) {
      const pad = this.shakePad;
      this.ctx.drawImage(
        this.blurredBgCanvas,
        -pad,
        -pad,
        this.width + pad * 2,
        this.height + pad * 2
      );
    }
    this.ctx.fillStyle = this.blurredBgCanvas ? '#e2e8f0' : '#64748b';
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

    if (this.blurredBgCanvas) {
      ctx.drawImage(
        this.blurredBgCanvas,
        -pad,
        -pad,
        this.width + pad * 2,
        this.height + pad * 2
      );
      const overlayGrad = ctx.createRadialGradient(
        cx,
        cy,
        20,
        cx,
        cy,
        Math.max(this.width, this.height) * 0.65
      );
      overlayGrad.addColorStop(
        0,
        tintStrength > 0
          ? this.hexToRgba(color, bass * tintStrength)
          : `rgba(255, 255, 255, ${bass * 0.12})`
      );
      overlayGrad.addColorStop(1, 'rgba(2, 6, 23, 0.58)');
      ctx.fillStyle = overlayGrad;
      ctx.fillRect(-pad, -pad, this.width + pad * 2, this.height + pad * 2);
      return;
    }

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

  updateAndDrawParticles(cx, cy, bass, color, streakMode = false) {
    const ctx = this.ctx;
    const isSpectrum = this.isSpectrumColor(color);
    const maxDist = Math.hypot(this.width, this.height) * 0.58;
    const boost = streakMode
      ? 1.2 + Math.pow(bass, 2.2) * 24
      : 1 + Math.pow(bass, 2) * 14;

    ctx.save();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const prevDist = p.distance;
      p.distance += p.speed * boost;

      if (p.distance > maxDist) {
        this.particles[i] = this.createParticle(false);
        continue;
      }

      const x = cx + Math.cos(p.angle) * p.distance;
      const y = cy + Math.sin(p.angle) * p.distance;
      const fade = Math.min(1, (maxDist - p.distance) / 100);
      const particleColor = isSpectrum
        ? this.getFrequencyColor(this.getAngleFrequencyRatio(p.angle), 1, 60)
        : color;

      ctx.globalAlpha = p.alpha * fade;

      if (streakMode) {
        const tailDist = Math.max(0, prevDist - p.speed * (1.8 + bass * 8));
        const tx = cx + Math.cos(p.angle) * tailDist;
        const ty = cy + Math.sin(p.angle) * tailDist;
        ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : particleColor;
        ctx.lineWidth = p.size * (0.7 + bass * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else {
        ctx.fillStyle = particleColor;
        ctx.beginPath();
        ctx.arc(x, y, p.size * (1 + bass * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  updateAndDrawBokeh(bass, color, mirrored = false) {
    const ctx = this.ctx;
    const isSpectrum = this.isSpectrumColor(color);
    const speedBoost = 1 + Math.pow(bass, 1.8) * 3.8;

    ctx.save();
    for (let i = 0; i < this.bokehParticles.length; i++) {
      const p = this.bokehParticles[i];
      p.driftPhase += p.driftSpeed;
      p.y -= p.speedY * speedBoost;
      p.x += Math.sin(p.driftPhase) * p.driftAmp;

      if (p.y < -0.08 || p.x < -0.05 || p.x > 1.05) {
        this.bokehParticles[i] = this.createBokehParticle(false);
        continue;
      }

      const px = p.x * this.width;
      const py = p.y * this.height;
      const r = p.radius * (1 + bass * 0.35);
      const edgeFade = Math.min(1, p.y * 3, (1 - p.y) * 4);
      const alpha = Math.max(0, p.alpha * edgeFade);

      const grad = ctx.createRadialGradient(px, py, 0, px, py, r * 2.2);
      let fill;
      if (!p.tinted) {
        fill = `rgba(255, 255, 255, ${alpha})`;
      } else if (isSpectrum) {
        const freqRatio = mirrored ? Math.min(1, Math.abs(p.x - 0.5) * 2) : p.x;
        fill = this.getFrequencyColor(freqRatio, alpha, 62);
      } else {
        fill = this.hexToRgba(color, alpha);
      }
      grad.addColorStop(0, fill);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r * 2.2, 0, Math.PI * 2);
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

  drawLogoInCircle(cx, cy, radius) {
    const ctx = this.ctx;
    const img = this.logoImage;
    const diameter = radius * 2;
    const imgRatio = img.width / img.height;

    let drawW;
    let drawH;
    if (imgRatio > 1) {
      drawH = diameter;
      drawW = diameter * imgRatio;
    } else {
      drawW = diameter;
      drawH = diameter / imgRatio;
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.restore();
  }

  drawLogoInSquare(x, y, size) {
    const ctx = this.ctx;
    const img = this.logoImage;
    const imgRatio = img.width / img.height;

    let drawW;
    let drawH;
    if (imgRatio > 1) {
      drawH = size;
      drawW = size * imgRatio;
    } else {
      drawW = size;
      drawH = size / imgRatio;
    }

    const offsetX = x + (size - drawW) / 2;
    const offsetY = y + (size - drawH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, size, size);
    ctx.clip();
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    ctx.restore();
  }

  getProgressBarBounds() {
    const marginX = Math.max(20, this.width * 0.05);
    const barWidth = this.width - marginX * 2;
    const barHeight = Math.max(3, Math.min(5, this.height * 0.0075));
    const barY = this.height - Math.max(18, this.height * 0.042);
    const hitPaddingY = 14;

    return {
      x: marginX,
      y: barY,
      width: barWidth,
      height: barHeight,
      hitTop: barY - hitPaddingY,
      hitBottom: barY + barHeight + hitPaddingY,
    };
  }

  getProgressRatioAtPoint(x, y, ignoreVerticalBounds = false) {
    if (this.width === 0 || this.height === 0) return null;

    const bounds = this.getProgressBarBounds();
    if (bounds.width <= 0) return null;

    if (!ignoreVerticalBounds) {
      const withinY = y >= bounds.hitTop && y <= bounds.hitBottom;
      const withinX = x >= bounds.x - 8 && x <= bounds.x + bounds.width + 8;
      if (!withinY || !withinX) return null;
    }

    const ratio = (x - bounds.x) / bounds.width;
    return Math.min(1, Math.max(0, ratio));
  }

  formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }

  truncateText(text, maxWidth) {
    if (!text || maxWidth <= 0) return '';
    if (this.ctx.measureText(text).width <= maxWidth) return text;

    let end = text.length;
    while (end > 1 && this.ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth) {
      end--;
    }
    return `${text.slice(0, end)}…`;
  }

  drawNcsOverlay(color, playback, showTitle = true, accentColor = null) {
    const ctx = this.ctx;
    const currentTime = playback ? playback.currentTime : 0;
    const duration = playback ? playback.duration : 0;
    const progress = duration > 0 && Number.isFinite(duration)
      ? Math.min(1, Math.max(0, currentTime / duration))
      : 0;

    const bounds = this.getProgressBarBounds();
    const isHovering = this.hoverProgress !== null;
    const barHeight = isHovering ? bounds.height * 1.45 : bounds.height;
    const barY = bounds.y - (barHeight - bounds.height) / 2;
    const scrimHeight = Math.max(76, this.height * 0.18);

    ctx.save();

    const scrim = ctx.createLinearGradient(0, this.height - scrimHeight, 0, this.height);
    scrim.addColorStop(0, 'rgba(2, 6, 23, 0)');
    scrim.addColorStop(1, 'rgba(2, 6, 23, 0.72)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, this.height - scrimHeight, this.width, scrimHeight);

    const titleSize = Math.round(Math.max(12, Math.min(20, this.height * 0.03)));
    const timeSize = Math.round(Math.max(11, Math.min(15, this.height * 0.022)));
    const textY = bounds.y - Math.max(10, bounds.height * 2.4);

    const displayTime = isHovering && duration > 0 && Number.isFinite(duration)
      ? this.hoverProgress * duration
      : currentTime;
    const timeLabel = `${this.formatTime(displayTime)} / ${this.formatTime(duration)}`;
    ctx.font = `500 ${timeSize}px system-ui, sans-serif`;
    const timeWidth = ctx.measureText(timeLabel).width;

    ctx.fillStyle = isHovering ? '#f8fafc' : 'rgba(203, 213, 225, 0.78)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(timeLabel, this.width - bounds.x, textY);

    if (showTitle && this.trackTitle) {
      ctx.font = `600 ${titleSize}px system-ui, sans-serif`;
      const maxTitleWidth = bounds.width - timeWidth - 16;
      const displayTitle = this.truncateText(this.trackTitle, maxTitleWidth);

      ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(2, 6, 23, 0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText(displayTitle, bounds.x, textY);
      ctx.shadowBlur = 0;
    }

    const radius = barHeight / 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(bounds.x, barY, bounds.width, barHeight, radius);
    ctx.fill();

    if (isHovering && this.hoverProgress > 0) {
      const hoverWidth = Math.max(barHeight, bounds.width * this.hoverProgress);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.roundRect(bounds.x, barY, hoverWidth, barHeight, radius);
      ctx.fill();
    }

    if (progress > 0 || isHovering) {
      const fillWidth = Math.max(barHeight, bounds.width * progress);
      const isSpectrum = this.isSpectrumColor(color);
      ctx.save();
      ctx.fillStyle = isSpectrum
        ? this.createHorizontalSpectrumGradient(bounds.x, bounds.x + bounds.width, 1)
        : color;
      ctx.shadowColor = isSpectrum ? (accentColor || '#00f2ff') : color;
      ctx.shadowBlur = 10;
      if (progress > 0) {
        ctx.beginPath();
        ctx.roundRect(bounds.x, barY, fillWidth, barHeight, radius);
        ctx.fill();
      }

      const knobX = bounds.x + bounds.width * progress;
      const knobRadius = isHovering ? barHeight * 1.15 : barHeight * 0.95;
      ctx.beginPath();
      ctx.arc(knobX, barY + radius, knobRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  drawNCS(frequencyData, specs, color = '#00f2ff', playback = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height * 0.465;
    const bass = this.getBassEnergy(frequencyData);
    const isSpectrum = this.isSpectrumColor(color);
    const accentColor = isSpectrum ? this.getSpectralAccentColor(frequencyData) : color;

    ctx.save();
    this.applyCameraTransform(cx, cy, bass, 0.45, 14, 0, 0.001);
    this.drawBackdrop(cx, cy, bass, accentColor, isSpectrum ? 0.16 : 0);
    this.updateAndDrawParticles(cx, cy, bass, color, false);

    const minDim = Math.min(this.width, this.height);
    const baseRadius = minDim * 0.195;
    const radius = baseRadius + Math.pow(bass, 1.5) * 24;
    const maxSpike = minDim * 0.2;

    const halfSpectrum = this.sampleSymmetricSpectrum(frequencyData, 64);
    const outerPoints = this.buildNcsPoints(cx, cy, radius, maxSpike, halfSpectrum);
    const secondaryPoints = this.buildNcsPoints(cx, cy, radius + 3, maxSpike * 0.65, halfSpectrum);

    ctx.save();
    this.traceSmoothClosedPath(outerPoints);
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 24 + bass * 18;
    ctx.fillStyle = isSpectrum
      ? this.createRadialSpectrumGradient(cx, cy, 0.22)
      : this.hexToRgba(color, 0.16);
    ctx.fill();
    ctx.strokeStyle = isSpectrum
      ? this.createRadialSpectrumGradient(cx, cy, 1)
      : color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    this.traceSmoothClosedPath(secondaryPoints);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < outerPoints.length; i += 2) {
      const p = outerPoints[i];
      if (p.amplitude < 0.04) continue;
      if (isSpectrum) {
        ctx.strokeStyle = this.getFrequencyColor(this.getAngleFrequencyRatio(p.angle), 0.92, 72);
      }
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

    if (this.logoImage) {
      this.drawLogoInCircle(cx, cy, radius);
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = isSpectrum
      ? this.createRadialSpectrumGradient(cx, cy, 1, 0, 68)
      : '#ffffff';
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();

    if (!this.logoImage) {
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
    }

    ctx.restore();

    this.drawNcsOverlay(color, playback, true, accentColor);
  }

  drawTrapNation(frequencyData, specs, color = '#ff6b00', playback = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height * 0.465;
    const bass = this.getBassEnergy(frequencyData);
    const isSpectrum = this.isSpectrumColor(color);
    const accentColor = isSpectrum ? this.getSpectralAccentColor(frequencyData) : color;

    ctx.save();
    this.applyCameraTransform(
      cx,
      cy,
      bass,
      0.42,
      16,
      Math.pow(bass, 1.9) * 0.05,
      0.0011
    );
    this.drawBackdrop(cx, cy, bass, accentColor, 0.18);
    this.updateAndDrawParticles(cx, cy, bass, isSpectrum ? color : '#ffffff', false);

    const minDim = Math.min(this.width, this.height);
    const baseRadius = minDim * 0.185;
    const radius = baseRadius + Math.pow(bass, 1.45) * 26;
    const maxSpike = minDim * 0.19;

    const halfCount = 64;
    const rawSpectrum = this.sampleSymmetricSpectrum(frequencyData, halfCount, 1.35, 0.44);

    const baseHsl = this.hexToHsl(accentColor);
    const isNeutral = !isSpectrum && baseHsl.s < 12;
    const rainbowFallback = ['#ff007f', '#7c3aed', '#00d9ff', '#ff9900', '#ffffff'];

    const layerSpecs = [
      { scale: 1.48, attack: 0.42, decay: 0.08, hueShift: 135, alpha: 0.85, blur: 20 },
      { scale: 1.3, attack: 0.54, decay: 0.12, hueShift: 65, alpha: 0.9, blur: 16 },
      { scale: 1.14, attack: 0.68, decay: 0.18, hueShift: 0, alpha: 0.94, blur: 14 },
      { scale: 0.98, attack: 0.82, decay: 0.28, hueShift: -45, alpha: 0.96, blur: 10 },
      { scale: 0.82, attack: 0.95, decay: 0.45, isWhite: true, alpha: 1, blur: 8 },
    ];

    if (this.trapLayerBuffers.length !== layerSpecs.length) {
      this.trapLayerBuffers = layerSpecs.map(() => new Float32Array(halfCount));
    }

    for (let l = 0; l < layerSpecs.length; l++) {
      const cfg = layerSpecs[l];
      const buf = this.trapLayerBuffers[l];

      for (let i = 0; i < halfCount; i++) {
        const target = rawSpectrum[i];
        const rate = target > buf[i] ? cfg.attack : cfg.decay;
        buf[i] += (target - buf[i]) * rate;
      }

      let layerFill;
      let layerShadow;
      if (cfg.isWhite) {
        layerFill = '#ffffff';
        layerShadow = isSpectrum ? accentColor : '#ffffff';
      } else if (isSpectrum) {
        layerFill = this.createRadialSpectrumGradient(
          cx,
          cy,
          1,
          cfg.hueShift * 0.22,
          50 + l * 3
        );
        layerShadow = accentColor;
      } else if (isNeutral) {
        layerFill = rainbowFallback[l];
        layerShadow = rainbowFallback[l];
      } else {
        const shiftedHue = (baseHsl.h + cfg.hueShift + 360) % 360;
        const sat = Math.max(78, baseHsl.s);
        const light = Math.min(62, Math.max(48, baseHsl.l));
        layerFill = `hsl(${shiftedHue}, ${sat}%, ${light}%)`;
        layerShadow = layerFill;
      }

      const layerRadius = radius + (layerSpecs.length - 1 - l) * 2.5;
      const points = this.buildNcsPoints(cx, cy, layerRadius, maxSpike * cfg.scale, buf);

      ctx.save();
      this.traceSmoothClosedPath(points);
      ctx.globalAlpha = cfg.alpha;
      ctx.fillStyle = layerFill;
      ctx.shadowColor = layerShadow;
      ctx.shadowBlur = cfg.blur + bass * 10;
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#020617';
    ctx.fill();
    ctx.restore();

    if (this.logoImage) {
      this.drawLogoInCircle(cx, cy, radius);
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = isSpectrum
      ? this.createRadialSpectrumGradient(cx, cy, 1, 0, 66)
      : '#ffffff';
    ctx.shadowColor = isNeutral ? '#00d9ff' : accentColor;
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();

    if (!this.logoImage) {
      const peakFreq = this.getPeakFrequency(frequencyData, specs);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(baseRadius * 0.34)}px system-ui, sans-serif`;
      ctx.fillText('TRAP', cx, cy - 8);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(`${peakFreq} Hz`, cx, cy + 16);
      ctx.restore();
    }

    ctx.restore();

    this.drawNcsOverlay(isNeutral ? '#00d9ff' : color, playback, true, accentColor);
  }

  drawDSG(frequencyData, specs, color = '#ef4444', playback = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height * 0.465;
    const bass = this.getBassEnergy(frequencyData);
    const isSpectrum = this.isSpectrumColor(color);
    const accentColor = isSpectrum ? this.getSpectralAccentColor(frequencyData) : color;

    this.ringRotation += 0.005 + Math.pow(bass, 2) * 0.045;

    ctx.save();
    this.applyCameraTransform(
      cx,
      cy,
      bass,
      0.36,
      20,
      Math.pow(bass, 2.1) * 0.075,
      0.0014
    );
    this.drawBackdrop(cx, cy, bass, accentColor, 0.24);
    this.updateAndDrawParticles(cx, cy, bass, color, true);

    const minDim = Math.min(this.width, this.height);
    const baseRadius = minDim * 0.185;
    const radius = baseRadius + Math.pow(bass, 1.4) * 28;
    const maxBarLen = minDim * 0.22;

    const halfCount = 60;
    const totalBars = halfCount * 2;
    const halfSpectrum = this.sampleSymmetricSpectrum(frequencyData, halfCount, 1.35, 0.5);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.ringRotation);
    ctx.strokeStyle = isSpectrum
      ? this.createRadialSpectrumGradient(0, 0, 0.45 + bass * 0.45)
      : this.hexToRgba(color, 0.35 + bass * 0.45);
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12 + bass * 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    const barThickness = Math.max(2, (2 * Math.PI * radius) / totalBars * 0.58);
    ctx.lineCap = 'butt';

    for (let i = 0; i < totalBars; i++) {
      const mirrorIndex = i < halfCount ? i : totalBars - 1 - i;
      const amp = Math.pow(halfSpectrum[mirrorIndex], 1.15);
      const angle = (i / totalBars) * Math.PI * 2 - Math.PI / 2;
      const barLen = 4 + amp * maxBarLen;

      const innerR = radius + 6;
      const outerR = innerR + barLen;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const x1 = cx + cos * innerR;
      const y1 = cy + sin * innerR;
      const x2 = cx + cos * outerR;
      const y2 = cy + sin * outerR;

      const barColor = isSpectrum
        ? this.getFrequencyColor(mirrorIndex / (halfCount - 1), 1, 52 + amp * 12)
        : color;

      ctx.strokeStyle = barColor;
      ctx.lineWidth = barThickness;
      ctx.shadowColor = barColor;
      ctx.shadowBlur = 12 + amp * 16;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      if (amp > 0.18) {
        const capStart = outerR - Math.min(6, barLen * 0.25);
        ctx.strokeStyle = '#ffffff';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.moveTo(cx + cos * capStart, cy + sin * capStart);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    ctx.restore();

    if (bass > 0.58) {
      const glitchOffset = (bass - 0.58) * 14 * this.shakeIntensity;
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#00f2ff';
      ctx.beginPath();
      ctx.arc(cx - glitchOffset, cy, radius + 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ff0055';
      ctx.beginPath();
      ctx.arc(cx + glitchOffset, cy, radius + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#020617';
    ctx.fill();
    ctx.restore();

    if (this.logoImage) {
      this.drawLogoInCircle(cx, cy, radius);
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = isSpectrum
      ? this.createRadialSpectrumGradient(cx, cy, 1)
      : color;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 22 + bass * 20;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.restore();

    if (!this.logoImage) {
      const peakFreq = this.getPeakFrequency(frequencyData, specs);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 12;
      ctx.font = `900 ${Math.round(baseRadius * 0.36)}px system-ui, sans-serif`;
      ctx.fillText('DSG', cx, cy - 8);

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(`${peakFreq} Hz`, cx, cy + 16);
      ctx.restore();
    }

    ctx.restore();

    this.drawNcsOverlay(color, playback, true, accentColor);
  }

  drawSyrex(frequencyData, specs, color = '#f472b6', playback = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const bass = this.getBassEnergy(frequencyData);
    const isSpectrum = this.isSpectrumColor(color);
    const accentColor = isSpectrum ? this.getSpectralAccentColor(frequencyData) : color;

    ctx.save();
    this.applyCameraTransform(
      cx,
      cy,
      bass,
      0.52,
      6,
      Math.pow(bass, 1.5) * 0.04,
      0.0004
    );
    this.drawBackdrop(cx, cy, bass, accentColor, 0.16);
    this.updateAndDrawBokeh(bass, color, true);

    const minDim = Math.min(this.width, this.height);

    if (this.logoImage) {
      const logoRadius = minDim * 0.145 + Math.pow(bass, 1.6) * 10;
      const logoY = this.height * 0.34;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, logoY, logoRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#020617';
      ctx.fill();
      ctx.restore();

      this.drawLogoInCircle(cx, logoY, logoRadius);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, logoY, logoRadius, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isSpectrum
        ? this.createRadialSpectrumGradient(cx, logoY, 0.95, 0, 68)
        : 'rgba(255, 255, 255, 0.92)';
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 18 + bass * 16;
      ctx.stroke();
      ctx.restore();
    }

    const halfBars = 36;
    const totalBars = halfBars * 2;
    const halfSpectrum = this.sampleSymmetricSpectrum(frequencyData, halfBars, 1.5, 0.42);

    const marginX = Math.max(24, this.width * 0.08);
    const totalWidth = this.width - marginX * 2;
    const slotWidth = totalWidth / totalBars;
    const barWidth = Math.max(2, Math.min(6, slotWidth * 0.52));
    const baseY = this.height * 0.72;
    const maxBarHeight = this.height * 0.29;
    const reflectionRatio = 0.28;

    ctx.save();
    const lineGrad = ctx.createLinearGradient(marginX, baseY, marginX + totalWidth, baseY);
    if (isSpectrum) {
      lineGrad.addColorStop(0, 'hsla(288, 95%, 60%, 0)');
      lineGrad.addColorStop(0.18, 'hsla(200, 95%, 62%, 0.75)');
      lineGrad.addColorStop(0.35, 'hsla(138, 95%, 60%, 0.85)');
      lineGrad.addColorStop(0.5, 'hsla(12, 95%, 64%, 1)');
      lineGrad.addColorStop(0.65, 'hsla(138, 95%, 60%, 0.85)');
      lineGrad.addColorStop(0.82, 'hsla(200, 95%, 62%, 0.75)');
      lineGrad.addColorStop(1, 'hsla(288, 95%, 60%, 0)');
    } else {
      lineGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      lineGrad.addColorStop(0.15, 'rgba(255, 255, 255, 0.55)');
      lineGrad.addColorStop(0.5, '#ffffff');
      lineGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.55)');
      lineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(marginX, baseY);
    ctx.lineTo(marginX + totalWidth, baseY);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    for (let i = 0; i < totalBars; i++) {
      const distFromCenter = Math.abs(i - (totalBars - 1) / 2);
      const specIndex = Math.min(halfBars - 1, Math.floor(distFromCenter));
      const edgeTaper = 1 - Math.pow(distFromCenter / halfBars, 2.2) * 0.35;
      const amp = Math.pow(halfSpectrum[specIndex], 1.2) * edgeTaper;
      const barH = Math.max(3, amp * maxBarHeight);
      const x = marginX + i * slotWidth + (slotWidth - barWidth) / 2;
      const radius = barWidth / 2;
      const freqRatio = specIndex / (halfBars - 1);

      const barMid = isSpectrum
        ? this.getFrequencyColor(freqRatio, 0.95, 58)
        : this.hexToRgba(color, 0.95);
      const barBottom = isSpectrum
        ? this.getFrequencyColor(freqRatio, 0.68, 52)
        : this.hexToRgba(color, 0.65);
      const barGlow = isSpectrum
        ? this.getFrequencyColor(freqRatio, 1, 56)
        : color;

      const barGrad = ctx.createLinearGradient(0, baseY - barH, 0, baseY);
      barGrad.addColorStop(0, '#ffffff');
      barGrad.addColorStop(0.6, barMid);
      barGrad.addColorStop(1, barBottom);

      ctx.fillStyle = barGrad;
      ctx.shadowColor = barGlow;
      ctx.shadowBlur = 10 + amp * 12;
      ctx.beginPath();
      ctx.roundRect(x, baseY - barH, barWidth, barH, [radius, radius, 0, 0]);
      ctx.fill();

      const reflH = barH * reflectionRatio;
      const reflGrad = ctx.createLinearGradient(0, baseY, 0, baseY + reflH);
      reflGrad.addColorStop(
        0,
        isSpectrum ? this.getFrequencyColor(freqRatio, 0.34, 56) : this.hexToRgba(color, 0.32)
      );
      reflGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.shadowBlur = 0;
      ctx.fillStyle = reflGrad;
      ctx.beginPath();
      ctx.roundRect(x, baseY + 1, barWidth, reflH, [0, 0, radius, radius]);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();

    this.drawNcsOverlay(color, playback, true, accentColor);
  }

  drawMonstercat(frequencyData, specs, color = '#00f2ff', playback = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const bass = this.getBassEnergy(frequencyData);
    const isSpectrum = this.isSpectrumColor(color);
    const accentColor = isSpectrum ? this.getSpectralAccentColor(frequencyData) : color;

    ctx.save();
    this.applyCameraTransform(
      cx,
      cy,
      bass,
      0.5,
      8,
      Math.pow(bass, 1.7) * 0.025,
      0.0005
    );
    this.drawBackdrop(cx, cy, bass, accentColor, 0.12);
    this.updateAndDrawBokeh(bass * 0.65, color, false);

    const marginX = Math.max(24, this.width * 0.065);
    const contentWidth = this.width - marginX * 2;
    const baselineY = this.height * 0.58;
    const maxBarHeight = this.height * 0.4;

    const barCount = 64;
    const raw = this.sampleSymmetricSpectrum(frequencyData, barCount, 1.55, 0.48);

    const smoothed = new Float32Array(barCount);
    for (let i = 0; i < barCount; i++) {
      const p2 = raw[Math.max(0, i - 2)];
      const p1 = raw[Math.max(0, i - 1)];
      const c = raw[i];
      const n1 = raw[Math.min(barCount - 1, i + 1)];
      const n2 = raw[Math.min(barCount - 1, i + 2)];
      smoothed[i] = p2 * 0.1 + p1 * 0.22 + c * 0.36 + n1 * 0.22 + n2 * 0.1;
    }

    if (!this.monstercatBuffer || this.monstercatBuffer.length !== barCount) {
      this.monstercatBuffer = new Float32Array(barCount);
    }

    for (let i = 0; i < barCount; i++) {
      const target = Math.pow(smoothed[i], 1.18);
      const rate = target > this.monstercatBuffer[i] ? 0.78 : 0.22;
      this.monstercatBuffer[i] += (target - this.monstercatBuffer[i]) * rate;
    }

    const gap = Math.max(2, Math.min(5, contentWidth * 0.0048));
    const barWidth = Math.max(2, (contentWidth - gap * (barCount - 1)) / barCount);

    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 + bass * 10;

    for (let i = 0; i < barCount; i++) {
      const amp = this.monstercatBuffer[i];
      const barH = Math.max(3, amp * maxBarHeight);
      const x = marginX + i * (barWidth + gap);
      const y = baselineY - barH;
      if (isSpectrum) {
        const barColor = this.getFrequencyColor(i / (barCount - 1), 1, 54 + amp * 10);
        ctx.fillStyle = barColor;
        ctx.shadowColor = barColor;
      }
      ctx.fillRect(x, y, barWidth, barH);
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = isSpectrum
      ? this.createHorizontalSpectrumGradient(marginX, marginX + contentWidth, 0.5)
      : this.hexToRgba(color, 0.35);
    ctx.fillRect(marginX, baselineY + 1, contentWidth, 2);
    ctx.restore();

    const infoTop = baselineY + Math.max(16, this.height * 0.04);
    const coverSize = Math.max(52, Math.min(this.height * 0.21, contentWidth * 0.18, 200));

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(marginX, infoTop, coverSize, coverSize);
    ctx.restore();

    if (this.logoImage) {
      this.drawLogoInSquare(marginX, infoTop, coverSize);
    } else {
      ctx.save();
      const tileGrad = ctx.createLinearGradient(marginX, infoTop, marginX + coverSize, infoTop + coverSize);
      tileGrad.addColorStop(0, '#111827');
      tileGrad.addColorStop(1, '#020617');
      ctx.fillStyle = tileGrad;
      ctx.fillRect(marginX, infoTop, coverSize, coverSize);

      ctx.fillStyle = isSpectrum
        ? this.createHorizontalSpectrumGradient(marginX, marginX + coverSize, 1)
        : color;
      ctx.fillRect(marginX, infoTop, coverSize, Math.max(3, coverSize * 0.06));

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(coverSize * 0.34)}px system-ui, sans-serif`;
      ctx.fillText('MC', marginX + coverSize / 2, infoTop + coverSize * 0.54);
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = isSpectrum
      ? this.createHorizontalSpectrumGradient(marginX, marginX + coverSize, 0.9)
      : this.hexToRgba(color, 0.85);
    ctx.lineWidth = 2;
    ctx.strokeRect(marginX, infoTop, coverSize, coverSize);
    ctx.restore();

    const textGap = Math.max(16, coverSize * 0.22);
    const textX = marginX + coverSize + textGap;
    const maxTextWidth = Math.max(40, marginX + contentWidth - textX);
    const peakFreq = this.getPeakFrequency(frequencyData, specs);

    let mainHeading = 'MONSTERCAT';
    let subHeading = `${peakFreq} HZ • FFT SPECTRUM`;

    if (this.trackTitle) {
      const separatorMatch = this.trackTitle.match(/\s[-–—]\s/);
      if (separatorMatch) {
        const sepIndex = separatorMatch.index;
        const leftPart = this.trackTitle.slice(0, sepIndex).trim();
        const rightPart = this.trackTitle.slice(sepIndex + separatorMatch[0].length).trim();
        if (leftPart && rightPart) {
          mainHeading = leftPart;
          subHeading = rightPart;
        } else {
          mainHeading = this.trackTitle;
        }
      } else {
        mainHeading = this.trackTitle;
      }
    }

    const mainFontSize = Math.round(Math.max(16, Math.min(46, coverSize * 0.38)));
    const subFontSize = Math.round(Math.max(11, Math.min(24, coverSize * 0.2)));

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    ctx.font = `800 ${mainFontSize}px system-ui, sans-serif`;
    const displayMain = this.truncateText(mainHeading.toUpperCase(), maxTextWidth);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(2, 6, 23, 0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText(displayMain, textX, infoTop + coverSize * 0.36);

    ctx.shadowBlur = 0;
    ctx.font = `500 ${subFontSize}px system-ui, sans-serif`;
    const displaySub = this.truncateText(subHeading.toUpperCase(), maxTextWidth);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.fillText(displaySub, textX, infoTop + coverSize * 0.72);

    const accentW = Math.min(maxTextWidth, Math.max(36, coverSize * 0.55));
    ctx.fillStyle = isSpectrum
      ? this.createHorizontalSpectrumGradient(textX, textX + accentW, 1)
      : color;
    ctx.fillRect(textX, infoTop + coverSize * 0.92, accentW, Math.max(2, coverSize * 0.03));
    ctx.restore();

    ctx.restore();

    this.drawNcsOverlay(color, playback, false, accentColor);
  }

  drawSpectrum(frequencyData, specs, color = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const isSpectrum = this.isSpectrumColor(color);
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

      const hue = isSpectrum
        ? (i / binCount) * 290
        : 195 + (i / binCount) * 115;
      const sat = isSpectrum ? 92 : 85;
      const lightness = 45 + normalized * 20;
      ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lightness}%)`;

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

  drawWaveform(timeDomainData, color = null) {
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

    ctx.strokeStyle = this.isSpectrumColor(color)
      ? this.createHorizontalSpectrumGradient(0, this.width, 1)
      : '#38bdf8';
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