import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { IconCheckDraw, IconClose } from './Icons';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  action?: { label: string; onClick: () => void };
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function dismiss(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}

function push(kind: ToastKind, message: string, options: { action?: ToastItem['action']; duration?: number } = {}) {
  const id = nextId++;
  items = [...items.slice(-3), { id, kind, message, action: options.action }];
  emit();
  window.setTimeout(() => dismiss(id), options.duration ?? (kind === 'error' ? 4500 : 3000));
}

export const toast = {
  success: (message: string) => push('success', message),
  error: (message: string) => push('error', message),
  info: (message: string, options?: { action?: ToastItem['action']; duration?: number }) => push('info', message, options),
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items);
  return createPortal(
    <div className="toasts" aria-live="polite">
      <AnimatePresence initial={false}>
        {list.map((item) => (
          <motion.div
            key={item.id}
            layout
            className="toast"
            data-kind={item.kind}
            initial={{ opacity: 0, y: -18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96, transition: { duration: 0.16 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          >
            <span className="toast-icon">
              {item.kind === 'success' ? <IconCheckDraw size={15} delay={0.1} /> : item.kind === 'error' ? <IconClose size={14} strokeWidth={2.4} /> : <i />}
            </span>
            <span className="toast-text">{item.message}</span>
            {item.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  item.action!.onClick();
                  dismiss(item.id);
                }}
              >
                {item.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
