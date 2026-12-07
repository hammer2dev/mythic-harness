import type { WorkspaceHookPolicy } from "@mythic-harness/contracts";
import { workspaceHookPolicySchema } from "@mythic-harness/contracts";

const DEFAULT_POLICY: WorkspaceHookPolicy = Object.freeze({
  mode: "user_decides",
  policyRevision: "builtin:user-decides:v1",
});

export interface WorkspaceHookPolicyChange {
  workspacePath?: string;
  policy: WorkspaceHookPolicy;
}

export interface WorkspaceHookPolicyProvider {
  getPolicy(workspaceAnchor: string): WorkspaceHookPolicy;
  subscribe(listener: (change: WorkspaceHookPolicyChange) => void): () => void;
}

export class InMemoryWorkspaceHookPolicyProvider implements WorkspaceHookPolicyProvider {
  private defaultPolicy: WorkspaceHookPolicy;
  private readonly policies = new Map<string, WorkspaceHookPolicy>();
  private readonly listeners = new Set<(change: WorkspaceHookPolicyChange) => void>();

  constructor(defaultPolicy: WorkspaceHookPolicy = DEFAULT_POLICY) {
    this.defaultPolicy = workspaceHookPolicySchema.parse(defaultPolicy);
  }

  getPolicy(workspaceAnchor: string): WorkspaceHookPolicy {
    return this.policies.get(workspaceAnchor) ?? this.defaultPolicy;
  }

  subscribe(listener: (change: WorkspaceHookPolicyChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setWorkspacePolicy(workspaceAnchor: string, policy: WorkspaceHookPolicy): void {
    const next = workspaceHookPolicySchema.parse(policy);
    if (samePolicy(this.policies.get(workspaceAnchor), next)) return;
    this.policies.set(workspaceAnchor, next);
    this.emit({ workspacePath: workspaceAnchor, policy: next });
  }

  clearWorkspacePolicy(workspaceAnchor: string): void {
    if (!this.policies.delete(workspaceAnchor)) return;
    this.emit({ workspacePath: workspaceAnchor, policy: this.defaultPolicy });
  }

  setDefaultPolicy(policy: WorkspaceHookPolicy): void {
    const next = workspaceHookPolicySchema.parse(policy);
    if (samePolicy(this.defaultPolicy, next)) return;
    this.defaultPolicy = next;
    this.emit({ policy: next });
  }

  private emit(change: WorkspaceHookPolicyChange): void {
    for (const listener of this.listeners) listener(change);
  }
}

function samePolicy(current: WorkspaceHookPolicy | undefined, next: WorkspaceHookPolicy): boolean {
  return current !== undefined && JSON.stringify(current) === JSON.stringify(next);
}
