import type { ReactNode } from "react";

// Section title for a route. The app's single <h1> is the "Duhem"
// wordmark; page titles are <h2> beneath it.
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 space-y-1 break-words">
        <h2 className="text-(length:--onsager-font-size-page-title) font-semibold tracking-tight">{title}</h2>
        {description && (
          <p className="text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
