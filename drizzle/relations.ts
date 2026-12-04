import { relations } from "drizzle-orm/relations";
import { users, workspaces, integrations, repositories, repositoryCommits, repositoryRefs, analysisRuns, analysisSteps, analysisFacts, evidenceItems, changeImpacts, documentationDrafts, documentationSnapshots, documentationClaims, verificationChecks, teamsChannelMappings, notificationDeliveries, auditLogs, factEvidence, claimEvidence, workspaceMembers } from "./schema";

export const workspacesRelations = relations(workspaces, ({one, many}) => ({
	user: one(users, {
		fields: [workspaces.ownerUserId],
		references: [users.id]
	}),
	integrations: many(integrations),
	repositories: many(repositories),
	auditLogs: many(auditLogs),
	workspaceMembers: many(workspaceMembers),
}));

export const usersRelations = relations(users, ({many}) => ({
	workspaces: many(workspaces),
	integrations: many(integrations),
	analysisRuns: many(analysisRuns),
	documentationSnapshots: many(documentationSnapshots),
	auditLogs: many(auditLogs),
	workspaceMembers: many(workspaceMembers),
}));

export const integrationsRelations = relations(integrations, ({one, many}) => ({
	workspace: one(workspaces, {
		fields: [integrations.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [integrations.connectedBy],
		references: [users.id]
	}),
	repositories: many(repositories),
	teamsChannelMappings: many(teamsChannelMappings),
}));

export const repositoriesRelations = relations(repositories, ({one, many}) => ({
	workspace: one(workspaces, {
		fields: [repositories.workspaceId],
		references: [workspaces.id]
	}),
	integration: one(integrations, {
		fields: [repositories.workspaceId],
		references: [integrations.id]
	}),
	repositoryCommits: many(repositoryCommits),
	repositoryRefs: many(repositoryRefs),
	analysisRuns: many(analysisRuns),
	teamsChannelMappings: many(teamsChannelMappings),
}));

export const repositoryCommitsRelations = relations(repositoryCommits, ({one, many}) => ({
	repository: one(repositories, {
		fields: [repositoryCommits.repositoryId],
		references: [repositories.id]
	}),
	repositoryRefs: many(repositoryRefs),
	analysisRuns_repositoryId: many(analysisRuns, {
		relationName: "analysisRuns_repositoryId_repositoryCommits_id"
	}),
	analysisRuns_repositoryId: many(analysisRuns, {
		relationName: "analysisRuns_repositoryId_repositoryCommits_id"
	}),
	evidenceItems: many(evidenceItems),
	documentationSnapshots: many(documentationSnapshots),
}));

export const repositoryRefsRelations = relations(repositoryRefs, ({one}) => ({
	repository: one(repositories, {
		fields: [repositoryRefs.repositoryId],
		references: [repositories.id]
	}),
	repositoryCommit: one(repositoryCommits, {
		fields: [repositoryRefs.repositoryId],
		references: [repositoryCommits.id]
	}),
}));

export const analysisRunsRelations = relations(analysisRuns, ({one, many}) => ({
	repository: one(repositories, {
		fields: [analysisRuns.repositoryId],
		references: [repositories.id]
	}),
	user: one(users, {
		fields: [analysisRuns.createdBy],
		references: [users.id]
	}),
	repositoryCommit_repositoryId: one(repositoryCommits, {
		fields: [analysisRuns.repositoryId],
		references: [repositoryCommits.id],
		relationName: "analysisRuns_repositoryId_repositoryCommits_id"
	}),
	repositoryCommit_repositoryId: one(repositoryCommits, {
		fields: [analysisRuns.repositoryId],
		references: [repositoryCommits.id],
		relationName: "analysisRuns_repositoryId_repositoryCommits_id"
	}),
	analysisSteps: many(analysisSteps),
	analysisFacts: many(analysisFacts),
	evidenceItems: many(evidenceItems),
	changeImpacts: many(changeImpacts),
	documentationDrafts: many(documentationDrafts),
	documentationSnapshots: many(documentationSnapshots),
}));

export const analysisStepsRelations = relations(analysisSteps, ({one}) => ({
	analysisRun: one(analysisRuns, {
		fields: [analysisSteps.analysisRunId],
		references: [analysisRuns.id]
	}),
}));

export const analysisFactsRelations = relations(analysisFacts, ({one, many}) => ({
	analysisRun: one(analysisRuns, {
		fields: [analysisFacts.analysisRunId],
		references: [analysisRuns.id]
	}),
	factEvidences: many(factEvidence),
}));

export const evidenceItemsRelations = relations(evidenceItems, ({one, many}) => ({
	analysisRun: one(analysisRuns, {
		fields: [evidenceItems.analysisRunId],
		references: [analysisRuns.id]
	}),
	repositoryCommit: one(repositoryCommits, {
		fields: [evidenceItems.repositoryId],
		references: [repositoryCommits.id]
	}),
	changeImpacts: many(changeImpacts),
	factEvidences: many(factEvidence),
	claimEvidences: many(claimEvidence),
}));

export const changeImpactsRelations = relations(changeImpacts, ({one}) => ({
	analysisRun: one(analysisRuns, {
		fields: [changeImpacts.analysisRunId],
		references: [analysisRuns.id]
	}),
	evidenceItem: one(evidenceItems, {
		fields: [changeImpacts.analysisRunId],
		references: [evidenceItems.id]
	}),
}));

export const documentationDraftsRelations = relations(documentationDrafts, ({one, many}) => ({
	analysisRun: one(analysisRuns, {
		fields: [documentationDrafts.analysisRunId],
		references: [analysisRuns.id]
	}),
	documentationSnapshots: many(documentationSnapshots),
}));

export const documentationSnapshotsRelations = relations(documentationSnapshots, ({one, many}) => ({
	user: one(users, {
		fields: [documentationSnapshots.publishedBy],
		references: [users.id]
	}),
	analysisRun: one(analysisRuns, {
		fields: [documentationSnapshots.repositoryId],
		references: [analysisRuns.id]
	}),
	documentationDraft: one(documentationDrafts, {
		fields: [documentationSnapshots.analysisRunId],
		references: [documentationDrafts.id]
	}),
	repositoryCommit: one(repositoryCommits, {
		fields: [documentationSnapshots.repositoryId],
		references: [repositoryCommits.id]
	}),
	documentationSnapshot: one(documentationSnapshots, {
		fields: [documentationSnapshots.repositoryId],
		references: [documentationSnapshots.id],
		relationName: "documentationSnapshots_repositoryId_documentationSnapshots_id"
	}),
	documentationSnapshots: many(documentationSnapshots, {
		relationName: "documentationSnapshots_repositoryId_documentationSnapshots_id"
	}),
	documentationClaims: many(documentationClaims),
	verificationChecks: many(verificationChecks),
	notificationDeliveries: many(notificationDeliveries),
}));

export const documentationClaimsRelations = relations(documentationClaims, ({one, many}) => ({
	documentationSnapshot: one(documentationSnapshots, {
		fields: [documentationClaims.analysisRunId],
		references: [documentationSnapshots.id]
	}),
	verificationChecks: many(verificationChecks),
	claimEvidences: many(claimEvidence),
}));

export const verificationChecksRelations = relations(verificationChecks, ({one}) => ({
	documentationSnapshot: one(documentationSnapshots, {
		fields: [verificationChecks.analysisRunId],
		references: [documentationSnapshots.id]
	}),
	documentationClaim: one(documentationClaims, {
		fields: [verificationChecks.analysisRunId],
		references: [documentationClaims.id]
	}),
}));

export const teamsChannelMappingsRelations = relations(teamsChannelMappings, ({one, many}) => ({
	repository: one(repositories, {
		fields: [teamsChannelMappings.workspaceId],
		references: [repositories.id]
	}),
	integration: one(integrations, {
		fields: [teamsChannelMappings.workspaceId],
		references: [integrations.id]
	}),
	notificationDeliveries: many(notificationDeliveries),
}));

export const notificationDeliveriesRelations = relations(notificationDeliveries, ({one}) => ({
	documentationSnapshot: one(documentationSnapshots, {
		fields: [notificationDeliveries.repositoryId],
		references: [documentationSnapshots.id]
	}),
	teamsChannelMapping: one(teamsChannelMappings, {
		fields: [notificationDeliveries.repositoryId],
		references: [teamsChannelMappings.id]
	}),
}));

export const auditLogsRelations = relations(auditLogs, ({one}) => ({
	workspace: one(workspaces, {
		fields: [auditLogs.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [auditLogs.actorUserId],
		references: [users.id]
	}),
}));

export const factEvidenceRelations = relations(factEvidence, ({one}) => ({
	analysisFact: one(analysisFacts, {
		fields: [factEvidence.analysisRunId],
		references: [analysisFacts.id]
	}),
	evidenceItem: one(evidenceItems, {
		fields: [factEvidence.analysisRunId],
		references: [evidenceItems.id]
	}),
}));

export const claimEvidenceRelations = relations(claimEvidence, ({one}) => ({
	documentationClaim: one(documentationClaims, {
		fields: [claimEvidence.analysisRunId],
		references: [documentationClaims.id]
	}),
	evidenceItem: one(evidenceItems, {
		fields: [claimEvidence.analysisRunId],
		references: [evidenceItems.id]
	}),
}));

export const workspaceMembersRelations = relations(workspaceMembers, ({one}) => ({
	workspace: one(workspaces, {
		fields: [workspaceMembers.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [workspaceMembers.userId],
		references: [users.id]
	}),
}));