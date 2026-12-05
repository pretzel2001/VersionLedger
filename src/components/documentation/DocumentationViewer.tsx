export function DocumentationViewer({
  renderedHtml,
}: {
  renderedHtml: string;
}) {
  return (
    <article
      className="vl-card vl-markdown"
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}
