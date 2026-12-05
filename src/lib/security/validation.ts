import { z } from "zod";
import { SECRET_PATH_PATTERNS } from "../shared/constants";

export const uuidSchema = z.string().uuid("Must be a valid UUID");

export const loginSchema = z.object({
  email: z.string().email().max(255),
  displayName: z.string().trim().min(1).max(150).optional(),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(150),
});

export const connectGithubPatSchema = z.object({
  accountLabel: z.string().trim().min(1).max(255).optional(),
  token: z.string().trim().min(10).max(500).optional(),
});

export const connectGitlabPatSchema = z.object({
  baseUrl: z
    .string()
    .trim()
    .url()
    .max(500)
    .optional(),
  accountLabel: z.string().trim().min(1).max(255).optional(),
  token: z.string().trim().min(10).max(500).optional(),
});

export const createRepositorySchema = z.object({
  provider: z.enum(["github", "gitlab", "bitbucket"]).optional(),
  integrationId: uuidSchema.optional(),
  ownerName: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9_./-]+$/, "Invalid owner or namespace"),
  repositoryName: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9_.-]+$/, "Invalid repository name"),
  fullPath: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .regex(/^[A-Za-z0-9_./-]+$/, "Invalid repository path")
    .optional(),
  externalRepositoryId: z.string().trim().min(1).max(255).optional(),
  webUrl: z.string().trim().url().max(1000).optional(),
  defaultBranch: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().max(2000).optional(),
  isPrivate: z.boolean().optional(),
  initialSha: z
    .string()
    .trim()
    .regex(/^[0-9a-f]{40}([0-9a-f]{24})?$/i, "Commit SHA must be 40 or 64 hex chars")
    .optional(),
  initialCommitMessage: z.string().trim().max(2000).optional(),
});

export const createAnalysisRunSchema = z.object({
  repositoryId: uuidSchema,
  refName: z.string().trim().min(1).max(255).optional(),
  refType: z.enum(["branch", "tag", "commit"]).optional(),
  targetSha: z
    .string()
    .trim()
    .regex(/^[0-9a-f]{40}([0-9a-f]{24})?$/i, "Commit SHA must be 40 or 64 hex chars")
    .optional(),
  baseSha: z
    .string()
    .trim()
    .regex(/^[0-9a-f]{40}([0-9a-f]{24})?$/i)
    .optional(),
  generationMode: z.enum(["deterministic", "ai"]).optional(),
  idempotencyKey: z.string().trim().min(1).max(255).optional(),
  localFiles: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(500),
        content: z.string().max(128 * 1024),
      })
    )
    .max(60)
    .optional(),
});

export const verifyDraftBodySchema = z
  .object({
    draftId: uuidSchema.optional(),
  })
  .optional();

export const publishSnapshotSchema = z.object({
  analysisRunId: uuidSchema,
  draftId: uuidSchema,
  versionLabel: z.string().trim().min(1).max(100).optional(),
  refName: z.string().trim().min(1).max(255).optional(),
  allowFailedChecks: z.boolean().optional(),
});

export const connectTeamsSchema = z.object({
  accountLabel: z.string().trim().min(1).max(255).optional(),
  accessToken: z.string().trim().min(10).max(4000),
  providerAccountId: z.string().trim().min(1).max(255).optional(),
});

export const createTeamsMappingSchema = z.object({
  repositoryId: uuidSchema,
  integrationId: uuidSchema.optional(),
  teamId: z.string().trim().min(1).max(255),
  teamName: z.string().trim().max(255).optional(),
  channelId: z.string().trim().min(1).max(255),
  channelName: z.string().trim().max(255).optional(),
  isEnabled: z.boolean().optional(),
});

export const sendTeamsNotificationSchema = z.object({
  snapshotId: uuidSchema,
  channelMappingId: uuidSchema,
  idempotencyKey: z.string().trim().min(4).max(255).optional(),
  approved: z.literal(true, {
    errorMap: () => ({ message: "Explicit human approval is required before sending" }),
  }),
});

export function isSafeRepositoryPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  if (normalized.startsWith("/") || normalized.includes("..")) {
    return false;
  }
  return !SECRET_PATH_PATTERNS.some((pattern) => pattern.test(normalized));
}
