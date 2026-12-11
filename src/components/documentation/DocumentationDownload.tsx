import { DownloadIcon } from "../shared/Icons";

export function DocumentationDownload({ snapshotId }: { snapshotId: string }) {
  return (
    <div className="vl-row" style={{ gap: "8px" }}>
      <a
        href={`/api/documentation/${snapshotId}/download`}
        className="vl-btn"
      >
        <DownloadIcon size={15} />
        <span>Download Markdown (.md)</span>
      </a>
      <a
        href={`/api/documentation/${snapshotId}/download?format=pdf`}
        className="vl-btn vl-btn-primary"
      >
        <DownloadIcon size={15} />
        <span>Download PDF (.pdf)</span>
      </a>
    </div>
  );
}
