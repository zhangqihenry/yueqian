import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import './db.js';
import { ensureAdminPassword } from './auth.js';
import { MAX_UPLOAD_MB, PORT, TMP_DIR, WEB_DIST } from './config.js';
import { adminRouter } from './routes-admin.js';
import { publicRouter } from './routes-public.js';
import { resumePendingPreviews } from './preview.js';
import { HttpError } from './util.js';

ensureAdminPassword();

// 清理上次异常中断时遗留的上传临时文件
for (const name of fs.readdirSync(TMP_DIR)) fs.rmSync(path.join(TMP_DIR, name), { force: true, recursive: true });

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.use('/api', express.json({ limit: '2mb' }));
app.use('/api/admin', adminRouter);
app.use('/api', publicRouter);
app.use('/api', (req, res) => res.status(404).json({ error: '接口不存在' }));

if (fs.existsSync(WEB_DIST)) {
  app.use(
    express.static(WEB_DIST, {
      index: false,
      setHeaders(res, filePath) {
        const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
        res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    // 找不到的静态资源返回 404。如果也回退到首页，浏览器会把网页当成脚本加载而报错
    if (req.path.startsWith('/assets/') || req.path.startsWith('/pdfjs/')) return res.status(404).end();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(WEB_DIST, 'index.html'));
  });
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE' ? `单个文件不能超过 ${MAX_UPLOAD_MB} MB` : '上传失败，请重试';
    return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: message });
  }
  if (error.type === 'entity.too.large') return res.status(413).json({ error: '提交的内容过大' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: '请求格式不正确' });
  console.error(error);
  res.status(500).json({ error: '服务器出现错误，请稍后再试' });
});

const server = app.listen(PORT, () => {
  console.log(`阅签已启动：http://localhost:${PORT}`);
  resumePendingPreviews();
});

// 大文件上传可能持续很久，放宽单个请求的总时长限制
server.requestTimeout = 6 * 60 * 60 * 1000;
