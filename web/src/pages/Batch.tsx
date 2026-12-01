import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { api, downloadUrl, errorMessage, loadMeta, type Batch } from '../lib/api';
import { TYPE_META, cls, formatDate, formatDateTime, formatSize } from '../lib/format';
import { loadConfirmed, type ConfirmedMark } from '../lib/storage';
import { FileKindIcon, IconArrowLeft, IconDownload } from '../components/Icons';
import { Brand, MagneticButton, NumberRoll, Skeleton, TypeChip } from '../components/ui';
import { FileViewer } from '../components/FileViewer';
import { Stamp } from '../components/Stamp';
import { ConfirmSheet } from './ConfirmSheet';

export default function BatchPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const [batch, setBatch] = useState<Batch | null>((location.state as { batch?: Batch } | null)?.batch ?? null);
  const [missing, setMissing] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mark, setMark] = useState<ConfirmedMark | undefined>(() => loadConfirmed()[id]);
  const [siteName, setSiteName] = useState('阅签');

  const load = useCallback(() => {
    api<Batch>(`/api/batches/${id}`)
      .then((data) => {
        setBatch(data);
        setMissing('');
      })
      .catch((error) => setMissing(errorMessage(error)));
  }, [id]);

  useEffect(() => {
    load();
    loadMeta()
      .then((meta) => setSiteName(meta.siteName))
      .catch(() => undefined);
  }, [load]);

  // 有文档仍在生成预览时，定时刷新状态
  const converting = batch?.files?.some((file) => file.preview === 'pending') ?? false;
  useEffect(() => {
    if (!converting) return;
    const timer = window.setInterval(load, 4000);
    return () => window.clearInterval(timer);
  }, [converting, load]);

  if (missing) {
    return (
      <div className="page page-center">
        <div className="blank">
          <p>{missing}</p>
          <Link to="/" viewTransition className="btn btn-soft btn-md">
            返回文件列表
          </Link>
        </div>
      </div>
    );
  }

  const meta = batch ? TYPE_META[batch.type] : null;
  const files = batch?.files;
  const active = files?.find((file) => file.id === activeId) ?? files?.[0];

  return (
    <div className="page has-bar">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" viewTransition className="back" aria-label="返回文件列表">
            <span className="back-icon">
              <IconArrowLeft size={18} />
            </span>
            <Brand name={siteName} />
          </Link>
        </div>
      </header>

      <main className="container doc">
        <header className="doc-head">
          <div className="doc-meta">
            {batch && meta ? (
              <>
                <TypeChip tone={meta.tone}>{meta.label}</TypeChip>
                <time>{formatDate(batch.createdAt)}</time>
              </>
            ) : (
              <Skeleton width={140} height={22} />
            )}
          </div>
          {batch ? (
            <h1 className="doc-title" style={{ viewTransitionName: 'batch-title' }}>
              {batch.title}
            </h1>
          ) : (
            <Skeleton width="70%" height={38} />
          )}
          {batch?.description && <p className="doc-desc">{batch.description}</p>}
        </header>

        {files && files.length > 1 && (
          <nav className="file-tabs" aria-label="文件列表">
            {files.map((file) => {
              const selected = file.id === active?.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  className={cls('file-tab', selected && 'is-active')}
                  title={file.name}
                  onClick={(event) => {
                    setActiveId(file.id);
                    // 标签较多需要横向滚动时，把点选的标签移到可见位置
                    event.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                  }}
                >
                  {selected && <motion.span layoutId="file-tab-pill" className="file-tab-pill" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                  <FileKindIcon kind={file.kind} size={17} />
                  <span>{file.name}</span>
                </button>
              );
            })}
          </nav>
        )}

        {active ? (
          <>
            <div className="file-bar">
              <span className="file-bar-name">
                {files!.length === 1 && <FileKindIcon kind={active.kind} size={18} />}
                <span>{active.name}</span>
              </span>
              <span className="muted">{formatSize(active.size)}</span>
              <a className="btn btn-ghost btn-sm" href={downloadUrl(active)}>
                <IconDownload size={16} />
                <span>下载</span>
              </a>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                className="viewer"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <FileViewer file={active} />
              </motion.div>
            </AnimatePresence>
          </>
        ) : (
          <div className="viewer">
            <div className="pdf">
              <div className="pdf-page page-skeleton" style={{ aspectRatio: '1 / 1.1' }}>
                <div className="page-skeleton-lines">
                  <Skeleton width="46%" height={22} />
                  {[92, 100, 96, 88, 100, 72].map((width, i) => (
                    <Skeleton key={i} width={`${width}%`} height={12} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {batch && meta && (
        <motion.footer className="confirm-bar" initial={{ y: 90 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 30, delay: 0.15 }}>
          <div className="confirm-bar-inner">
            <div className="confirm-count">
              <NumberRoll value={batch.confirmCount} />
              <span>人已确认</span>
            </div>
            {mark ? (
              <div className="confirm-done">
                <span className="confirm-done-text">
                  <b>{mark.name}</b>
                  <i>{formatDateTime(mark.at)}</i>
                </span>
                <Stamp text={meta.done} width={92} />
              </div>
            ) : (
              <MagneticButton onClick={() => setSheetOpen(true)}>{meta.action}</MagneticButton>
            )}
          </div>
        </motion.footer>
      )}

      {batch && (
        <ConfirmSheet
          open={sheetOpen}
          batch={batch}
          onClose={() => setSheetOpen(false)}
          onDone={(result) => {
            setMark({ name: result.name, at: result.createdAt });
            setBatch((current) => (current ? { ...current, confirmCount: result.confirmCount } : current));
          }}
        />
      )}
    </div>
  );
}
