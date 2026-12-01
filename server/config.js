import path from 'node:path';
import fs from 'node:fs';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const PREVIEW_DIR = path.join(DATA_DIR, 'previews');
export const TMP_DIR = path.join(DATA_DIR, 'tmp');
export const FONT_DIR = path.join(DATA_DIR, 'fonts');
export const WEB_DIST = path.join(ROOT, 'web', 'dist');

export const PORT = Number(process.env.PORT || 8080);
export const SITE_NAME = process.env.SITE_NAME || '阅签';
export const INITIAL_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD || 'Yueqian@2026';
export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 2048);
export const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
export const SOFFICE_PATH = process.env.SOFFICE_PATH || 'soffice';

for (const dir of [DATA_DIR, UPLOAD_DIR, PREVIEW_DIR, TMP_DIR, FONT_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}
