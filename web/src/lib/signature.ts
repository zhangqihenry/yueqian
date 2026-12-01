/** 签名图片的统一处理：裁掉四周空白、限制尺寸，输出透明底 PNG */

const MAX_W = 720;
const MAX_H = 240;
const MAX_DATA_URL_LENGTH = 680_000;

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** 找出笔迹的外接矩形，没有笔迹时返回 null */
function inkBounds(canvas: HTMLCanvasElement) {
  const { width, height } = canvas;
  const data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let inked = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        inked++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0 || inked < 40) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export function finalizeSignature(source: HTMLCanvasElement): string | null {
  const bounds = inkBounds(source);
  if (!bounds) return null;
  const margin = Math.round(Math.max(bounds.w, bounds.h) * 0.05) + 2;
  const sx = Math.max(0, bounds.x - margin);
  const sy = Math.max(0, bounds.y - margin);
  const sw = Math.min(source.width - sx, bounds.w + margin * 2);
  const sh = Math.min(source.height - sy, bounds.h + margin * 2);

  let scale = Math.min(1, MAX_W / sw, MAX_H / sh);
  for (let attempt = 0; attempt < 5; attempt++) {
    const out = makeCanvas(sw * scale, sh * scale);
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, out.width, out.height);
    const url = out.toDataURL('image/png');
    if (url.length <= MAX_DATA_URL_LENGTH) return url;
    scale *= 0.75;
  }
  return null;
}

/**
 * 去除照片中的纸张底色，只保留笔迹。
 * 先按网格估计各处的纸面亮度，以适应光照不均，再按像素与纸面亮度的比值计算透明度。
 */
export function removeBackground(source: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = source;
  const out = makeCanvas(w, h);
  const ctx = out.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;

  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255;
    const lum = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    gray[i] = lum * a + 255 * (1 - a);
  }

  const block = Math.max(8, Math.round(Math.max(w, h) / 24));
  const gw = Math.ceil(w / block);
  const gh = Math.ceil(h / block);
  let grid = new Float32Array(gw * gh);
  const samples: number[] = [];
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      samples.length = 0;
      const x1 = Math.min(w, (gx + 1) * block);
      const y1 = Math.min(h, (gy + 1) * block);
      for (let y = gy * block; y < y1; y += 2) {
        for (let x = gx * block; x < x1; x += 2) samples.push(gray[y * w + x]);
      }
      samples.sort((a, b) => a - b);
      grid[gy * gw + gx] = samples[Math.floor(samples.length * 0.85)] || 255;
    }
  }

  // 先取邻域最大值，避免粗笔画所在的格子被误判为底色偏暗，再做平滑
  const neighborhood = (pick: (values: number[]) => number) => {
    const next = new Float32Array(gw * gh);
    const values: number[] = [];
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        values.length = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = gx + dx;
            const y = gy + dy;
            if (x >= 0 && y >= 0 && x < gw && y < gh) values.push(grid[y * gw + x]);
          }
        }
        next[gy * gw + gx] = pick(values);
      }
    }
    grid = next;
  };
  neighborhood((values) => Math.max(...values));
  neighborhood((values) => values.reduce((sum, v) => sum + v, 0) / values.length);

  const HIGH = 0.86;
  const LOW = 0.6;
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, y / block - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(gh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, x / block - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(gw - 1, x0 + 1);
      const tx = fx - x0;
      const background =
        (grid[y0 * gw + x0] * (1 - tx) + grid[y0 * gw + x1] * tx) * (1 - ty) +
        (grid[y1 * gw + x0] * (1 - tx) + grid[y1 * gw + x1] * tx) * ty;
      const i = y * w + x;
      const ratio = gray[i] / Math.max(1, background);
      const alpha = Math.min(1, Math.max(0, (HIGH - ratio) / (HIGH - LOW)));
      d[i * 4] *= 0.8;
      d[i * 4 + 1] *= 0.8;
      d[i * 4 + 2] *= 0.8;
      d[i * 4 + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return out;
}

/** 读取用户选择的图片，过大时先缩小，避免裁剪和处理时卡顿 */
export function loadImageFile(file: File, maxSide = 2000): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = makeCanvas(image.naturalWidth * scale, image.naturalHeight * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取这张图片，请换一张试试'));
    };
    image.src = url;
  });
}
