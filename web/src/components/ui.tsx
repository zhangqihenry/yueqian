import { useEffect, useId, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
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

/** 填色的时长，和样式里 .btn-fill::before 的过渡时长一致 */
const FILL_MS = 500;

/** 把填色圆的圆心放到光标所在的位置，直径取到刚好能盖住整个按钮 */
function anchorFill(event: PointerEvent<HTMLButtonElement>) {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width);
  const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height);
  const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y)) + 2;
  el.style.setProperty('--fill-x', `${x}px`);
  el.style.setProperty('--fill-y', `${y}px`);
  el.style.setProperty('--fill-d', `${radius * 2}px`);
}

/** 主操作按钮：悬停时印泥红从光标进入的位置漫开，离开时朝光标离开的位置收回 */
export function FillButton({
  children,
  className,
  disabled,
  loading,
  icon,
  onPointerEnter,
  onPointerLeave,
  ...rest
}: Omit<ButtonProps, 'variant' | 'size'>) {
  const enteredAt = useRef(0);
  const inactive = disabled || loading;

  return (
    <motion.button
      type="button"
      whileTap={inactive ? undefined : { scale: 0.96 }}
      className={cls('btn btn-primary btn-lg btn-fill', className)}
      disabled={inactive}
      onPointerEnter={(event) => {
        anchorFill(event);
        enteredAt.current = performance.now();
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        // 填色还没铺满就离开时，圆心留在原处收回，中途换圆心会跳一下
        if (performance.now() - enteredAt.current >= FILL_MS) anchorFill(event);
        onPointerLeave?.(event);
      }}
      {...rest}
    >
      <span className="btn-inner">
        {loading ? <Spinner size={17} /> : icon}
        <span>{children}</span>
      </span>
    </motion.button>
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
