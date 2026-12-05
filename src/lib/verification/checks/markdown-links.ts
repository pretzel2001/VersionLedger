import type { VerificationCheckInput } from "../../shared/types";

export function checkMarkdownLinks(markdown: string): VerificationCheckInput {
  const links = Array.from(markdown.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)).map(
    (m) => m[1].trim()
  );

  if (links.length === 0) {
    return {
      checkType: "markdown_links",
      status: "passed",
      message: "Draft contains no external/relative Markdown links to validate.",
    };
  }

  const unsafe = links.filter(
    (href) =>
      href.toLowerCase().startsWith("javascript:") ||
      href.toLowerCase().startsWith("data:")
  );

  if (unsafe.length > 0) {
    return {
      checkType: "markdown_links",
      status: "failed",
      message: `Detected ${unsafe.length} unsafe link scheme(s) in generated Markdown.`,
      details: { unsafe },
    };
  }

  return {
    checkType: "markdown_links",
    status: "passed",
    message: `Validated ${links.length} Markdown link(s) for safe schemes.`,
  };
}
