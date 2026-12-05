import { StatusBadge } from "../shared/StatusBadge";

export function AnalysisTimeline({
  steps,
}: {
  steps: Array<{
    id: string;
    stepKey: string;
    status: string;
    errorMessage: string | null;
  }>;
}) {
  return (
    <div className="vl-card">
      <h2 className="vl-h2">Workflow Steps</h2>
      {steps.length === 0 ? (
        <p className="vl-muted">No workflow steps recorded.</p>
      ) : (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Step</th>
              <th>Status</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((step) => (
              <tr key={step.id}>
                <td>
                  <code>{step.stepKey}</code>
                </td>
                <td>
                  <StatusBadge status={step.status} />
                </td>
                <td className="vl-muted">{step.errorMessage ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
