import fs from 'node:fs';
import path from 'node:path';
import { PREVIEW_DIR, UPLOAD_DIR } from './config.js';

/** 扩展名 → [类别, MIME]。类别决定前端的查看方式，未列出的扩展名不允许上传。 */
const TYPES = {
  pdf: ['pdf', 'application/pdf'],

  doc: ['office', 'application/msword'],
  docx: ['office', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['office', 'application/vnd.ms-excel'],
  xlsx: ['office', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ppt: ['office', 'application/vnd.ms-powerpoint'],
  pptx: ['office', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  wps: ['office', 'application/vnd.ms-works'],
  et: ['office', 'application/octet-stream'],
  dps: ['office', 'application/octet-stream'],
  rtf: ['office', 'application/rtf'],
  odt: ['office', 'application/vnd.oasis.opendocument.text'],
  ods: ['office', 'application/vnd.oasis.opendocument.spreadsheet'],
  odp: ['office', 'application/vnd.oasis.opendocument.presentation'],

  txt: ['text', 'text/plain'],
  md: ['text', 'text/plain'],
  csv: ['text', 'text/plain'],

  jpg: ['image', 'image/jpeg'],
  jpeg: ['image', 'image/jpeg'],
  png: ['image', 'image/png'],
  gif: ['image', 'image/gif'],
  webp: ['image', 'image/webp'],
  bmp: ['image', 'image/bmp'],

  mp4: ['video', 'video/mp4'],
  m4v: ['video', 'video/mp4'],
  mov: ['video', 'video/quicktime'],
  webm: ['video', 'video/webm'],
  avi: ['video', 'video/x-msvideo'],
  mkv: ['video', 'video/x-matroska'],
  wmv: ['video', 'video/x-ms-wmv'],
  flv: ['video', 'video/x-flv'],
  mpg: ['video', 'video/mpeg'],
  mpeg: ['video', 'video/mpeg'],
  '3gp': ['video', 'video/3gpp'],

  mp3: ['audio', 'audio/mpeg'],
  wav: ['audio', 'audio/wav'],
  m4a: ['audio', 'audio/mp4'],
  aac: ['audio', 'audio/aac'],
  ogg: ['audio', 'audio/ogg'],

  zip: ['other', 'application/zip'],
  rar: ['other', 'application/vnd.rar'],
  '7z': ['other', 'application/x-7z-compressed'],
};

/** 允许浏览器直接内嵌显示的类别，其余一律以附件方式下载 */
const INLINE_KINDS = new Set(['pdf', 'image', 'video', 'audio', 'text']);

export const ALLOWED_EXTS = Object.keys(TYPES);

export function extOf(name) {
  return path.extname(name).slice(1).toLowerCase();
}

export function kindOf(ext) {
  return TYPES[ext]?.[0] ?? null;
}

export function mimeOf(ext) {
  return TYPES[ext]?.[1] ?? 'application/octet-stream';
}

export function canInline(kind) {
  return INLINE_KINDS.has(kind);
}

export function uploadPath(file) {
  return path.join(UPLOAD_DIR, `${file.id}.${file.ext}`);
}

export function previewPath(file) {
  return path.join(PREVIEW_DIR, `${file.id}.pdf`);
}

export function removeFileFromDisk(file) {
  for (const target of [uploadPath(file), previewPath(file)]) {
    fs.rmSync(target, { force: true });
  }
}

export function sanitizeFilename(name) {
  const base = String(name || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .split(/[\\/]/)
    .pop()
    .trim();
  return base.slice(-200) || '未命名文件';
}
