import { useEffect, useRef, useState, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api, errorMessage, uploadFile, type Batch, type BatchType, type FileInfo, type FileKind } from '../../lib/api';
import { TYPE_META, cls, formatSize } from '../../lib/format';
import { FileKindIcon, IconCheckDraw, IconClose, IconUpload } from '../../components/Icons';
import { Button, Field, Segmented } from '../../components/ui';
import { Modal } from '../../components/Overlay';
import { toast } from '../../components/Toast';

interface QueueItem {
  key: number;
  file: File;
  progress: number;
  status: 'waiting' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface Rules {
  maxUploadMb: number;
  allowedExts: string[];
}

const VIDEO_EXTS = ['mp4', 'm4v', 'mov', 'webm', 'avi', 'mkv', 'wmv', 'flv', 'mpg', 'mpeg', '3gp'];
const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];
const extOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';
const guessKind = (name: string): FileKind => (VIDEO_EXTS.includes(extOf(name)) ? 'video' : IMAGE_EXTS.includes(extOf(name)) ? 'image' : 'pdf');

let nextKey = 1;

function EditorBody({ batch, onClose, onBusy }: { batch?: Batch; onClose: () => void; onBusy: (busy: boolean) => void }) {
  const isNew = !batch;
  const [title, setTitle] = useState(batch?.title ?? '');
  const [description, setDescription] = useState(batch?.description ?? '');
  const [type, setType] = useState<BatchType>(batch?.type ?? 'read');
  const [publish, setPublish] = useState(true);
  const [existing, setExisting] = useState<FileInfo[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [rules, setRules] = useState<Rules | null>(null);
  const [errors, setErrors] = useState<{ title?: string; files?: string }>({});
  const [shake, setShake] = useState(0);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  /** 新建过程中若部分文件上传失败，批次已经存在，重试时沿用它 */
  const createdRef = useRef<Batch | undefined>(batch);

  useEffect(() => {
    api<Rules>('/api/admin/upload-rules')
      .then(setRules)
      .catch(() => undefined);
    if (batch) {
      api<Batch>(`/api/admin/batches/${batch.id}`)
        .then((data) => setExisting(data.files ?? []))
        .catch(() => undefined);
    }
  }, [batch]);

  const addFiles = (list: FileList | File[]) => {
    const accepted: QueueItem[] = [];
    for (const file of Array.from(list)) {
      if (rules && !rules.allowedExts.includes(extOf(file.name))) {
        toast.error(`不支持「${file.name}」的格式`);
        continue;
      }
      if (rules && file.size > rules.maxUploadMb * 1024 * 1024) {
        toast.error(`「${file.name}」超过了 ${rules.maxUploadMb} MB 的大小限制`);
        continue;
      }
      accepted.push({ key: nextKey++, file, progress: 0, status: 'waiting' });
    }
    if (accepted.length) {
      setQueue((current) => [...current, ...accepted]);
      setErrors((current) => ({ ...current, files: undefined }));
    }
  };

  const patchItem = (key: number, patch: Partial<QueueItem>) => {
    setQueue((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const remaining = existing.filter((file) => !removed.includes(file.id));

  const save = async () => {
    const nextErrors: typeof errors = {};
    if (!title.trim()) nextErrors.title = '请填写标题';
    if (remaining.length + queue.length === 0) nextErrors.files = '请至少添加一个文件';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setShake((value) => value + 1);
      return;
    }

    setSaving(true);
    onBusy(true);
    try {
      const fields = { title, description, type };
      let target = createdRef.current;
      if (target) await api(`/api/admin/batches/${target.id}`, { method: 'PATCH', body: fields });
      else {
        target = await api<Batch>('/api/admin/batches', { method: 'POST', body: fields });
        createdRef.current = target;
      }

      let failed = 0;
      for (const item of queue) {
        if (item.status === 'done') continue;
        patchItem(item.key, { status: 'uploading', progress: 0, error: undefined });
        try {
          await uploadFile(target.id, item.file, (progress) => patchItem(item.key, { progress }));
          patchItem(item.key, { status: 'done', progress: 1 });
        } catch (error) {
          failed++;
          patchItem(item.key, { status: 'error', error: errorMessage(error) });
        }
      }
      if (failed) {
        toast.error(`${failed} 个文件上传失败，可移除后保存或直接重试`);
        return;
      }

      for (const id of removed) await api(`/api/admin/files/${id}`, { method: 'DELETE' });
      if (isNew && publish) await api(`/api/admin/batches/${target.id}`, { method: 'PATCH', body: { status: 'active' } });
      toast.success(isNew ? (publish ? '已发布' : '已保存，尚未发布') : '已保存');
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
      onBusy(false);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!saving) addFiles(event.dataTransfer.files);
  };

  return (
    <>
      <div className="modal-scroll">
        <Field label="标题" error={errors.title} shake={errors.title ? shake : 0}>
          <input
            className="input"
            value={title}
            maxLength={120}
            autoFocus={isNew}
            disabled={saving}
            onChange={(event) => {
              setTitle(event.target.value);
              setErrors((current) => ({ ...current, title: undefined }));
            }}
          />
        </Field>

        <Field label="确认方式">
          <Segmented
            className="seg-block"
            value={type}
            onChange={(value) => !saving && setType(value)}
            options={(Object.keys(TYPE_META) as BatchType[]).map((key) => ({ value: key, label: TYPE_META[key].label, tone: TYPE_META[key].tone }))}
          />
        </Field>

        <Field label="说明">
          <textarea className="input" rows={2} value={description} maxLength={2000} disabled={saving} placeholder="选填" onChange={(event) => setDescription(event.target.value)} />
        </Field>

        <Field label="文件" error={errors.files} shake={errors.files ? shake : 0}>
          <input
            ref={inputRef}
            type="file"
            multiple
            hidden
            accept={rules?.allowedExts.map((ext) => `.${ext}`).join(',')}
            onChange={(event) => {
              if (event.target.files) addFiles(event.target.files);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className={cls('dropzone', dragging && 'is-dragging')}
            disabled={saving}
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
            <span>点击选择或拖入文件，可一次添加多个</span>
          </button>

          <ul className="uplist">
            <AnimatePresence initial={false}>
              {remaining.map((file) => (
                <motion.li key={file.id} layout className="upitem" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <div className="upitem-row">
                    <FileKindIcon kind={file.kind} size={18} />
                    <span className="upitem-name">{file.name}</span>
                    <span className="muted">{formatSize(file.size)}</span>
                    <button type="button" className="upitem-remove" disabled={saving} onClick={() => setRemoved((current) => [...current, file.id])} aria-label="移除">
                      <IconClose size={15} />
                    </button>
                  </div>
                </motion.li>
              ))}
              {queue.map((item) => (
                <motion.li
                  key={`q${item.key}`}
                  layout
                  className={cls('upitem', `is-${item.status}`)}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <div className="upitem-row">
                    <FileKindIcon kind={guessKind(item.file.name)} size={18} />
                    <span className="upitem-name">{item.file.name}</span>
                    <span className="muted">
                      {item.status === 'uploading' ? `${Math.round(item.progress * 100)}%` : item.status === 'error' ? item.error : formatSize(item.file.size)}
                    </span>
                    {item.status === 'done' ? (
                      <span className="upitem-done">
                        <IconCheckDraw size={16} />
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="upitem-remove"
                        disabled={saving}
                        onClick={() => setQueue((current) => current.filter((entry) => entry.key !== item.key))}
                        aria-label="移除"
                      >
                        <IconClose size={15} />
                      </button>
                    )}
                  </div>
                  {(item.status === 'uploading' || item.status === 'done') && (
                    <div className="upitem-bar">
                      <motion.i animate={{ width: `${item.progress * 100}%` }} transition={{ ease: 'linear', duration: 0.2 }} />
                    </div>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Field>
      </div>

      <footer className="modal-foot">
        {isNew && (
          <label className="switch">
            <input type="checkbox" checked={publish} disabled={saving} onChange={(event) => setPublish(event.target.checked)} />
            <i />
            <span>上传后立即发布</span>
          </label>
        )}
        <span className="grow" />
        <Button onClick={onClose} disabled={saving}>
          取消
        </Button>
        <Button variant="primary" loading={saving} onClick={save}>
          {isNew ? (publish ? '上传并发布' : '上传并保存') : '保存'}
        </Button>
      </footer>
    </>
  );
}

export function BatchEditor({ open, batch, onClose }: { open: boolean; batch?: Batch; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={batch ? '编辑批次' : '新建批次'} width={600} dismissable={!busy} className="modal-flush">
      <EditorBody batch={batch} onClose={onClose} onBusy={setBusy} />
    </Modal>
  );
}
