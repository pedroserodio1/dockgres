type EmptyStateProps = {
  title: string;
  description: string;
};

export function EmptyState(props: EmptyStateProps) {
  return (
    <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-4 text-sm">
      <p className="font-medium text-[var(--color-fg)]">{props.title}</p>
      <p className="mt-1 text-[var(--color-muted-fg)]">{props.description}</p>
    </div>
  );
}
