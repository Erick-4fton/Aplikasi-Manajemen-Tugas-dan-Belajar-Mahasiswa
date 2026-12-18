export type StatusVariant =
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'secondary';

export interface StatusBadgeProps {
  label: string;
  variant?: StatusVariant;
  icon?: string;
}

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  primary: 'text-bg-primary',
  success: 'text-bg-success',
  warning: 'text-bg-warning',
  danger: 'text-bg-danger',
  info: 'text-bg-info',
  secondary: 'text-bg-secondary',
};

export function StatusBadge({
  label,
  variant = 'secondary',
  icon,
}: StatusBadgeProps) {
  return (
    <span className={`badge rounded-pill ${VARIANT_CLASSES[variant]} d-inline-flex align-items-center gap-1`}>
      {icon ? <i className={`bi ${icon}`} aria-hidden="true" /> : null}
      <span>{label}</span>
    </span>
  );
}

