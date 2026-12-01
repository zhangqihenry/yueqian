import { useEffect, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api, errorMessage, uploadTo, type FontInfo, type FontState } from '../../lib/api';
import { cls, formatSize } from '../../lib/format';
import { IconClose, IconEye, IconRefresh, IconType, IconUpload, Spinner } from '../../components/Icons';
import { Button, Field, Skeleton } from '../../components/ui';
import { Modal } from '../../components/Overlay';
import { toast } from '../../components/Toast';

/* ---------- 修改密码 ---------- */

function PasswordForm({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ current?: string; next?: string; repeat?: string }>({});
  const [shake, setShake] = useState(0);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!current) found.current = '请输入当前密码';
    if (next.length < 8) found.next = '新密码至少 8 位';
    else if (next === current) found.next = '新密码不能与当前密码相同';
    if (repeat !== next) found.repeat = '两次输入的新密码不一致';
    setErrors(found);
    if (Object.keys(found).length) {
      setShake((value) => value + 1);
      return;
    }
    setSaving(true);
    try {
      await api('/api/admin/password', { method: 'POST', body: { current, next } });
      toast.success('密码已修改');
      onClose();
    } catch (error) {
      setErrors({ current: errorMessage(error) });
      setShake((value) => value + 1);
    } finally {
      setSaving(false);
    }
  };

  const type = show ? 'text' : 'password';
  return (
    <form onSubmit={submit} className="form-stack">
      <Field label="当前密码" error={errors.current} shake={errors.current ? shake : 0}>
        <div className="input-wrap">
          <input className="input" type={type} value={current} autoFocus autoComplete="current-password" onChange={(event) => setCurrent(event.target.value)} />
          <button type="button" className="input-suffix" onClick={() => setShow((value) => !value)} aria-label={show ? '隐藏密码' : '显示密码'}>
            <IconEye off={!show} size={18} />
          </button>
        </div>
      </Field>
      <Field label="新密码" error={errors.next} shake={errors.next ? shake : 0}>
        <input className="input" type={type} value={next} autoComplete="new-password" onChange={(event) => setNext(event.target.value)} />
      </Field>
      <Field label="再次输入新密码" error={errors.repeat} shake={errors.repeat ? shake : 0}>
        <input className="input" type={type} value={repeat} autoComplete="new-password" onChange={(event) => setRepeat(event.target.value)} />
      </Field>
      <div className="form-actions">
        <Button onClick={onClose} disabled={saving}>
          取消
        </Button>
        <Button variant="primary" type="submit" loading={saving}>
          保存
        </Button>
      </div>
    </form>
  );
}

export function PasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="修改密码" width={420}>
      <PasswordForm onClose={onClose} />
    </Modal>
  );
}

/* ---------- 部门名单 ---------- */

function DepartmentsForm({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<string[] | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ departments: string[] }>('/api/admin/settings')
      .then((data) => setList(data.departments))
      .catch((error) => toast.error(errorMessage(error)));
  }, []);

  // 支持一次粘贴多个部门，以换行、逗号或顿号分隔
  const add = (text: string) => {
    const names = text
      .split(/[\n,，、;；]+/)
      .map((name) => name.trim())
      .filter(Boolean);
    if (!names.length) return;
    setList((current) => [...new Set([...(current ?? []), ...names])]);
    setDraft('');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      add(draft);
    } else if (event.key === 'Backspace' && !draft && list?.length) {
      setList(list.slice(0, -1));
    }
  };

  const save = async () => {
    const departments = [...new Set([...(list ?? []), ...(draft.trim() ? [draft.trim()] : [])])];
    setSaving(true);
    try {
      await api('/api/admin/settings', { method: 'PUT', body: { departments } });
      toast.success(departments.length ? '部门名单已保存' : '已清空，员工将自行填写部门');
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="form-stack">
      <p className="dialog-text">设置后，员工确认时从名单中选择部门，导出的表格里部门名称保持一致。留空则由员工自行填写。</p>
      <div className="tags">
        <AnimatePresence initial={false}>
          {list?.map((name) => (
            <motion.span
              key={name}
              layout
              className="tag"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            >
              {name}
              <button type="button" onClick={() => setList(list.filter((item) => item !== name))} aria-label={`移除${name}`}>
                <IconClose size={13} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <motion.input
          layout
          className="tags-input"
          value={draft}
          placeholder={list?.length ? '继续添加' : '输入部门名称后按回车，可粘贴多个'}
          autoFocus
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onPaste={(event) => {
            const text = event.clipboardData.getData('text');
            if (/[\n,，、;；]/.test(text)) {
              event.preventDefault();
              add(text);
            }
          }}
        />
      </div>
      <div className="form-actions">
        <Button onClick={onClose} disabled={saving}>
          取消
        </Button>
        <Button variant="primary" loading={saving} disabled={!list} onClick={save}>
          保存
        </Button>
      </div>
    </div>
  );
}

export function DepartmentsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="部门名单" width={520}>
      <DepartmentsForm onClose={onClose} />
    </Modal>
  );
}

/* ---------- 预览字体 ---------- */

interface Pending {
  key: number;
  name: string;
  progress: number;
}

let pendingKey = 1;

function FontsPanel({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<FontState | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [dragging, setDragging] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<FontState>('/api/admin/fonts')
      .then(setState)
      .catch((error) => toast.error(errorMessage(error)));
  }, []);

  const rebuild = async () => {
    setRebuilding(true);
    try {
      const { count } = await api<{ count: number }>('/api/admin/previews/rebuild', { method: 'POST' });
      toast.success(count ? `正在重新生成 ${count} 份文档的预览` : '目前没有需要重新生成预览的文档');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRebuilding(false);
    }
  };

  const add = async (files: FileList | File[]) => {
    if (!state) return;
    let added = 0;
    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!state.exts.includes(ext)) {
        toast.error(`「${file.name}」不是字体文件`);
        continue;
      }
      if (file.size > state.maxMb * 1024 * 1024) {
        toast.error(`「${file.name}」超过了 ${state.maxMb} MB 的大小限制`);
        continue;
      }
      const key = pendingKey++;
      setPending((list) => [...list, { key, name: file.name, progress: 0 }]);
      try {
        const font = await uploadTo<FontInfo>('/api/admin/fonts', file, (progress) =>
          setPending((list) => list.map((item) => (item.key === key ? { ...item, progress } : item))),
        );
        setState((current) =>
          current
            ? { ...current, fonts: [...current.fonts.filter((item) => item.name !== font.name), font].sort((a, b) => a.name.localeCompare(b.name)) }
            : current,
        );
        added++;
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setPending((list) => list.filter((item) => item.key !== key));
      }
    }
    if (added) {
      toast.info(`已添加 ${added} 个字体，已有文档的预览仍是原来的版面`, { duration: 9000, action: { label: '重新生成', onClick: rebuild } });
    }
  };

  const remove = async (font: FontInfo) => {
    try {
      await api(`/api/admin/fonts/${encodeURIComponent(font.name)}`, { method: 'DELETE' });
      setState((current) => (current ? { ...current, fonts: current.fonts.filter((item) => item.name !== font.name) } : current));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    add(event.dataTransfer.files);
  };

  if (state && !state.available) {
    return (
      <div className="form-stack">
        <p className="dialog-text">这台服务器没有启用 Office 文档的在线预览，Word、Excel、PowerPoint 文件由员工下载后查看，不需要添加字体。</p>
        <div className="form-actions">
          <Button variant="primary" onClick={onClose}>
            知道了
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="form-stack">
      <p className="dialog-text">Word、Excel、PowerPoint 的在线预览在服务器上排版。文档用到的字体不在下面时，会以思源字体代替，文字不会缺失，版面可能与原稿略有出入。</p>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={state?.exts.map((ext) => `.${ext}`).join(',')}
        onChange={(event) => {
          if (event.target.files) add(event.target.files);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        className={cls('dropzone', dragging && 'is-dragging')}
        disabled={!state}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <motion.span animate={{ y: dragging ? -4 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
          <IconUpload size={22} />
        </motion.span>
        <span>点击选择或拖入字体文件，支持 TTF、OTF、TTC</span>
      </button>

      <ul className="fontlist">
        {!state && <Skeleton width="60%" height={18} style={{ margin: '14px 0' }} />}
        <AnimatePresence initial={false}>
          {pending.map((item) => (
            <motion.li key={`p${item.key}`} layout className="fontitem" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <div className="fontitem-row">
                <span className="fontitem-icon">
                  <Spinner size={16} />
                </span>
                <span className="fontitem-name">
                  <b>{item.name}</b>
                </span>
                <span className="muted">{Math.round(item.progress * 100)}%</span>
              </div>
            </motion.li>
          ))}
          {state?.fonts.map((font) => (
            <motion.li key={font.name} layout className="fontitem" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <div className="fontitem-row">
                <span className="fontitem-icon">
                  <IconType size={17} />
                </span>
                <span className="fontitem-name">
                  <b>{font.families.length ? font.families.join('、') : font.name}</b>
                  <i>
                    {font.families.length ? `${font.name} · ` : ''}
                    {formatSize(font.size)}
                  </i>
                </span>
                <button type="button" className="upitem-remove" onClick={() => remove(font)} aria-label={`删除${font.name}`}>
                  <IconClose size={15} />
                </button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
        {state && (
          <li className="fontitem">
            <div className="fontitem-row">
              <span className="fontitem-icon">
                <IconType size={17} />
              </span>
              <span className="fontitem-name">
                <b>思源黑体、思源宋体</b>
              </span>
              <span className="muted">内置</span>
            </div>
          </li>
        )}
      </ul>

      <div className="form-actions">
        <Button icon={<IconRefresh size={16} />} loading={rebuilding} disabled={!state} onClick={rebuild}>
          重新生成预览
        </Button>
        <span className="grow" />
        <Button variant="primary" onClick={onClose}>
          完成
        </Button>
      </div>
    </div>
  );
}

export function FontsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="预览字体" width={540}>
      <FontsPanel onClose={onClose} />
    </Modal>
  );
}
