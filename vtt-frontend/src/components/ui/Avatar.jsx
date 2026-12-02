
// ── src/components/ui/Avatar.jsx ──────────────────────────────
import clsx from 'clsx';

export function Avatar({ src, name, size = 'md', className }) {
  const initials = name
    ?.split(' ')
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase() ?? '?';

  return (
    <div className={clsx('avatar', `avatar--${size}`, className)}>
      {src
        ? <img src={src} alt={name} className="avatar-img" />
        : <span className="avatar-initials">{initials}</span>}
    </div>
  );
}
