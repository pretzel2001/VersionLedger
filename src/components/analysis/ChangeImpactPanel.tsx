import { StatusBadge } from "../shared/StatusBadge";

export function ChangeImpactPanel({
  impacts,
}: {
  impacts: Array<{
    id: string;
    filePath: string;
    changeType: string;
    impactType: string;
    affectedSection: string | null;
    rationale: string | null;
    confidence: string | null;
  }>;
}) {
  return (
    <div className="vl-card">
      <h2 className="vl-h2">Change Impact ({impacts.length})</h2>
      {impacts.length === 0 ? (
        <p className="vl-muted">
          No base commit diff was run, or no changed files were reported.
        </p>
      ) : (
        <table className="vl-table">
          <thead>
            <tr>
              <th>File</th>
              <th>Change</th>
              <th>Impact</th>
              <th>Section</th>
              <th>Confidence</th>
            </tr>
          </thead>
          <tbody>
            {impacts.map((item) => (
              <tr key={item.id}>
                <td>
                  <code>{item.filePath}</code>
                </td>
                <td>{item.changeType}</td>
                <td>{item.impactType}</td>
                <td>{item.affectedSection ?? "—"}</td>
                <td>
                  <StatusBadge status={item.confidence ?? "medium"} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
