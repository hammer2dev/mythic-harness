import {
  type MythicHarnessProvider,
} from "@mythic-harness/shared";

const BOT_NATIVE_MODEL_PROVIDER_PREFIX = "native:";

export function resolveTaskModel(model: string | undefined): string | undefined {
  return model && model !== "default" ? model : undefined;
}

export function getNativeModelProviderId(mythicHarnessProvider: MythicHarnessProvider): string {
  return `${BOT_NATIVE_MODEL_PROVIDER_PREFIX}${mythicHarnessProvider}`;
}
