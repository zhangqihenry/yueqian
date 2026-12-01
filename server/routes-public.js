import fs from 'node:fs';
import { Router } from 'express';
import { db, getDepartments } from './db.js';
import { isAdmin } from './auth.js';
import { SITE_NAME } from './config.js';
import { canInline, mimeOf, previewPath, uploadPath } from './files.js';
import { HttpError, cleanText, createLimiter } from './util.js';

export const publicRouter = Router();

const BATCH_COLUMNS = `
  b.id, b.title, b.description, b.type, b.status, b.created_at AS createdAt,
  (SELECT COUNT(*) FROM files f WHERE f.batch_id = b.id) AS fileCount,
  (SELECT COUNT(*) FROM confirmations c WHERE c.batch_id = b.id) AS confirmCount
`;

export function listBatches({ onlyActive }) {
  return db
    .prepare(`SELECT ${BATCH_COLUMNS} FROM batches b ${onlyActive ? "WHERE b.status = 'active'" : ''} ORDER BY b.created_at DESC`)
    .all();
}

export function getBatch(id) {
  const batch = db.prepare(`SELECT ${BATCH_COLUMNS} FROM batches b WHERE b.id = ?`).get(id);
  if (!batch) return null;
  batch.files = db
    .prepare('SELECT id, name, ext, size, kind, preview FROM files WHERE batch_id = ? ORDER BY created_at, rowid')
    .all(id);
  return batch;
}

publicRouter.get('/meta', (req, res) => {
  res.json({ siteName: SITE_NAME, departments: getDepartments() });
});

publicRouter.get('/batches', (req, res) => {
  res.json(listBatches({ onlyActive: true }));
});

publicRouter.get('/batches/:id', (req, res) => {
  const batch = getBatch(req.params.id);
  if (!batch || batch.status !== 'active') throw new HttpError(404, '该文件不存在或已停止确认');
  res.json(batch);
});

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_SIGNATURE_BYTES = 600 * 1024;

function parseSignature(dataUrl) {
  const prefix = 'data:image/png;base64,';
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(prefix)) throw new HttpError(400, '请完成签名');
  const buffer = Buffer.from(dataUrl.slice(prefix.length), 'base64');
  if (buffer.length < 33 || buffer.length > MAX_SIGNATURE_BYTES || !buffer.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new HttpError(400, '签名图片无效，请重新签名');
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (!width || !height || width > 2000 || height > 2000) throw new HttpError(400, '签名图片无效，请重新签名');
  return { buffer, width, height };
}

const confirmLimiter = createLimiter({ windowMs: 60 * 1000, max: 30 });

publicRouter.post('/batches/:id/confirmations', (req, res) => {
  if (confirmLimiter.blocked(req.ip)) throw new HttpError(429, '操作过于频繁，请稍后再试');
  confirmLimiter.hit(req.ip);

  const batch = db.prepare('SELECT id, status FROM batches WHERE id = ?').get(req.params.id);
  if (!batch || batch.status !== 'active') throw new HttpError(404, '该文件不存在或已停止确认');

  const name = cleanText(req.body?.name, 30);
  const employeeNo = cleanText(req.body?.employeeNo, 30);
  const department = cleanText(req.body?.department, 40);
  if (!name) throw new HttpError(400, '请填写姓名');
  if (!employeeNo) throw new HttpError(400, '请填写工号');
  if (!department) throw new HttpError(400, '请填写部门');
  const departments = getDepartments();
  if (departments.length && !departments.includes(department)) throw new HttpError(400, '请从列表中选择部门');
  const signature = parseSignature(req.body?.signature);

  const createdAt = Date.now();
  try {
    db.prepare(
      `INSERT INTO confirmations (batch_id, name, employee_no, department, signature, sig_w, sig_h, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(batch.id, name, employeeNo, department, signature.buffer, signature.width, signature.height, createdAt);
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) throw new HttpError(409, `工号 ${employeeNo} 已确认过，无需重复提交`);
    throw error;
  }
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM confirmations WHERE batch_id = ?').get(batch.id);
  res.status(201).json({ name, createdAt, confirmCount: count });
});

function findAccessibleFile(req) {
  const file = db
    .prepare('SELECT f.*, b.status AS batchStatus FROM files f JOIN batches b ON b.id = f.batch_id WHERE f.id = ?')
    .get(req.params.id);
  if (!file || (file.batchStatus !== 'active' && !isAdmin(req))) throw new HttpError(404, '文件不存在');
  return file;
}

const SEND_OPTIONS = { cacheControl: false, dotfiles: 'allow' };

publicRouter.get('/files/:id/raw', (req, res) => {
  const file = findAccessibleFile(req);
  const target = uploadPath(file);
  if (!fs.existsSync(target)) throw new HttpError(404, '文件不存在');
  res.setHeader('Cache-Control', 'private, no-cache');
  if (req.query.download !== undefined || !canInline(file.kind)) {
    res.download(target, file.name, SEND_OPTIONS);
    return;
  }
  res.setHeader('Content-Type', file.kind === 'text' ? 'text/plain' : mimeOf(file.ext));
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`);
  res.sendFile(target, SEND_OPTIONS);
});

publicRouter.get('/files/:id/preview', (req, res) => {
  const file = findAccessibleFile(req);
  const target = previewPath(file);
  if (file.preview !== 'ready' || !fs.existsSync(target)) throw new HttpError(404, '预览尚未生成');
  res.setHeader('Cache-Control', 'private, no-cache');
  res.setHeader('Content-Type', 'application/pdf');
  res.sendFile(target, SEND_OPTIONS);
});
