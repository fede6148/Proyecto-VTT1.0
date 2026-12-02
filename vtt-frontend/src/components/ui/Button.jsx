import clsx from 'clsx';

const variants = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};

const sizes = {
  sm: 'btn-sm',
  md: 'btn-md',
  lg: 'btn-lg',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading,
  fullWidth,
  className,
  ...props
}) {
  return (
    <button
      className={clsx(
        'btn',
        variants[variant],
        sizes[size],
        fullWidth && 'btn-full',
        className
      )}
      disabled={isLoading || props.disabled}
      {...props}
    >
      {isLoading ? (
        <span className="btn-spinner" aria-label="Cargando..." />
      ) : (
        children
      )}
    </button>
  );
}