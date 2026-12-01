import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { api, errorMessage, loadMeta } from '../../lib/api';
import { IconEye, Spinner } from '../../components/Icons';
import { Brand, Field, MagneticButton } from '../../components/ui';
import Dashboard from './Dashboard';

interface Session {
  authed: boolean;
  initialPassword: boolean;
}

function Login({ siteName, onDone }: { siteName: string; onDone: (session: Session) => void }) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError('请输入密码');
      setShake((value) => value + 1);
      return;
    }
    setLoading(true);
    try {
      onDone(await api<Session>('/api/admin/login', { method: 'POST', body: { password } }));
    } catch (err) {
      setError(errorMessage(err));
      setShake((value) => value + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page page-center">
      <motion.form
        className="login-card"
        onSubmit={submit}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      >
        <Brand name={siteName} sub="管理后台" />
        <Field error={error} shake={shake}>
          <div className="input-wrap">
            <input
              className="input"
              type={show ? 'text' : 'password'}
              value={password}
              placeholder="管理员密码"
              autoFocus
              autoComplete="current-password"
              onChange={(event) => {
                setPassword(event.target.value);
                setError('');
              }}
            />
            <button type="button" className="input-suffix" onClick={() => setShow((value) => !value)} aria-label={show ? '隐藏密码' : '显示密码'}>
              <IconEye off={!show} size={18} />
            </button>
          </div>
        </Field>
        <MagneticButton type="submit" loading={loading}>
          登录
        </MagneticButton>
        <Link to="/" viewTransition className="login-back">
          返回员工端
        </Link>
      </motion.form>
    </div>
  );
}

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [siteName, setSiteName] = useState('阅签');

  useEffect(() => {
    api<Session>('/api/admin/me')
      .then(setSession)
      .catch(() => setSession({ authed: false, initialPassword: false }));
    loadMeta()
      .then((meta) => setSiteName(meta.siteName))
      .catch(() => undefined);
  }, []);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!session ? (
        <motion.div key="loading" className="page page-center" exit={{ opacity: 0, transition: { duration: 0.1 } }}>
          <Spinner size={22} />
        </motion.div>
      ) : session.authed ? (
        <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <Dashboard
            siteName={siteName}
            initialPassword={session.initialPassword}
            onLogout={() => setSession({ authed: false, initialPassword: false })}
          />
        </motion.div>
      ) : (
        <motion.div key="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
          <Login siteName={siteName} onDone={setSession} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
