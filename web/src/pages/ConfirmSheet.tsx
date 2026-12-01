import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ApiError, api, errorMessage, loadMeta, type Batch } from '../lib/api';
import { TYPE_META, formatDateTime } from '../lib/format';
import { loadProfile, markConfirmed, saveProfile } from '../lib/storage';
import { Modal } from '../components/Overlay';
import { Select } from '../components/Menu';
import { SignatureInput } from '../components/SignatureInput';
import { Stamp } from '../components/Stamp';
import { Button, Field, MagneticButton } from '../components/ui';
import { toast } from '../components/Toast';

interface Result {
  name: string;
  createdAt: number;
  confirmCount: number;
}

type Errors = Partial<Record<'name' | 'employeeNo' | 'department' | 'signature', string>>;

function SheetBody({ batch, onClose, onDone }: { batch: Batch; onClose: () => void; onDone: (result: Result) => void }) {
  const meta = TYPE_META[batch.type];
  const [profile, setProfile] = useState(loadProfile);
  const [departments, setDepartments] = useState<string[]>([]);
  const [signature, setSignature] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [shake, setShake] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    loadMeta(true)
      .then((data) => {
        setDepartments(data.departments);
        // 上次填写的部门已不在名单里时清空，让员工重新选择
        if (data.departments.length) {
          setProfile((current) => (data.departments.includes(current.department) ? current : { ...current, department: '' }));
        }
      })
      .catch(() => undefined);
  }, []);

  const set = (key: 'name' | 'employeeNo' | 'department', value: string) => {
    setProfile((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async () => {
    const next: Errors = {};
    if (!profile.name.trim()) next.name = '请填写姓名';
    if (!profile.employeeNo.trim()) next.employeeNo = '请填写工号';
    if (!profile.department.trim()) next.department = departments.length ? '请选择部门' : '请填写部门';
    if (!signature) next.signature = '请完成签名';
    setErrors(next);
    if (Object.keys(next).length) {
      setShake((value) => value + 1);
      return;
    }
    setSubmitting(true);
    try {
      const data = await api<Result>(`/api/batches/${batch.id}/confirmations`, {
        method: 'POST',
        body: { ...profile, signature },
      });
      saveProfile({ name: profile.name.trim(), employeeNo: profile.employeeNo.trim(), department: profile.department.trim() });
      markConfirmed(batch.id, { name: data.name, at: data.createdAt });
      setResult(data);
      onDone(data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ employeeNo: error.message });
        setShake((value) => value + 1);
      } else {
        toast.error(errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {result ? (
        <motion.div key="done" className="sheet-done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          <div className="sheet-done-stamp">
            <motion.span
              className="sheet-done-ring"
              initial={{ scale: 0.6, opacity: 0.5 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.7, delay: 0.32, ease: 'easeOut' }}
            />
            <Stamp text={meta.done} width={190} animate />
          </div>
          <motion.div className="sheet-done-text" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
            <strong>{result.name}</strong>
            <span>{formatDateTime(result.createdAt)}</span>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
            <Button variant="soft" size="lg" onClick={onClose}>
              完成
            </Button>
          </motion.div>
        </motion.div>
      ) : (
        <motion.form
          key="form"
          className="sheet-form"
          exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <p className="sheet-title">{batch.title}</p>
          <div className="field-row">
            <Field label="姓名" error={errors.name} shake={errors.name ? shake : 0}>
              <input className="input" value={profile.name} maxLength={30} autoComplete="name" onChange={(event) => set('name', event.target.value)} />
            </Field>
            <Field label="工号" error={errors.employeeNo} shake={errors.employeeNo ? shake : 0}>
              <input className="input" value={profile.employeeNo} maxLength={30} autoComplete="off" onChange={(event) => set('employeeNo', event.target.value)} />
            </Field>
          </div>
          <Field label="部门" error={errors.department} shake={errors.department ? shake : 0}>
            {departments.length ? (
              <Select value={profile.department} options={departments} placeholder="请选择" invalid={Boolean(errors.department)} onChange={(value) => set('department', value)} />
            ) : (
              <input className="input" value={profile.department} maxLength={40} onChange={(event) => set('department', event.target.value)} />
            )}
          </Field>
          <Field error={errors.signature} shake={errors.signature ? shake : 0}>
            <SignatureInput
              invalid={Boolean(errors.signature)}
              onChange={(value) => {
                setSignature(value);
                if (value) setErrors((current) => ({ ...current, signature: undefined }));
              }}
            />
          </Field>
          <div className="sheet-submit">
            <MagneticButton type="submit" loading={submitting}>
              {meta.action}
            </MagneticButton>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}

export function ConfirmSheet({ open, batch, onClose, onDone }: { open: boolean; batch: Batch; onClose: () => void; onDone: (result: Result) => void }) {
  return (
    <Modal open={open} onClose={onClose} title={TYPE_META[batch.type].action} width={560} className="sheet">
      <SheetBody batch={batch} onClose={onClose} onDone={onDone} />
    </Modal>
  );
}
