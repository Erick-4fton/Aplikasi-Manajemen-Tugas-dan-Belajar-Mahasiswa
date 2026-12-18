import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: string;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  icon = 'bi-inbox',
  action,
}: EmptyStateProps) {
  return (
    <section className="app-card p-4 text-center">
      <div className="fs-2 text-secondary mb-2">
        <i className={`bi ${icon}`} aria-hidden="true" />
      </div>
      <h2 className="h5 mb-1">{title}</h2>
      <p className="text-secondary small mb-3">{description}</p>
      {action ? <div>{action}</div> : null}
    </section>
  );
}

