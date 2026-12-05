import { StatusBadge } from "../shared/StatusBadge";

export function VerificationResultsList({
  checks,
}: {
  checks: Array<{
    id: string;
    checkType: string;
    status: string;
    message: string | null;
  }>;
}) {
  return (
    <div className="vl-card">
      <h2 className="vl-h2">Verification Checks ({checks.length})</h2>
      {checks.length === 0 ? (
        <p className="vl-muted">No verification checks recorded.</p>
      ) : (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Check</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {checks.map((c) => (
              <tr key={c.id}>
                <td>
                  <code>{c.checkType}</code>
                </td>
                <td>
                  <StatusBadge status={c.status} />
                </td>
                <td className="vl-muted">{c.message ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
