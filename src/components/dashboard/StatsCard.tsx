import Link from "next/link";

export function StatsCard({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
}) {
  const content = (
    <>
      <div className="vl-muted">{label}</div>
      <div style={{ fontSize: "1.75rem", fontWeight: 700, marginTop: "4px" }}>
        {value}
      </div>
      {hint && (
        <div className="vl-muted" style={{ marginTop: "4px", fontSize: "0.78rem" }}>
          {hint}
        </div>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className="vl-card vl-card-link">
        {content}
      </Link>
    );
  }

  return <div className="vl-card">{content}</div>;
}
