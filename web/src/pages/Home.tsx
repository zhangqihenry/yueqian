import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useViewTransitionState } from 'react-router';
import { motion } from 'motion/react';
import { api, errorMessage, loadMeta, type Batch } from '../lib/api';
import { REPO_URL, TYPE_META, cls, dateParts } from '../lib/format';
import { loadConfirmed, type ConfirmedMark } from '../lib/storage';
import { IconArrowRight, IconChevron, IconGithub, IconLock } from '../components/Icons';
import { Brand, Button, Collapse, NumberRoll, Skeleton, TypeChip } from '../components/ui';
import { Stamp } from '../components/Stamp';

function Row({ batch, mark, index }: { batch: Batch; mark?: ConfirmedMark; index: number }) {
  const to = `/b/${batch.id}`;
  const transitioning = useViewTransitionState(to);
  const meta = TYPE_META[batch.type];
  const date = dateParts(batch.createdAt);
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.05, type: 'spring', stiffness: 260, damping: 28 }}
    >
      <Link to={to} state={{ batch }} viewTransition className={cls('row', mark && 'is-done')}>
        <span className="row-date">
          <b>{date.day}</b>
          <i>{date.year}</i>
        </span>
        <span className="row-main">
          <span className="row-title" style={transitioning ? { viewTransitionName: 'batch-title' } : undefined}>
            {batch.title}
          </span>
          <span className="row-meta">
            <TypeChip tone={meta.tone}>{meta.label}</TypeChip>
            <span>{batch.fileCount} 个文件</span>
          </span>
        </span>
        {mark ? (
          <span className="row-stamp">
            <Stamp text={meta.done} width={78} />
          </span>
        ) : (
          <span className="row-go">
            <IconArrowRight size={18} />
          </span>
        )}
      </Link>
    </motion.li>
  );
}

export default function Home() {
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [error, setError] = useState('');
  const [siteName, setSiteName] = useState('阅签');
  const [showDone, setShowDone] = useState(false);
  const confirmed = useMemo(() => loadConfirmed(), [batches]);

  const load = useCallback(() => {
    setError('');
    api<Batch[]>('/api/batches')
      .then(setBatches)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    load();
    loadMeta()
      .then((meta) => setSiteName(meta.siteName))
      .catch(() => undefined);
  }, [load]);

  const pending = batches?.filter((batch) => !confirmed[batch.id]) ?? [];
  const done = batches?.filter((batch) => confirmed[batch.id]) ?? [];

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <Brand name={siteName} />
          <div className="topbar-actions">
            <a className="icon-btn" href={REPO_URL} target="_blank" rel="noreferrer" data-tip="GitHub" data-tip-side="bottom" aria-label="GitHub 项目主页">
              <IconGithub size={18} />
            </a>
            <Link to="/admin" viewTransition className="icon-btn" data-tip="管理后台" data-tip-side="bottom" aria-label="管理后台">
              <IconLock size={18} />
            </Link>
          </div>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <div className="hero-num">{batches ? <NumberRoll value={pending.length} /> : <Skeleton width={84} height={104} radius={14} />}</div>
          <h1 className="hero-title">{batches && pending.length === 0 ? '没有待确认的文件' : '份文件待确认'}</h1>
        </section>

        {error && (
          <div className="blank">
            <p>{error}</p>
            <Button variant="soft" onClick={load}>
              重新加载
            </Button>
          </div>
        )}

        {!batches && !error && (
          <ul className="ledger">
            {[0, 1, 2].map((i) => (
              <li key={i} className="row row-skeleton">
                <Skeleton width={56} height={40} />
                <span className="row-main">
                  <Skeleton width={`${62 - i * 12}%`} height={20} />
                  <Skeleton width={120} height={14} />
                </span>
              </li>
            ))}
          </ul>
        )}

        {batches && pending.length > 0 && (
          <ul className="ledger">
            {pending.map((batch, index) => (
              <Row key={batch.id} batch={batch} index={index} />
            ))}
          </ul>
        )}

        {done.length > 0 && (
          <section className="done-section">
            <button type="button" className="done-toggle" onClick={() => setShowDone((value) => !value)} aria-expanded={showDone}>
              <span>已确认</span>
              <span className="done-count">{done.length}</span>
              <motion.span animate={{ rotate: showDone ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }}>
                <IconChevron size={18} />
              </motion.span>
            </button>
            <Collapse open={showDone}>
              <ul className="ledger">
                {done.map((batch, index) => (
                  <Row key={batch.id} batch={batch} mark={confirmed[batch.id]} index={index} />
                ))}
              </ul>
            </Collapse>
          </section>
        )}
      </main>
    </div>
  );
}
