// AI Engine — additive, provider-agnostic, rule-only-safe. Never imported by
// `lib/assessment/*` (hard separation; the rule engine works with AI disabled).
export {
  aiEnabled,
  AI_MODEL,
  getOpenAiApiKey,
  llmJson,
  parseJsonResponse,
} from "./adapter";
export {
  enrichAssessment,
  interviewTurn,
  generatePolicy,
  generateSebiPolicyDocument,
  copilotAnswer,
  type EnrichInput,
  type InterviewMessage,
  type CopilotContext,
  type AiFramework,
} from "./copilot";
export * from "./schemas";
