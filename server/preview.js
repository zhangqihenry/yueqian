import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { db } from './db.js';
import { PREVIEW_DIR, SOFFICE_PATH } from './config.js';
import { previewPath, uploadPath } from './files.js';

/**
 * Office 文档通过 LibreOffice 转成 PDF 供在线预览。
 * 转换逐个排队执行，状态记录在 files.preview：pending / ready / failed。
 */
const queue = [];
let running = false;
const PROFILE_URL = pathToFileURL(path.join(os.tmpdir(), 'yueqian-libreoffice')).href;
const TIMEOUT_MS = 5 * 60 * 1000;

const setStatus = db.prepare('UPDATE files SET preview = ? WHERE id = ?');
const getFile = db.prepare('SELECT * FROM files WHERE id = ?');

function convert(file) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      SOFFICE_PATH,
      [
        '--headless',
        '--norestore',
        '--nolockcheck',
        `-env:UserInstallation=${PROFILE_URL}`,
        '--convert-to',
        'pdf',
        '--outdir',
        PREVIEW_DIR,
        uploadPath(file),
      ],
      { stdio: 'ignore', windowsHide: true },
    );
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code === 0 && fs.existsSync(previewPath(file))) resolve();
      else reject(new Error(`soffice exited with code ${code}`));
    });
  });
}

async function pump() {
  if (running) return;
  running = true;
  while (queue.length) {
    const id = queue.shift();
    const file = getFile.get(id);
    if (!file) continue;
    try {
      await convert(file);
      setStatus.run('ready', id);
    } catch (error) {
      console.warn(`[preview] ${file.name} 转换失败：${error.message}`);
      setStatus.run('failed', id);
    }
  }
  running = false;
}

export function enqueuePreview(fileId) {
  if (!queue.includes(fileId)) queue.push(fileId);
  pump();
}

/** 把所有 Office 文档重新排队转换，用于字体变化之后刷新预览 */
export function rebuildAllPreviews() {
  const rows = db.prepare("SELECT id FROM files WHERE kind = 'office' ORDER BY created_at").all();
  db.prepare("UPDATE files SET preview = 'pending' WHERE kind = 'office'").run();
  for (const row of rows) enqueuePreview(row.id);
  return rows.length;
}

/** 服务重启后，继续处理上次未完成的转换 */
export function resumePendingPreviews() {
  const rows = db.prepare("SELECT id FROM files WHERE preview = 'pending' ORDER BY created_at").all();
  for (const row of rows) queue.push(row.id);
  pump();
}
