export function StatusBadge({ status }: { status: string }) {
  return <span className={`vl-badge vl-badge-${status}`}>{status}</span>;
}
