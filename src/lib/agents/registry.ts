import { runChangeImpactSkill } from "./skills/change-impact";
import { runDocumentationGenerationSkill } from "./skills/documentation-generation";
import { runDocumentationVerificationSkill } from "./skills/documentation-verification";
import { runRepositoryAnalysisSkill } from "./skills/repository-analysis";

export const skillRegistry = {
  repositoryAnalysis: runRepositoryAnalysisSkill,
  changeImpact: runChangeImpactSkill,
  documentationGeneration: runDocumentationGenerationSkill,
  documentationVerification: runDocumentationVerificationSkill,
} as const;
