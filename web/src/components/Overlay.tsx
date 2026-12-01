import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { cls } from '../lib/format';
import { IconClose } from './Icons';
import { Button, IconButton } from './ui';

let lockCount = 0;

/** 浮层打开期间锁定页面滚动，并响应 Esc 关闭 */
function useOverlay(open: boolean, onClose: () => void, dismissable: boolean) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    lockCount++;
    document.documentElement.classList.add('is-locked');
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissable) closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      lockCount--;
      if (lockCount === 0) document.documentElement.classList.remove('is-locked');
    };
  }, [open, dismissable]);
}

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  dismissable?: boolean;
  className?: string;
}

export function Modal({ open, onClose, title, children, footer, dismissable = true, className, width = 520 }: OverlayProps & { width?: number }) {
  useOverlay(open, onClose, dismissable);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="overlay overlay-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && dismissable) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal
            className={cls('modal', className)}
            style={{ maxWidth: width }}
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98, transition: { duration: 0.16 } }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          >
            {(title || dismissable) && (
              <header className="modal-head">
                <h2>{title}</h2>
                {dismissable && (
                  <IconButton className="modal-close" onClick={onClose} aria-label="关闭">
                    <IconClose size={18} />
                  </IconButton>
                )}
              </header>
            )}
            <div className="modal-body">{children}</div>
            {footer && <footer className="modal-foot">{footer}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, children, footer, className }: OverlayProps) {
  useOverlay(open, onClose, true);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="overlay overlay-drawer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.22 } }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.aside
            role="dialog"
            aria-modal
            className={cls('drawer', className)}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%', transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <header className="drawer-head">
              <h2>{title}</h2>
              <IconButton onClick={onClose} aria-label="关闭">
                <IconClose size={18} />
              </IconButton>
            </header>
            <div className="drawer-body">{children}</div>
            {footer && <footer className="drawer-foot">{footer}</footer>}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmText = '确定',
  danger,
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmText?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width={420}
      className="modal-confirm"
      footer={
        <>
          <Button onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmText}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
