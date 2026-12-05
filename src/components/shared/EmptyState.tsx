export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="vl-card">
      <h3 className="vl-h2">{title}</h3>
      <p className="vl-muted">{description}</p>
    </div>
  );
}
