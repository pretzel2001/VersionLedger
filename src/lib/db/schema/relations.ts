import { relations } from "drizzle-orm/relations";
import { analysisFacts, analysisRuns, analysisSteps } from "./analysis";
import { auditLogs } from "./audit";
import {
  claimEvidence,
  documentationClaims,
  documentationDrafts,
  documentationSnapshots,
} from "./documentation";
import { changeImpacts, evidenceItems, factEvidence } from "./evidence";
import { integrations } from "./integrations";
import { notificationDeliveries, teamsChannelMappings } from "./notifications";
import { repositories, repositoryCommits, repositoryRefs } from "./repositories";
import { users } from "./users";
import { verificationChecks } from "./verification";
import { workspaceMembers, workspaces } from "./workspaces";

export const usersRelations = relations(users, ({ many }) => ({
  ownedWorkspaces: many(workspaces),
  workspaceMemberships: many(workspaceMembers),
  connectedIntegrations: many(integrations),
  analysisRuns: many(analysisRuns),
  publishedSnapshots: many(documentationSnapshots),
  auditLogs: many(auditLogs),
}));

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  owner: one(users, {
    fields: [workspaces.ownerUserId],
    references: [users.id],
  }),
  members: many(workspaceMembers),
  integrations: many(integrations),
  repositories: many(repositories),
  teamsChannelMappings: many(teamsChannelMappings),
  auditLogs: many(auditLogs),
}));

export const workspaceMembersRelations = relations(workspaceMembers, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceMembers.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [workspaceMembers.userId],
    references: [users.id],
  }),
}));

export const integrationsRelations = relations(integrations, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [integrations.workspaceId],
    references: [workspaces.id],
  }),
  connectedByUser: one(users, {
    fields: [integrations.connectedBy],
    references: [users.id],
  }),
  repositories: many(repositories),
  teamsChannelMappings: many(teamsChannelMappings),
}));

export const repositoriesRelations = relations(repositories, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [repositories.workspaceId],
    references: [workspaces.id],
  }),
  integration: one(integrations, {
    fields: [repositories.integrationId],
    references: [integrations.id],
  }),
  commits: many(repositoryCommits),
  refs: many(repositoryRefs),
  analysisRuns: many(analysisRuns),
  snapshots: many(documentationSnapshots),
  teamsChannelMappings: many(teamsChannelMappings),
  notificationDeliveries: many(notificationDeliveries),
}));

export const repositoryCommitsRelations = relations(repositoryCommits, ({ one, many }) => ({
  repository: one(repositories, {
    fields: [repositoryCommits.repositoryId],
    references: [repositories.id],
  }),
  refs: many(repositoryRefs),
  targetAnalysisRuns: many(analysisRuns, {
    relationName: "analysisRuns_targetCommit",
  }),
  baseAnalysisRuns: many(analysisRuns, {
    relationName: "analysisRuns_baseCommit",
  }),
  evidenceItems: many(evidenceItems),
  snapshots: many(documentationSnapshots),
}));

export const repositoryRefsRelations = relations(repositoryRefs, ({ one }) => ({
  repository: one(repositories, {
    fields: [repositoryRefs.repositoryId],
    references: [repositories.id],
  }),
  latestCommit: one(repositoryCommits, {
    fields: [repositoryRefs.latestCommitId],
    references: [repositoryCommits.id],
  }),
}));

export const analysisRunsRelations = relations(analysisRuns, ({ one, many }) => ({
  repository: one(repositories, {
    fields: [analysisRuns.repositoryId],
    references: [repositories.id],
  }),
  createdByUser: one(users, {
    fields: [analysisRuns.createdBy],
    references: [users.id],
  }),
  targetCommit: one(repositoryCommits, {
    fields: [analysisRuns.targetCommitId],
    references: [repositoryCommits.id],
    relationName: "analysisRuns_targetCommit",
  }),
  baseCommit: one(repositoryCommits, {
    fields: [analysisRuns.baseCommitId],
    references: [repositoryCommits.id],
    relationName: "analysisRuns_baseCommit",
  }),
  steps: many(analysisSteps),
  facts: many(analysisFacts),
  evidenceItems: many(evidenceItems),
  changeImpacts: many(changeImpacts),
  drafts: many(documentationDrafts),
  snapshots: many(documentationSnapshots),
  claims: many(documentationClaims),
  verificationChecks: many(verificationChecks),
}));

export const analysisStepsRelations = relations(analysisSteps, ({ one }) => ({
  analysisRun: one(analysisRuns, {
    fields: [analysisSteps.analysisRunId],
    references: [analysisRuns.id],
  }),
}));

export const analysisFactsRelations = relations(analysisFacts, ({ one, many }) => ({
  analysisRun: one(analysisRuns, {
    fields: [analysisFacts.analysisRunId],
    references: [analysisRuns.id],
  }),
  factEvidences: many(factEvidence),
}));

export const evidenceItemsRelations = relations(evidenceItems, ({ one, many }) => ({
  analysisRun: one(analysisRuns, {
    fields: [evidenceItems.analysisRunId],
    references: [analysisRuns.id],
  }),
  commit: one(repositoryCommits, {
    fields: [evidenceItems.commitId],
    references: [repositoryCommits.id],
  }),
  changeImpacts: many(changeImpacts),
  factEvidences: many(factEvidence),
  claimEvidences: many(claimEvidence),
}));

export const factEvidenceRelations = relations(factEvidence, ({ one }) => ({
  fact: one(analysisFacts, {
    fields: [factEvidence.factId],
    references: [analysisFacts.id],
  }),
  evidenceItem: one(evidenceItems, {
    fields: [factEvidence.evidenceId],
    references: [evidenceItems.id],
  }),
}));

export const changeImpactsRelations = relations(changeImpacts, ({ one }) => ({
  analysisRun: one(analysisRuns, {
    fields: [changeImpacts.analysisRunId],
    references: [analysisRuns.id],
  }),
  evidenceItem: one(evidenceItems, {
    fields: [changeImpacts.evidenceId],
    references: [evidenceItems.id],
  }),
}));

export const documentationDraftsRelations = relations(
  documentationDrafts,
  ({ one, many }) => ({
    analysisRun: one(analysisRuns, {
      fields: [documentationDrafts.analysisRunId],
      references: [analysisRuns.id],
    }),
    snapshots: many(documentationSnapshots),
  })
);

export const documentationSnapshotsRelations = relations(
  documentationSnapshots,
  ({ one, many }) => ({
    repository: one(repositories, {
      fields: [documentationSnapshots.repositoryId],
      references: [repositories.id],
    }),
    publishedByUser: one(users, {
      fields: [documentationSnapshots.publishedBy],
      references: [users.id],
    }),
    analysisRun: one(analysisRuns, {
      fields: [documentationSnapshots.analysisRunId],
      references: [analysisRuns.id],
    }),
    draft: one(documentationDrafts, {
      fields: [documentationSnapshots.draftId],
      references: [documentationDrafts.id],
    }),
    commit: one(repositoryCommits, {
      fields: [documentationSnapshots.commitId],
      references: [repositoryCommits.id],
    }),
    previousSnapshot: one(documentationSnapshots, {
      fields: [documentationSnapshots.previousSnapshotId],
      references: [documentationSnapshots.id],
      relationName: "documentationSnapshots_previous",
    }),
    nextSnapshots: many(documentationSnapshots, {
      relationName: "documentationSnapshots_previous",
    }),
    claims: many(documentationClaims),
    verificationChecks: many(verificationChecks),
    notificationDeliveries: many(notificationDeliveries),
  })
);

export const documentationClaimsRelations = relations(
  documentationClaims,
  ({ one, many }) => ({
    analysisRun: one(analysisRuns, {
      fields: [documentationClaims.analysisRunId],
      references: [analysisRuns.id],
    }),
    snapshot: one(documentationSnapshots, {
      fields: [documentationClaims.snapshotId],
      references: [documentationSnapshots.id],
    }),
    verificationChecks: many(verificationChecks),
    claimEvidences: many(claimEvidence),
  })
);

export const claimEvidenceRelations = relations(claimEvidence, ({ one }) => ({
  claim: one(documentationClaims, {
    fields: [claimEvidence.claimId],
    references: [documentationClaims.id],
  }),
  evidenceItem: one(evidenceItems, {
    fields: [claimEvidence.evidenceId],
    references: [evidenceItems.id],
  }),
}));

export const verificationChecksRelations = relations(verificationChecks, ({ one }) => ({
  analysisRun: one(analysisRuns, {
    fields: [verificationChecks.analysisRunId],
    references: [analysisRuns.id],
  }),
  snapshot: one(documentationSnapshots, {
    fields: [verificationChecks.snapshotId],
    references: [documentationSnapshots.id],
  }),
  claim: one(documentationClaims, {
    fields: [verificationChecks.claimId],
    references: [documentationClaims.id],
  }),
}));

export const teamsChannelMappingsRelations = relations(
  teamsChannelMappings,
  ({ one, many }) => ({
    workspace: one(workspaces, {
      fields: [teamsChannelMappings.workspaceId],
      references: [workspaces.id],
    }),
    repository: one(repositories, {
      fields: [teamsChannelMappings.repositoryId],
      references: [repositories.id],
    }),
    integration: one(integrations, {
      fields: [teamsChannelMappings.integrationId],
      references: [integrations.id],
    }),
    notificationDeliveries: many(notificationDeliveries),
  })
);

export const notificationDeliveriesRelations = relations(
  notificationDeliveries,
  ({ one }) => ({
    repository: one(repositories, {
      fields: [notificationDeliveries.repositoryId],
      references: [repositories.id],
    }),
    snapshot: one(documentationSnapshots, {
      fields: [notificationDeliveries.snapshotId],
      references: [documentationSnapshots.id],
    }),
    channelMapping: one(teamsChannelMappings, {
      fields: [notificationDeliveries.channelMappingId],
      references: [teamsChannelMappings.id],
    }),
  })
);

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [auditLogs.workspaceId],
    references: [workspaces.id],
  }),
  actorUser: one(users, {
    fields: [auditLogs.actorUserId],
    references: [users.id],
  }),
}));
