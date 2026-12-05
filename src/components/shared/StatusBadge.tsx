export function StatusBadge({ status }: { status: string }) {
  const label = status.replace(/_/g, " ");
  return <span className={`vl-badge vl-badge-${status}`}>{label}</span>;
}
