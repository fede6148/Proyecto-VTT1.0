
// ── src/components/ui/Input.jsx ───────────────────────────────
import clsx from 'clsx';

export function Input({
  label, error, hint, id, className, ...props
}) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="input-group">
      {label && (
        <label htmlFor={inputId} className="input-label">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={clsx('input-field', error && 'input-error', className)}
        {...props}
      />
      {error && <span className="input-msg input-msg--error">{error}</span>}
      {hint && !error && <span className="input-msg">{hint}</span>}
    </div>
  );
}
