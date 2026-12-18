import type { DashboardSummaryCard } from '@/modules/dashboard/service';

export function DashboardSummaryGrid({
  cards,
}: {
  cards: DashboardSummaryCard[];
}) {
  const colClass =
    cards.length === 3 ? 'col-6 col-lg-4' : 'col-6 col-xl-3';

  return (
    <div className="row g-2 g-md-3 mb-4">
      {cards.map((card) => (
        <div key={card.label} className={colClass}>
          <div className="app-card p-3 h-100 d-flex flex-column justify-content-between">
            <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
              <div className="small text-secondary fw-medium">{card.label}</div>
              {card.icon ? (
                <span className="app-metric-icon" aria-hidden="true">
                  <i className={`bi ${card.icon}`} />
                </span>
              ) : null}
            </div>
            <div className="fs-2 fw-bold lh-sm my-1">{card.value}</div>
            <div className="small text-secondary">{card.hint}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
