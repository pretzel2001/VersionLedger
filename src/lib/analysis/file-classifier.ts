export type SupportedFileKind =
  | "package_json"
  | "typescript_route"
  | "openapi"
  | "sql_schema"
  | "markdown"
  | "unsupported";

export function classifyRepositoryFile(path: string): SupportedFileKind {
  const lower = path.toLowerCase().replace(/\\/g, "/");
  if (lower === "package.json" || lower.endsWith("/package.json")) {
    return "package_json";
  }
  if (lower.endsWith("/route.ts") || lower.endsWith("/route.tsx")) {
    return "typescript_route";
  }
  if (
    lower.endsWith("openapi.json") ||
    lower.endsWith("openapi.yaml") ||
    lower.endsWith("openapi.yml") ||
    lower.endsWith("swagger.json")
  ) {
    return "openapi";
  }
  if (lower.endsWith(".sql")) {
    return "sql_schema";
  }
  if (lower.endsWith(".md")) {
    return "markdown";
  }
  return "unsupported";
}
