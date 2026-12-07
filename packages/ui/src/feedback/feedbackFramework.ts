import {
  DEFAULT_FEEDBACK_TICKET_FRAMEWORK,
  type MythicHarnessProvider,
  type FeedbackTicketFramework,
} from "@mythic-harness/shared";

export function inferFeedbackFrameworkFromAgentProvider(
  _provider: MythicHarnessProvider | null | undefined,
): FeedbackTicketFramework {
  return DEFAULT_FEEDBACK_TICKET_FRAMEWORK;
}
