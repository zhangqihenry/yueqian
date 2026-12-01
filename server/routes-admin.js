import fs from 'node:fs';
import { Router } from 'express';
import multer from 'multer';
import { db, getDepartments, setSetting } from './db.js';
import {
  createSession,
  destroyAllSessions,
  destroySession,
  isAdmin,
  isInitialPassword,
  requireAdmin,
  setPassword,
  verifyPassword,
} from './auth.js';
import path from 'node:path';
import { FONT_DIR, MAX_UPLOAD_MB, TMP_DIR } from './config.js';
import { ALLOWED_EXTS, extOf, kindOf, removeFileFromDisk, sanitizeFilename, uploadPath } from './files.js';
import { FONT_EXTS, MAX_FONT_MB, fontExists, listFonts, looksLikeFont, officeAvailable } from './fonts.js';
import { enqueuePreview, rebuildAllPreviews } from './preview.js';
import { buildWorkbook, exportFilename } from './export.js';
import { getBatch, listBatches } from './routes-public.js';
import { HttpError, cleanMultiline, cleanText, createLimiter, newId } from './util.js';

export const adminRouter = Router();

/* ---------- 登录 ---------- */

const loginLimiter = createLimiter({ windowMs: 10 * 60 * 1000, max: 8 });

adminRouter.get('/me', (req, res) => {
  const authed = isAdmin(req);
  res.json({ authed, initialPassword: authed && isInitialPassword() });
});

adminRouter.post('/login', (req, res) => {
  if (loginLimiter.blocked(req.ip)) throw new HttpError(429, '尝试次数过多，请 10 分钟后再试');
  if (!verifyPassword(req.body?.password)) {
    loginLimiter.hit(req.ip);
    throw new HttpError(401, '密码不正确');
  }
  loginLimiter.reset(req.ip);
  createSession(res);
  res.json({ authed: true, initialPassword: isInitialPassword() });
});

adminRouter.post('/logout', (req, res) => {
  destroySession(req, res);
  res.json({ authed: false });
});

adminRouter.use(requireAdmin);

adminRouter.post('/password', (req, res) => {
  const { current, next } = req.body || {};
  if (!verifyPassword(current)) throw new HttpError(400, '当前密码不正确');
  if (typeof next !== 'string' || next.length < 8 || next.length > 64) throw new HttpError(400, '新密码长度需为 8 至 64 位');
  if (next === current) throw new HttpError(400, '新密码不能与当前密码相同');
  setPassword(next);
  destroyAllSessions();
  createSession(res);
  res.json({ ok: true });
});

/* ---------- 设置 ---------- */

adminRouter.get('/settings', (req, res) => {
  res.json({ departments: getDepartments() });
});

adminRouter.put('/settings', (req, res) => {
  const input = Array.isArray(req.body?.departments) ? req.body.departments : [];
  const departments = [...new Set(input.map((item) => cleanText(item, 40)).filter(Boolean))].slice(0, 300);
  setSetting('departments', JSON.stringify(departments));
  res.json({ departments });
});

/* ---------- 预览字体 ---------- */

const tmpStorage = multer.diskStorage({
  destination: TMP_DIR,
  filename: (req, file, callback) => callback(null, newId(20)),
});

const fontUpload = multer({ storage: tmpStorage, limits: { fileSize: MAX_FONT_MB * 1024 * 1024, files: 1 } });

adminRouter.get('/fonts', async (req, res) => {
  res.json({ available: await officeAvailable(), fonts: await listFonts(), exts: FONT_EXTS, maxMb: MAX_FONT_MB });
});

adminRouter.post('/fonts', fontUpload.single('file'), async (req, res) => {
  const uploaded = req.file;
  if (!uploaded) throw new HttpError(400, '未收到文件');
  try {
    const name = sanitizeFilename(req.body?.filename || Buffer.from(uploaded.originalname, 'latin1').toString('utf8'));
    if (!FONT_EXTS.includes(extOf(name)) || !looksLikeFont(uploaded.path)) {
      throw new HttpError(400, `「${name}」不是可用的字体文件，支持 TTF、OTF 和 TTC`);
    }
    const target = path.join(FONT_DIR, name);
    fs.copyFileSync(uploaded.path, target);
    fs.rmSync(uploaded.path, { force: true });
    const font = (await listFonts()).find((item) => item.name === name);
    res.status(201).json(font);
  } catch (error) {
    fs.rmSync(uploaded.path, { force: true });
    throw error;
  }
});

adminRouter.delete('/fonts/:name', (req, res) => {
  const name = req.params.name;
  if (!fontExists(name)) throw new HttpError(404, '字体不存在');
  fs.rmSync(path.join(FONT_DIR, name), { force: true });
  res.json({ ok: true });
});

adminRouter.post('/previews/rebuild', async (req, res) => {
  if (!(await officeAvailable())) throw new HttpError(400, '这台服务器没有启用 Office 文档的在线预览');
  res.json({ count: rebuildAllPreviews() });
});

/* ---------- 批次 ---------- */

const TYPES = ['read', 'study', 'sign'];
const STATUSES = ['active', 'paused'];

function mustGetBatch(id) {
  const batch = getBatch(id);
  if (!batch) throw new HttpError(404, '批次不存在');
  return batch;
}

adminRouter.get('/batches', (req, res) => {
  res.json(listBatches({ onlyActive: false }));
});

adminRouter.post('/batches', (req, res) => {
  const title = cleanText(req.body?.title, 120);
  const description = cleanMultiline(req.body?.description, 2000);
  const type = req.body?.type;
  if (!title) throw new HttpError(400, '请填写标题');
  if (!TYPES.includes(type)) throw new HttpError(400, '请选择确认方式');
  const id = newId(10);
  db.prepare("INSERT INTO batches (id, title, description, type, status, created_at) VALUES (?, ?, ?, ?, 'paused', ?)").run(
    id,
    title,
    description,
    type,
    Date.now(),
  );
  res.status(201).json(getBatch(id));
});

adminRouter.get('/batches/:id', (req, res) => {
  res.json(mustGetBatch(req.params.id));
});

adminRouter.patch('/batches/:id', (req, res) => {
  const batch = mustGetBatch(req.params.id);
  const body = req.body || {};
  const next = { title: batch.title, description: batch.description, type: batch.type, status: batch.status };
  if (body.title !== undefined) {
    next.title = cleanText(body.title, 120);
    if (!next.title) throw new HttpError(400, '请填写标题');
  }
  if (body.description !== undefined) next.description = cleanMultiline(body.description, 2000);
  if (body.type !== undefined) {
    if (!TYPES.includes(body.type)) throw new HttpError(400, '请选择确认方式');
    next.type = body.type;
  }
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, '状态无效');
    if (body.status === 'active' && batch.fileCount === 0) throw new HttpError(400, '请先上传文件再发布');
    next.status = body.status;
  }
  db.prepare('UPDATE batches SET title = ?, description = ?, type = ?, status = ? WHERE id = ?').run(
    next.title,
    next.description,
    next.type,
    next.status,
    batch.id,
  );
  res.json(getBatch(batch.id));
});

adminRouter.delete('/batches/:id', (req, res) => {
  const batch = mustGetBatch(req.params.id);
  db.prepare('DELETE FROM batches WHERE id = ?').run(batch.id);
  for (const file of batch.files) removeFileFromDisk(file);
  res.json({ ok: true });
});

/* ---------- 文件 ---------- */

const upload = multer({ storage: tmpStorage, limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 } });

adminRouter.post('/batches/:id/files', upload.single('file'), (req, res) => {
  const uploaded = req.file;
  if (!uploaded) throw new HttpError(400, '未收到文件');
  try {
    const batch = mustGetBatch(req.params.id);
    const name = sanitizeFilename(req.body?.filename || Buffer.from(uploaded.originalname, 'latin1').toString('utf8'));
    const ext = extOf(name);
    const kind = kindOf(ext);
    if (!kind) throw new HttpError(400, `不支持 ${ext ? `.${ext}` : '该'} 格式的文件`);

    const file = { id: newId(14), ext };
    fs.renameSync(uploaded.path, uploadPath(file));
    const preview = kind === 'office' ? 'pending' : 'none';
    db.prepare('INSERT INTO files (id, batch_id, name, ext, size, kind, preview, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      file.id,
      batch.id,
      name,
      ext,
      uploaded.size,
      kind,
      preview,
      Date.now(),
    );
    if (preview === 'pending') enqueuePreview(file.id);
    res.status(201).json({ id: file.id, name, ext, size: uploaded.size, kind, preview });
  } catch (error) {
    fs.rmSync(uploaded.path, { force: true });
    throw error;
  }
});

adminRouter.delete('/files/:id', (req, res) => {
  const file = db.prepare('SELECT * FROM files WHERE id = ?').get(req.params.id);
  if (!file) throw new HttpError(404, '文件不存在');
  db.prepare('DELETE FROM files WHERE id = ?').run(file.id);
  removeFileFromDisk(file);
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM files WHERE batch_id = ?').get(file.batch_id);
  if (count === 0) db.prepare("UPDATE batches SET status = 'paused' WHERE id = ?").run(file.batch_id);
  res.json({ ok: true });
});

/* ---------- 确认记录 ---------- */

adminRouter.get('/batches/:id/confirmations', (req, res) => {
  const batch = mustGetBatch(req.params.id);
  const rows = db
    .prepare(
      `SELECT id, name, employee_no AS employeeNo, department, created_at AS createdAt
       FROM confirmations WHERE batch_id = ? ORDER BY created_at DESC`,
    )
    .all(batch.id);
  res.json(rows);
});

adminRouter.get('/confirmations/:id/signature', (req, res) => {
  const row = db.prepare('SELECT signature FROM confirmations WHERE id = ?').get(req.params.id);
  if (!row) throw new HttpError(404, '记录不存在');
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.end(Buffer.from(row.signature));
});

adminRouter.delete('/confirmations/:id', (req, res) => {
  const result = db.prepare('DELETE FROM confirmations WHERE id = ?').run(req.params.id);
  if (!result.changes) throw new HttpError(404, '记录不存在');
  res.json({ ok: true });
});

adminRouter.get('/batches/:id/export', async (req, res) => {
  const batch = mustGetBatch(req.params.id);
  const rows = db.prepare('SELECT * FROM confirmations WHERE batch_id = ?').all(batch.id);
  const buffer = await buildWorkbook(batch, rows, getDepartments());
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(exportFilename(batch))}`);
  res.setHeader('Cache-Control', 'no-store');
  res.end(buffer);
});

export const UPLOAD_HINT = { maxUploadMb: MAX_UPLOAD_MB, allowedExts: ALLOWED_EXTS };
adminRouter.get('/upload-rules', (req, res) => res.json(UPLOAD_HINT));
