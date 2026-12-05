export function StatsCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="vl-card">
      <div className="vl-muted">{label}</div>
      <div style={{ fontSize: "1.75rem", fontWeight: 700, marginTop: "4px" }}>
        {value}
      </div>
      {hint && (
        <div className="vl-muted" style={{ marginTop: "4px", fontSize: "0.78rem" }}>
          {hint}
        </div>
      )}
    </div>
  );
}
