export class AudioVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.particles = [];
    this.trapLayerBuffers = [];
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

      ctx.globalAlpha = p.alpha * fade;

      if (streakMode) {
        const tailDist = Math.max(0, prevDist - p.speed * (1.8 + bass * 8));
        const tx = cx + Math.cos(p.angle) * tailDist;
        const ty = cy + Math.sin(p.angle) * tailDist;
        ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : color;
        ctx.lineWidth = p.size * (0.7 + bass * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, p.size * (1 + bass * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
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


  drawNcsOverlay(color, playback, showTitle = true) {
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
      ctx.save();
      ctx.fillStyle = color;
      ctx.shadowColor = color;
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

    ctx.save();
    this.applyCameraTransform(cx, cy, bass, 0.45, 14, 0, 0.001);
    this.drawBackdrop(cx, cy, bass, color, 0);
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

    if (this.logoImage) {
      this.drawLogoInCircle(cx, cy, radius);
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = color;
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

    this.drawNcsOverlay(color, playback);
  }


  drawTrapNation(frequencyData, specs, color = '#ff6b00', playback = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height * 0.465;
    const bass = this.getBassEnergy(frequencyData);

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
    this.drawBackdrop(cx, cy, bass, color, 0.18);
    this.updateAndDrawParticles(cx, cy, bass, '#ffffff', false);

    const minDim = Math.min(this.width, this.height);
    const baseRadius = minDim * 0.185;
    const radius = baseRadius + Math.pow(bass, 1.45) * 26;
    const maxSpike = minDim * 0.19;

    const halfCount = 64;
    const rawSpectrum = this.sampleSymmetricSpectrum(frequencyData, halfCount, 1.35, 0.44);

    const baseHsl = this.hexToHsl(color);
    const isNeutral = baseHsl.s < 12;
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

      let layerColor;
      if (cfg.isWhite) {
        layerColor = '#ffffff';
      } else if (isNeutral) {
        layerColor = rainbowFallback[l];
      } else {
        const shiftedHue = (baseHsl.h + cfg.hueShift + 360) % 360;
        const sat = Math.max(78, baseHsl.s);
        const light = Math.min(62, Math.max(48, baseHsl.l));
        layerColor = `hsl(${shiftedHue}, ${sat}%, ${light}%)`;
      }

      const layerRadius = radius + (layerSpecs.length - 1 - l) * 2.5;
      const points = this.buildNcsPoints(cx, cy, layerRadius, maxSpike * cfg.scale, buf);

      ctx.save();
      this.traceSmoothClosedPath(points);
      ctx.globalAlpha = cfg.alpha;
      ctx.fillStyle = layerColor;
      ctx.shadowColor = layerColor;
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
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = isNeutral ? '#00d9ff' : color;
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

    this.drawNcsOverlay(isNeutral ? '#00d9ff' : color, playback);
  }


  drawDSG(frequencyData, specs, color = '#ef4444', playback = null) {
    this.clear();
    if (!frequencyData || !specs) return;

    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height * 0.465;
    const bass = this.getBassEnergy(frequencyData);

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
    this.drawBackdrop(cx, cy, bass, color, 0.24);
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
    ctx.strokeStyle = this.hexToRgba(color, 0.35 + bass * 0.45);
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

      ctx.strokeStyle = color;
      ctx.lineWidth = barThickness;
      ctx.shadowColor = color;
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
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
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
      ctx.shadowColor = color;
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

    this.drawNcsOverlay(color, playback);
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
