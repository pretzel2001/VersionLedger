export function DocumentationDownload({ snapshotId }: { snapshotId: string }) {
  return (
    <div className="vl-row" style={{ gap: "8px" }}>
      <a
        href={`/api/documentation/${snapshotId}/download`}
        className="vl-btn"
      >
        Download Markdown (.md)
      </a>
      <a
        href={`/api/documentation/${snapshotId}/download?format=pdf`}
        className="vl-btn vl-btn-primary"
      >
        Download PDF (.pdf)
      </a>
    </div>
  );
}
