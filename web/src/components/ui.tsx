import { useEffect, useId, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type HTMLMotionProps } from 'motion/react';
import { cls } from '../lib/format';
import { Spinner } from './Icons';

/* ---------- 品牌 ---------- */

export function Brand({ name = '阅签', sub }: { name?: string; sub?: string }) {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5.5 12.5l4.5 4.5 8.5-10" />
        </svg>
      </span>
      <span className="brand-name">{name}</span>
      {sub && <span className="brand-sub">{sub}</span>}
    </span>
  );
}

/* ---------- 按钮 ---------- */

type ButtonProps = HTMLMotionProps<'button'> & {
  variant?: 'primary' | 'ghost' | 'danger' | 'soft';
  size?: 'md' | 'lg' | 'sm';
  loading?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
};

export function Button({ variant = 'ghost', size = 'md', loading, icon, children, className, disabled, ...rest }: ButtonProps) {
  return (
    <motion.button
      type="button"
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      className={cls('btn', `btn-${variant}`, `btn-${size}`, className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Spinner size={16} /> : icon}
      {children && <span>{children}</span>}
    </motion.button>
  );
}

/** 磁吸按钮：光标靠近时按钮被吸过去，文字的位移略大于按钮本体 */
export function MagneticButton({ children, className, disabled, loading, icon, ...rest }: Omit<ButtonProps, 'variant' | 'size'>) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const spring = { stiffness: 220, damping: 14, mass: 0.4 };
  const sx = useSpring(x, spring);
  const sy = useSpring(y, spring);
  const lx = useTransform(sx, (v) => v * 0.45);
  const ly = useTransform(sy, (v) => v * 0.45);
  const inactive = disabled || loading;

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || inactive || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((event.clientX - (rect.left + rect.width / 2)) * 0.28);
    y.set((event.clientY - (rect.top + rect.height / 2)) * 0.36);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <span className="magnet" onPointerMove={onMove} onPointerLeave={reset}>
      <motion.button
        ref={ref}
        type="button"
        style={{ x: sx, y: sy }}
        whileTap={inactive ? undefined : { scale: 0.96 }}
        className={cls('btn btn-primary btn-lg btn-magnetic', className)}
        disabled={inactive}
        {...rest}
      >
        <motion.span className="btn-inner" style={{ x: lx, y: ly }}>
          {loading ? <Spinner size={17} /> : icon}
          <span>{children}</span>
        </motion.span>
      </motion.button>
    </span>
  );
}

export function IconButton({
  tip,
  tipSide,
  className,
  children,
  ...rest
}: HTMLMotionProps<'button'> & { tip?: string; tipSide?: 'left' | 'bottom'; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      className={cls('icon-btn', className)}
      data-tip={tip}
      data-tip-side={tipSide}
      aria-label={tip}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

/* ---------- 数字滚动 ---------- */

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function RollDigit({ digit }: { digit: number }) {
  return (
    <span className="roll-digit">
      <motion.span
        className="roll-col"
        initial={{ y: '0%' }}
        animate={{ y: `${-digit * 10}%` }}
        transition={{ type: 'spring', stiffness: 110, damping: 19 }}
      >
        {DIGITS.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </motion.span>
    </span>
  );
}

export function NumberRoll({ value, className }: { value: number; className?: string }) {
  const chars = String(Math.max(0, Math.round(value))).split('');
  return (
    <span className={cls('roll', className)} role="text" aria-label={String(value)}>
      {chars.map((char, index) => (
        <RollDigit key={chars.length - index} digit={Number(char)} />
      ))}
    </span>
  );
}

/* ---------- 骨架屏 ---------- */

export function Skeleton({ width, height = 16, radius, style }: { width?: number | string; height?: number | string; radius?: number; style?: CSSProperties }) {
  return <span className="sk" style={{ width, height, borderRadius: radius, ...style }} />;
}

/* ---------- 折叠展开 ---------- */

export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className="collapse"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 32 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- 分段选择 ---------- */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: Array<{ value: T; label: ReactNode; tone?: string }>;
  onChange: (value: T) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cls('seg', className)} role="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={cls('seg-item', active && 'is-active')}
            data-tone={option.tone}
            onClick={() => onChange(option.value)}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="seg-label">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- 表单字段与错误反馈 ---------- */

/** shake 每变化一次，字段左右晃动一次 */
export function Field({ label, error, shake = 0, children, className }: { label?: string; error?: string; shake?: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!shake || !ref.current?.animate) return;
    ref.current.animate(
      [0, -7, 6, -4, 3, 0].map((px) => ({ transform: `translateX(${px}px)` })),
      { duration: 380, easing: 'ease-out' },
    );
  }, [shake]);
  return (
    <div ref={ref} className={cls('field', error && 'has-error', className)}>
      {label && <label className="field-label">{label}</label>}
      {children}
      <AnimatePresence initial={false}>
        {error && (
          <motion.div
            className="field-error"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TypeChip({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className="chip" data-tone={tone}>
      {children}
    </span>
  );
}
