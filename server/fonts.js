import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { FONT_DIR, SOFFICE_PATH } from './config.js';

/**
 * 管理员上传的字体保存在数据目录的 fonts 文件夹里。
 * 镜像中的 fontconfig 已把这个文件夹登记为字体目录，LibreOffice 每次转换时都会读到最新的字体。
 */

export const FONT_EXTS = ['ttf', 'otf', 'ttc', 'otc'];
export const MAX_FONT_MB = 64;

const MAGICS = [Buffer.from([0x00, 0x01, 0x00, 0x00]), Buffer.from('OTTO'), Buffer.from('ttcf'), Buffer.from('true')];

export function looksLikeFont(file) {
  const head = Buffer.alloc(4);
  const fd = fs.openSync(file, 'r');
  try {
    fs.readSync(fd, head, 0, 4, 0);
  } finally {
    fs.closeSync(fd);
  }
  return MAGICS.some((magic) => magic.equals(head));
}

const familyCache = new Map();
const HAS_CJK = /[㐀-鿿]/;

/** 用 fc-scan 读出字体的名称，优先取中文名。没有 fc-scan 时返回空数组，界面上改为显示文件名。 */
function readFamilies(file, stat) {
  const key = `${file}:${stat.size}:${stat.mtimeMs}`;
  if (familyCache.has(key)) return Promise.resolve(familyCache.get(key));
  return new Promise((resolve) => {
    execFile('fc-scan', ['--format', '%{family}\n', file], { timeout: 15000, windowsHide: true }, (error, stdout) => {
      const names = new Set();
      if (!error) {
        for (const line of stdout.split('\n')) {
          const options = line.split(',').map((name) => name.trim()).filter(Boolean);
          const picked = options.find((name) => HAS_CJK.test(name)) ?? options[0];
          if (picked) names.add(picked);
        }
      }
      const families = [...names];
      familyCache.set(key, families);
      resolve(families);
    });
  });
}

export async function listFonts() {
  const fonts = [];
  for (const name of fs.readdirSync(FONT_DIR).sort()) {
    const file = path.join(FONT_DIR, name);
    const stat = fs.statSync(file);
    if (!stat.isFile()) continue;
    fonts.push({ name, size: stat.size, families: await readFamilies(file, stat) });
  }
  return fonts;
}

export function fontExists(name) {
  return fs.readdirSync(FONT_DIR).includes(name);
}

let officePromise = null;

/** 服务器上是否装有 LibreOffice。结果在进程内只检测一次。 */
export function officeAvailable() {
  officePromise ??= new Promise((resolve) => {
    const child = spawn(SOFFICE_PATH, ['--version'], { stdio: 'ignore', windowsHide: true });
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      resolve(true);
    }, 20000);
    child.on('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolve(code === 0);
    });
  });
  return officePromise;
}
