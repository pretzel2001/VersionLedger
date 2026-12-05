export function EvidencePanel({
  evidence,
}: {
  evidence: Array<{
    id: string;
    evidenceType: string;
    repositoryPath: string | null;
    lineStart: number | null;
    lineEnd: number | null;
    description: string | null;
  }>;
}) {
  return (
    <div className="vl-card">
      <h2 className="vl-h2">Evidence Inventory ({evidence.length})</h2>
      {evidence.length === 0 ? (
        <p className="vl-muted">No evidence items extracted.</p>
      ) : (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Source</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {evidence.map((e) => {
              const range =
                e.lineStart != null
                  ? e.lineEnd != null && e.lineEnd !== e.lineStart
                    ? `:${e.lineStart}-${e.lineEnd}`
                    : `:${e.lineStart}`
                  : "";
              return (
                <tr key={e.id}>
                  <td>
                    <code>{e.evidenceType}</code>
                  </td>
                  <td>
                    <code>
                      {e.repositoryPath ?? "unknown"}
                      {range}
                    </code>
                  </td>
                  <td className="vl-muted">{e.description ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
