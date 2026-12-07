import {
  MYTHIC_HARNESS_AGENT_PROVIDER,
  MYTHIC_HARNESS_COMMAND_AGENT_SOURCES,
  type MythicHarnessProvider,
  type CommandAgentSource,
} from "@mythic-harness/shared";

export const COMMAND_AGENT_SOURCES = [
  ...MYTHIC_HARNESS_COMMAND_AGENT_SOURCES,
] as const satisfies readonly CommandAgentSource[];

export const COMMAND_AGENT_SOURCE_META: Record<
  CommandAgentSource,
  {
    labelId: string;
    provider: MythicHarnessProvider;
    pathHint: string;
  }
> = {
  mythicHarnessAgent: {
    labelId: "settings.commands.source.mythicHarnessAgent",
    pathHint: "~/.mythic-harness/commands",
    provider: MYTHIC_HARNESS_AGENT_PROVIDER,
  },
};
