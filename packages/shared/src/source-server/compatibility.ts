import { z } from "zod";
import { MYTHIC_HARNESS_VERSION } from "../version.js";

declare const __MYTHIC_HARNESS_MIN_COMPATIBLE_VERSION__: string;

export const MYTHIC_HARNESS_MIN_COMPATIBLE_VERSION =
  typeof __MYTHIC_HARNESS_MIN_COMPATIBLE_VERSION__ !== "undefined"
    ? __MYTHIC_HARNESS_MIN_COMPATIBLE_VERSION__
    : MYTHIC_HARNESS_VERSION;

/** 独立 Server 与 Web 客户端共用的版本兼容声明。 */
export const compatibilityManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    productVersion: z.string().trim().min(1),
    minCompatibleVersion: z.string().trim().min(1),
  })
  .strict();

export type CompatibilityManifest = z.infer<typeof compatibilityManifestSchema>;

export function createCompatibilityManifest(
  productVersion = MYTHIC_HARNESS_VERSION,
  minCompatibleVersion = MYTHIC_HARNESS_MIN_COMPATIBLE_VERSION,
): CompatibilityManifest {
  return compatibilityManifestSchema.parse({
    schemaVersion: 1,
    productVersion,
    minCompatibleVersion,
  });
}

export const MYTHIC_HARNESS_COMPATIBILITY_MANIFEST = Object.freeze(createCompatibilityManifest());
