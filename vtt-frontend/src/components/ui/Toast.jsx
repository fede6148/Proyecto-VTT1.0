
// ── src/components/ui/Toast.jsx ───────────────────────────────
import { useUiStore } from '@/store/ui.store';
import clsx           from 'clsx';
import { createPortal } from 'react-dom';

const icons = { info: 'ℹ', success: '✓', warning: '⚠', error: '✕' };

export function ToastContainer() {
  const { toasts, removeToast } = useUiStore();

  return createPortal(
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={clsx('toast', `toast--${t.type}`, 'fade-in-up')}>
          <span className="toast-icon">{icons[t.type]}</span>
          <span className="toast-msg">{t.message}</span>
          <button className="toast-close" onClick={() => removeToast(t.id)}>✕</button>
        </div>
      ))}
    </div>,
    document.body
  );
}

