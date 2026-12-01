/**
 * 重置管理员密码。
 *   node server/reset-password.js           重置为初始密码
 *   node server/reset-password.js 新密码     重置为指定密码
 * 重置后所有已登录的会话立即失效。
 */
import './db.js';
import { destroyAllSessions, setPassword } from './auth.js';
import { INITIAL_PASSWORD } from './config.js';

const custom = process.argv[2];

if (custom !== undefined && (custom.length < 8 || custom.length > 64)) {
  console.error('密码长度需为 8 至 64 位。');
  process.exit(1);
}

setPassword(custom ?? INITIAL_PASSWORD, { initial: custom === undefined });
destroyAllSessions();
console.log(custom === undefined ? `管理员密码已重置为初始密码：${INITIAL_PASSWORD}` : '管理员密码已重置为指定的新密码。');
