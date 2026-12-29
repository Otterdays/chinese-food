import * as THREE from 'three/webgpu';
import { rng, TAU } from './util.js';

function canvasTexture(width, height, draw, { repeat } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const COBALT = '#1d3c84';

/**
 * Blue-and-white porcelain for a turned (lathe) shape. The texture's x runs
 * around the piece and its y follows the profile, so bands are given as profile
 * positions from 0 to 1.
 */
export function porcelain({ keys = [], waves = [], lines = [] }) {
  return canvasTexture(2048, 512, (g, w, h) => {
    const Y = (v) => (1 - v) * h;
    g.fillStyle = '#f1efe7';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = COBALT;

    for (const [v, thick] of lines) g.fillRect(0, Y(v) - thick / 2, w, thick);

    // Greek key (回纹)
    for (const [v0, v1] of keys) {
      const top = Y(v1);
      const s = Y(v0) - top;
      const n = 48;
      const step = w / n;
      g.lineWidth = Math.max(4, s * 0.11);
      for (let i = 0; i < n; i++) {
        const P = (px, py) => [i * step + px * step, top + py * s];
        g.beginPath();
        g.moveTo(...P(0, 0.92));
        for (const [px, py] of [[0.85, 0.92], [0.85, 0.08], [0.15, 0.08], [0.15, 0.68], [0.6, 0.68], [0.6, 0.34], [0.38, 0.34]]) {
          g.lineTo(...P(px, py));
        }
        g.stroke();
      }
    }

    // Lotus panels rising over rolling waves
    for (const [v0, v1] of waves) {
      const bottom = Y(v0);
      const s = bottom - Y(v1);
      const n = 24;
      const step = w / n;
      g.lineWidth = 5;
      for (let i = 0; i <= n; i++) {
        const x = i * step;
        g.beginPath();
        g.moveTo(x - step * 0.42, bottom);
        g.bezierCurveTo(x - step * 0.45, bottom - s * 0.7, x - step * 0.1, bottom - s * 0.75, x, bottom - s);
        g.bezierCurveTo(x + step * 0.1, bottom - s * 0.75, x + step * 0.45, bottom - s * 0.7, x + step * 0.42, bottom);
        g.stroke();
        g.beginPath();
        g.ellipse(x, bottom - s * 0.36, step * 0.13, s * 0.24, 0, 0, TAU);
        g.fill();
        for (let r = 1; r <= 3; r++) {
          g.beginPath();
          g.arc(x + step / 2, bottom, r * step * 0.09, Math.PI, TAU);
          g.stroke();
        }
      }
    }
  });
}

export function wood(base, dark, seed, repeat) {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = dark;
    for (let i = 0; i < 700; i++) {
      const y = rand() * h;
      const amp = 2 + rand() * 9;
      const phase = rand() * TAU;
      g.globalAlpha = 0.08 + rand() * 0.3;
      g.lineWidth = 0.5 + rand() * 3.5;
      g.beginPath();
      // whole number of waves so the texture tiles sideways
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * TAU * 2 + phase) * amp);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, { repeat });
}

/** Soft light puff for the far-off lanterns' glow. */
export function paperLantern() {
  return canvasTexture(256, 256, (g, w, h) => {
    const glow = g.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#5a0d06');
    glow.addColorStop(0.5, '#ff8a3a');
    glow.addColorStop(1, '#5a0d06');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgb(60 0 0 / .45)';
    for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
  });
}
