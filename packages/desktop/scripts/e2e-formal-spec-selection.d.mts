export const MANUAL_REVIEW_SPEC_GLOB: string;

export function isFormalSpecAdmittedByEnvironment(spec: string): boolean;

export function resolveEnvironmentGatedFormalSpecExcludes(options: {
  targeted: boolean;
}): string[];

export function isExplicitE2ESpecSelection(specs: readonly string[]): boolean;
