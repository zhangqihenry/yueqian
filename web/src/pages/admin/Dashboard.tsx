import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ApiError, api, errorMessage, rawUrl, type Batch, type BatchStatus } from '../../lib/api';
import { REPO_URL, TYPE_META, cls, formatDate, formatSize } from '../../lib/format';
import {
  FileKindIcon,
  IconBuilding,
  IconChevron,
  IconEdit,
  IconExternal,
  IconGithub,
  IconKey,
  IconLogout,
  IconMore,
  IconPlayPause,
  IconPlus,
  IconSettings,
  IconStaffSite,
  IconTable,
  IconTrash,
  IconType,
} from '../../components/Icons';
import { Brand, Collapse, IconButton, MagneticButton, NumberRoll, Segmented, Skeleton, TypeChip } from '../../components/ui';
import { Menu } from '../../components/Menu';
import { ConfirmDialog } from '../../components/Overlay';
import { toast } from '../../components/Toast';
import { BatchEditor } from './BatchEditor';
import { ConfirmationsDrawer } from './ConfirmationsDrawer';
import { DepartmentsModal, FontsModal, PasswordModal } from './Settings';

type Filter = 'all' | BatchStatus;

const PREVIEW_TEXT: Record<string, string> = { pending: '预览生成中', failed: '仅支持下载' };

function BatchFiles({ batchId }: { batchId: string }) {
  const [batch, setBatch] = useState<Batch | null>(null);
  useEffect(() => {
    api<Batch>(`/api/admin/batches/${batchId}`)
      .then(setBatch)
      .catch(() => undefined);
  }, [batchId]);
  return (
    <ul className="acard-filelist">
      {!batch && <Skeleton width="50%" height={16} />}
      {batch?.files?.map((file) => (
        <li key={file.id}>
          <FileKindIcon kind={file.kind} size={17} />
          <a href={rawUrl(file)} target="_blank" rel="noreferrer">
            {file.name}
          </a>
          <span className="muted">{formatSize(file.size)}</span>
          {PREVIEW_TEXT[file.preview] && <span className="muted">{PREVIEW_TEXT[file.preview]}</span>}
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard({ siteName, initialPassword, onLogout }: { siteName: string; initialPassword: boolean; onLogout: () => void }) {
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; batch?: Batch }>({ open: false });
  const [listFor, setListFor] = useState<Batch | null>(null);
  const [deleting, setDeleting] = useState<Batch | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [settings, setSettings] = useState<'password' | 'departments' | 'fonts' | null>(null);

  const load = useCallback(() => {
    api<Batch[]>('/api/admin/batches')
      .then(setBatches)
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) onLogout();
      });
  }, [onLogout]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!initialPassword) return;
    toast.info('当前仍在使用初始密码', { duration: 8000, action: { label: '去修改', onClick: () => setSettings('password') } });
  }, [initialPassword]);

  const toggleStatus = async (batch: Batch) => {
    const status: BatchStatus = batch.status === 'active' ? 'paused' : 'active';
    try {
      const updated = await api<Batch>(`/api/admin/batches/${batch.id}`, { method: 'PATCH', body: { status } });
      setBatches((list) => list?.map((item) => (item.id === batch.id ? { ...item, status: updated.status } : item)) ?? null);
      toast.success(status === 'paused' ? '已暂停，员工端不再显示' : '已恢复发布');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api(`/api/admin/batches/${deleting.id}`, { method: 'DELETE' });
      setBatches((list) => list?.filter((item) => item.id !== deleting.id) ?? null);
      toast.success('已删除');
      setDeleting(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  };

  const logout = async () => {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => undefined);
    onLogout();
  };

  const visible = batches?.filter((batch) => filter === 'all' || batch.status === filter) ?? [];
  const activeCount = batches?.filter((batch) => batch.status === 'active').length ?? 0;
  const totalConfirm = batches?.reduce((sum, batch) => sum + batch.confirmCount, 0) ?? 0;

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner is-wide">
          <Brand name={siteName} sub="管理后台" />
          <div className="topbar-actions">
            <a className="icon-btn" href={REPO_URL} target="_blank" rel="noreferrer" data-tip="GitHub" data-tip-side="bottom" aria-label="GitHub 项目主页">
              <IconGithub size={18} />
            </a>
            <Link to="/" viewTransition className="icon-btn" data-tip="员工端" data-tip-side="bottom" aria-label="员工端">
              <IconStaffSite size={19} />
            </Link>
            <Menu
              trigger={(open) => (
                <IconButton tip={open ? undefined : '设置'} tipSide="bottom" className={cls(open && 'is-active')}>
                  <IconSettings size={18} />
                </IconButton>
              )}
              items={[
                { label: '修改密码', icon: <IconKey size={17} />, onSelect: () => setSettings('password') },
                { label: '部门名单', icon: <IconBuilding size={17} />, onSelect: () => setSettings('departments') },
                { label: '预览字体', icon: <IconType size={17} />, onSelect: () => setSettings('fonts') },
                { label: '退出登录', icon: <IconLogout size={17} />, onSelect: logout },
              ]}
            />
          </div>
        </div>
      </header>

      <main className="container is-wide">
        <section className="stats">
          {[
            ['进行中', activeCount],
            ['全部批次', batches?.length ?? 0],
            ['累计确认', totalConfirm],
          ].map(([label, value]) => (
            <div className="stat" key={label}>
              <span className="stat-num">{batches ? <NumberRoll value={value as number} /> : <Skeleton width={48} height={44} />}</span>
              <span className="stat-label">{label}</span>
            </div>
          ))}
          <div className="stats-action">
            <MagneticButton icon={<IconPlus size={18} />} onClick={() => setEditor({ open: true })}>
              新建批次
            </MagneticButton>
          </div>
        </section>

        <div className="toolbar">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: '全部' },
              { value: 'active', label: '进行中' },
              { value: 'paused', label: '已暂停' },
            ]}
          />
        </div>

        {!batches && (
          <ul className="acards">
            {[0, 1, 2].map((i) => (
              <li key={i} className="acard">
                <div className="acard-row">
                  <div className="acard-main">
                    <Skeleton width={150} height={20} />
                    <Skeleton width={`${60 - i * 10}%`} height={24} />
                    <Skeleton width={90} height={14} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {batches && visible.length === 0 && (
          <motion.div className="blank" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <p>{batches.length === 0 ? '还没有批次' : '没有符合条件的批次'}</p>
          </motion.div>
        )}

        <ul className="acards">
          <AnimatePresence mode="popLayout" initial={false}>
            {visible.map((batch) => {
              const meta = TYPE_META[batch.type];
              const paused = batch.status === 'paused';
              const open = expanded === batch.id;
              return (
                <motion.li
                  key={batch.id}
                  layout
                  className={cls('acard', paused && 'is-paused')}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
                  transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                >
                  <div className="acard-row">
                    <div className="acard-main">
                      <div className="acard-head">
                        <TypeChip tone={meta.tone}>{meta.label}</TypeChip>
                        <span className="status" data-status={batch.status}>
                          <i />
                          {paused ? '已暂停' : '进行中'}
                        </span>
                        <time>{formatDate(batch.createdAt)}</time>
                      </div>
                      <h3>{batch.title}</h3>
                      <button type="button" className="acard-files" onClick={() => setExpanded(open ? null : batch.id)} aria-expanded={open}>
                        <span>{batch.fileCount} 个文件</span>
                        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }}>
                          <IconChevron size={16} />
                        </motion.span>
                      </button>
                    </div>

                    <button type="button" className="acard-count" onClick={() => setListFor(batch)} data-tip="查看名单">
                      <NumberRoll value={batch.confirmCount} />
                      <span>人已确认</span>
                    </button>

                    <div className="acard-actions">
                      <IconButton tip={paused ? '恢复发布' : '暂停'} onClick={() => toggleStatus(batch)}>
                        <IconPlayPause paused={paused} size={19} />
                      </IconButton>
                      <a className="icon-btn" href={`/api/admin/batches/${batch.id}/export`} data-tip="导出表格" aria-label="导出表格">
                        <IconTable size={18} />
                      </a>
                      <Menu
                        trigger={(menuOpen) => (
                          <IconButton tip={menuOpen ? undefined : '更多'} className={cls(menuOpen && 'is-active')}>
                            <IconMore size={18} />
                          </IconButton>
                        )}
                        items={[
                          { label: '编辑', icon: <IconEdit size={17} />, onSelect: () => setEditor({ open: true, batch }) },
                          ...(paused
                            ? []
                            : [{ label: '在员工端查看', icon: <IconExternal size={17} />, onSelect: () => window.open(`/b/${batch.id}`, '_blank') }]),
                          { label: '删除', icon: <IconTrash size={17} />, danger: true, onSelect: () => setDeleting(batch) },
                        ]}
                      />
                    </div>
                  </div>
                  <Collapse open={open}>
                    <BatchFiles batchId={batch.id} />
                  </Collapse>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </main>

      <BatchEditor
        open={editor.open}
        batch={editor.batch}
        onClose={() => {
          setEditor((current) => ({ ...current, open: false }));
          setExpanded(null);
          load();
        }}
      />
      <ConfirmationsDrawer batch={listFor} onClose={() => setListFor(null)} onChanged={load} />
      <PasswordModal open={settings === 'password'} onClose={() => setSettings(null)} />
      <DepartmentsModal open={settings === 'departments'} onClose={() => setSettings(null)} />
      <FontsModal open={settings === 'fonts'} onClose={() => setSettings(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="删除这个批次？"
        confirmText="删除"
        danger
        loading={deleteBusy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      >
        <p className="dialog-text">
          「{deleting?.title}」的文件和 {deleting?.confirmCount ?? 0} 条确认记录将一并清除，无法恢复。如果只是不想让员工继续看到，可以改用暂停。
        </p>
      </ConfirmDialog>
    </div>
  );
}
