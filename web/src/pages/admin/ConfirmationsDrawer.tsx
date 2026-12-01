import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api, errorMessage, type Batch, type Confirmation } from '../../lib/api';
import { TYPE_META, formatDateTime } from '../../lib/format';
import { IconSearch, IconTable, IconTrash } from '../../components/Icons';
import { NumberRoll, Skeleton } from '../../components/ui';
import { Drawer } from '../../components/Overlay';
import { toast } from '../../components/Toast';

function Body({ batch, onChanged }: { batch: Batch; onChanged: () => void }) {
  const [rows, setRows] = useState<Confirmation[] | null>(null);
  const [keyword, setKeyword] = useState('');
  const [armed, setArmed] = useState<number | null>(null);

  useEffect(() => {
    api<Confirmation[]>(`/api/admin/batches/${batch.id}/confirmations`)
      .then(setRows)
      .catch((error) => toast.error(errorMessage(error)));
  }, [batch.id]);

  const filtered = useMemo(() => {
    const word = keyword.trim().toLowerCase();
    if (!rows || !word) return rows ?? [];
    return rows.filter((row) => [row.name, row.employeeNo, row.department].some((text) => text.toLowerCase().includes(word)));
  }, [rows, keyword]);

  const remove = async (row: Confirmation) => {
    if (armed !== row.id) {
      setArmed(row.id);
      return;
    }
    try {
      await api(`/api/admin/confirmations/${row.id}`, { method: 'DELETE' });
      setRows((current) => current?.filter((item) => item.id !== row.id) ?? null);
      setArmed(null);
      onChanged();
      toast.success(`已删除 ${row.name} 的确认记录`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <>
      <div className="clist-top">
        <div className="clist-count">
          {rows ? <NumberRoll value={rows.length} /> : <Skeleton width={40} height={40} />}
          <span>人{TYPE_META[batch.type].done}</span>
        </div>
        <div className="search">
          <IconSearch size={16} />
          <input value={keyword} placeholder="搜索姓名、工号、部门" onChange={(event) => setKeyword(event.target.value)} />
        </div>
      </div>

      {!rows && (
        <ul className="clist">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="crow">
              <span className="crow-who">
                <Skeleton width={70} height={17} />
                <Skeleton width={110} height={13} />
              </span>
              <Skeleton width={120} height={40} />
            </li>
          ))}
        </ul>
      )}

      {rows && filtered.length === 0 && <div className="blank is-small"><p>{rows.length === 0 ? '还没有人确认' : '没有匹配的记录'}</p></div>}

      <ul className="clist">
        <AnimatePresence initial={false}>
          {filtered.map((row) => (
            <motion.li
              key={row.id}
              layout="position"
              className="crow"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
              onMouseLeave={() => armed === row.id && setArmed(null)}
            >
              <span className="crow-who">
                <b>{row.name}</b>
                <i>
                  {row.employeeNo} · {row.department}
                </i>
              </span>
              <span className="crow-sign">
                <img src={`/api/admin/confirmations/${row.id}/signature`} alt={`${row.name}的签名`} loading="lazy" />
              </span>
              <time>{formatDateTime(row.createdAt)}</time>
              <motion.button
                layout
                type="button"
                className={armed === row.id ? 'crow-del is-armed' : 'crow-del'}
                onClick={() => remove(row)}
                aria-label="删除记录"
              >
                <IconTrash size={16} />
                {armed === row.id && <span>确认删除</span>}
              </motion.button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </>
  );
}

export function ConfirmationsDrawer({ batch, onClose, onChanged }: { batch: Batch | null; onClose: () => void; onChanged: () => void }) {
  // 关闭动画期间仍需要显示上一个批次的内容
  const lastRef = useRef<Batch | null>(batch);
  if (batch) lastRef.current = batch;
  const shown = batch ?? lastRef.current;
  return (
    <Drawer
      open={Boolean(batch)}
      onClose={onClose}
      title={shown?.title}
      footer={
        shown && (
          <a className="btn btn-primary btn-md" href={`/api/admin/batches/${shown.id}/export`}>
            <IconTable size={17} />
            <span>导出表格</span>
          </a>
        )
      }
    >
      {shown && <Body key={shown.id} batch={shown} onChanged={onChanged} />}
    </Drawer>
  );
}
