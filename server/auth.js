import crypto from 'node:crypto';
import { db, getSetting, setSetting } from './db.js';
import { COOKIE_SECURE, INITIAL_PASSWORD } from './config.js';
import { HttpError } from './util.js';

const COOKIE_NAME = 'yq_session';
const SESSION_TTL = 7 * 24 * 3600 * 1000;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPassword(password) {
  const stored = getSetting('admin_password');
  if (!stored || typeof password !== 'string') return false;
  const [saltHex, hashHex] = stored.split(':');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

export function setPassword(password, { initial = false } = {}) {
  setSetting('admin_password', hashPassword(password));
  setSetting('password_is_initial', initial ? '1' : '0');
}

export function isInitialPassword() {
  return getSetting('password_is_initial') === '1';
}

export function ensureAdminPassword() {
  if (!getSetting('admin_password')) setPassword(INITIAL_PASSWORD, { initial: true });
}

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

function readCookie(req) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === COOKIE_NAME) return part.slice(index + 1).trim();
  }
  return null;
}

function cookieAttrs(maxAgeSeconds) {
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${COOKIE_SECURE ? '; Secure' : ''}`;
}

export function createSession(res) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  db.prepare('INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)').run(sha256(token), now + SESSION_TTL);
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; ${cookieAttrs(SESSION_TTL / 1000)}`);
}

export function destroySession(req, res) {
  const token = readCookie(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; ${cookieAttrs(0)}`);
}

export function destroyAllSessions() {
  db.prepare('DELETE FROM sessions').run();
}

export function isAdmin(req) {
  const token = readCookie(req);
  if (!token) return false;
  const row = db.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').get(sha256(token));
  return Boolean(row && row.expires_at > Date.now());
}

export function requireAdmin(req, res, next) {
  if (!isAdmin(req)) throw new HttpError(401, '请先登录');
  next();
}
