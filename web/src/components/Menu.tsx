import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cls } from '../lib/format';
import { IconCheck, IconChevron, IconSearch } from './Icons';

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, close]);
  return ref;
}

const popover = {
  initial: { opacity: 0, scale: 0.94, y: -6 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } },
  transition: { type: 'spring', stiffness: 520, damping: 34 },
} as const;

/* ---------- 下拉菜单 ---------- */

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onSelect: () => void;
}

export function Menu({ trigger, items, align = 'right' }: { trigger: (open: boolean) => ReactNode; items: MenuItem[]; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div className="menu" ref={ref}>
      <div onClick={() => setOpen((value) => !value)}>{trigger(open)}</div>
      <AnimatePresence>
        {open && (
          <motion.div className={cls('menu-pop', `is-${align}`)} role="menu" {...popover}>
            {items.map((item, index) => (
              <motion.button
                key={item.label}
                type="button"
                role="menuitem"
                className={cls('menu-item', item.danger && 'is-danger')}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.03 * index + 0.04 }}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- 下拉选择 ---------- */

export function Select({
  value,
  options,
  placeholder,
  onChange,
  invalid,
}: {
  value: string;
  options: string[];
  placeholder?: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [cursor, setCursor] = useState(0);
  const ref = useDismiss(open, () => setOpen(false));
  const searchable = options.length > 8;
  const filtered = useMemo(() => {
    const word = keyword.trim().toLowerCase();
    return word ? options.filter((option) => option.toLowerCase().includes(word)) : options;
  }, [options, keyword]);

  useEffect(() => {
    if (open) {
      setKeyword('');
      setCursor(Math.max(0, options.indexOf(value)));
    }
  }, [open, options, value]);

  const pick = (option: string) => {
    onChange(option);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setCursor((index) => Math.min(filtered.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setCursor((index) => Math.max(0, index - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (filtered[cursor]) pick(filtered[cursor]);
    }
  };

  return (
    <div className="select" ref={ref} onKeyDown={onKeyDown}>
      <button
        type="button"
        className={cls('input select-trigger', open && 'is-open', invalid && 'is-invalid', !value && 'is-empty')}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{value || placeholder}</span>
        <motion.span className="select-arrow" animate={{ rotate: open ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }}>
          <IconChevron size={18} />
        </motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="select-pop" {...popover}>
            {searchable && (
              <div className="select-search">
                <IconSearch size={16} />
                <input
                  autoFocus
                  value={keyword}
                  placeholder="搜索"
                  onChange={(event) => {
                    setKeyword(event.target.value);
                    setCursor(0);
                  }}
                />
              </div>
            )}
            <ul className="select-list" role="listbox">
              {filtered.map((option, index) => (
                <li
                  key={option}
                  role="option"
                  aria-selected={option === value}
                  className={cls('select-option', index === cursor && 'is-cursor', option === value && 'is-selected')}
                  onMouseEnter={() => setCursor(index)}
                  onClick={() => pick(option)}
                >
                  <span>{option}</span>
                  {option === value && <IconCheck size={16} />}
                </li>
              ))}
              {filtered.length === 0 && <li className="select-empty">没有匹配的部门</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
