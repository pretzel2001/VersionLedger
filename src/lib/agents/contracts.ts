import { z } from "zod";

export const agentStatusSchema = z.enum(["completed", "partial", "failed"]);

export function createAgentResult<T>(
  status: z.infer<typeof agentStatusSchema>,
  data?: T,
  warnings: string[] = [],
  errors: string[] = []
) {
  return { status, data, warnings, errors };
}

export type AgentResult<T> = {
  status: "completed" | "partial" | "failed";
  data?: T;
  warnings: string[];
  errors: string[];
};
