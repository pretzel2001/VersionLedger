export function DocumentationDownload({ snapshotId }: { snapshotId: string }) {
  return (
    <a
      href={`/api/documentation/${snapshotId}/download`}
      className="vl-btn"
    >
      Download Markdown (.md)
    </a>
  );
}
