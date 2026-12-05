export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return <div className="vl-card vl-muted">{label}</div>;
}
