import type {
  WorkspaceHookBundleSnapshot,
  WorkspaceHookPolicy,
  WorkspaceHookReasonCode,
  WorkspaceHookSecurityRevision,
  WorkspaceHookTrustRecord,
} from "@mythic-harness/contracts";
import {
  workspaceHookPolicySchema,
  workspaceHookTrustRecordSchema,
} from "@mythic-harness/contracts";
import { evaluateWorkspaceHookEntry, trustKey } from "./workspace-hook-trust-evaluation.js";
import {
  InMemoryWorkspaceHookPolicyProvider,
  type WorkspaceHookPolicyProvider,
} from "./workspace-hook-policy.js";
import type {
  WorkspaceHookSnapshotEvaluation,
  WorkspaceHookTrustStoreState,
} from "./workspace-hook-trust-types.js";

export interface WorkspaceHookTrustCoordinatorOptions {
  coordinatorEpoch: string;
  policyProvider?: WorkspaceHookPolicyProvider;
}

export class WorkspaceHookTrustCoordinator {
  private readonly coordinatorEpoch: string;
  private readonly policyProvider: WorkspaceHookPolicyProvider;
  private readonly revisions = new Map<string, number>();
  private readonly persistentRecords = new Map<string, WorkspaceHookTrustRecord>();
  private readonly revokedKeys = new Set<string>();
  private storeState: WorkspaceHookTrustStoreState = { status: "missing" };

  constructor(options: WorkspaceHookTrustCoordinatorOptions) {
    if (!options.coordinatorEpoch.trim()) throw new Error("coordinatorEpoch must not be empty");
    this.coordinatorEpoch = options.coordinatorEpoch;
    this.policyProvider = options.policyProvider ?? new InMemoryWorkspaceHookPolicyProvider();
    this.policyProvider.subscribe((change) => {
      if (change.workspacePath) {
        this.bumpRevision(change.workspacePath);
        return;
      }
      for (const workspacePath of this.listKnownWorkspaceIdentities()) {
        this.bumpRevision(workspacePath);
      }
    });
  }

  getPolicy(workspacePath: string): WorkspaceHookPolicy {
    return this.resolvePolicy(workspacePath).policy;
  }

  assertPersistentTrustMutationAllowed(workspacePath: string): void {
    const policy = this.resolvePolicy(workspacePath).policy;
    if (policy.mode !== "user_decides") {
      throw new Error(`Policy ${policy.mode} does not allow persistent Trust mutation`);
    }
  }

  /**
   * 非抛错版资格判定：controller 的 respond 在 mutation 前用它返回精确 reasonCode
   * （策略拒绝不得被 catch-all 误报为 trust_store_corrupt）；
   * applyDecision 内的 assert 版保留作为纵深第二道。
   */
  canMutatePersistentTrust(workspacePath: string): boolean {
    return this.resolvePolicy(workspacePath).policy.mode === "user_decides";
  }

  replacePersistentTrustRecords(
    records: readonly WorkspaceHookTrustRecord[],
    state: WorkspaceHookTrustStoreState,
  ): void {
    const previousWorkspaces = new Set(
      Array.from(this.persistentRecords.values(), (record) => record.workspacePath),
    );
    this.persistentRecords.clear();
    for (const value of records) {
      const record = workspaceHookTrustRecordSchema.parse(value);
      this.persistentRecords.set(
        trustKey(record.workspacePath, record.hookDeclarationDigest),
        record,
      );
      this.revokedKeys.delete(trustKey(record.workspacePath, record.hookDeclarationDigest));
      previousWorkspaces.add(record.workspacePath);
    }
    this.storeState = { ...state };
    if (state.status === "corrupt") {
      for (const workspacePath of this.listKnownWorkspaceIdentities()) {
        previousWorkspaces.add(workspacePath);
      }
    }
    for (const workspacePath of previousWorkspaces) this.bumpRevision(workspacePath);
  }

  revoke(input: {
    workspacePath: string;
    hookDeclarationDigests: readonly string[];
  }): WorkspaceHookSecurityRevision {
    const digests = unique(input.hookDeclarationDigests);
    for (const digest of digests) {
      const key = trustKey(input.workspacePath, digest);
      this.persistentRecords.delete(key);
      this.revokedKeys.add(key);
    }
    return this.bumpRevision(input.workspacePath);
  }

  evaluateSnapshot(input: { snapshot: WorkspaceHookBundleSnapshot }): WorkspaceHookSnapshotEvaluation {
    const workspacePath = input.snapshot.workspacePath;
    this.ensureRevision(workspacePath);
    const policyResult = this.resolvePolicy(workspacePath);
    const items = input.snapshot.hooks.map((entry) =>
      evaluateWorkspaceHookEntry({
        entry,
        snapshot: input.snapshot,
        policy: policyResult.policy,
        persistentRecords: this.persistentRecords,
        revokedKeys: this.revokedKeys,
        storeStatus: this.storeState.status,
      }),
    );
    return {
      workspacePath,
      bundleDigest: input.snapshot.bundleDigest,
      policy: policyResult.policy,
      securityRevision: this.getSecurityRevision(workspacePath),
      storeStatus: this.storeState.status,
      ...(policyResult.reasonCode
        ? { reasonCode: policyResult.reasonCode }
        : this.storeState.status === "corrupt"
          ? { reasonCode: "workspace_hooks_trust_store_corrupt" as const }
          : {}),
      items,
    };
  }

  getSecurityRevision(workspacePath: string): WorkspaceHookSecurityRevision {
    return {
      coordinatorEpoch: this.coordinatorEpoch,
      counter: this.ensureRevision(workspacePath),
    };
  }

  validateSecurityRevision(
    workspacePath: string,
    revision: WorkspaceHookSecurityRevision,
  ): boolean {
    return (
      revision.coordinatorEpoch === this.coordinatorEpoch &&
      revision.counter === this.ensureRevision(workspacePath)
    );
  }

  private resolvePolicy(workspacePath: string): {
    policy: WorkspaceHookPolicy;
    reasonCode?: WorkspaceHookReasonCode;
  } {
    try {
      return {
        policy: workspaceHookPolicySchema.parse(this.policyProvider.getPolicy(workspacePath)),
      };
    } catch {
      return {
        policy: {
          mode: "deny",
          reason: "Workspace Hook policy provider unavailable",
          policyRevision: "provider-error:fail-closed",
        },
        reasonCode: "workspace_hooks_blocked_by_policy",
      };
    }
  }

  private bumpRevision(workspacePath: string): WorkspaceHookSecurityRevision {
    const counter = this.ensureRevision(workspacePath) + 1;
    this.revisions.set(workspacePath, counter);
    return { coordinatorEpoch: this.coordinatorEpoch, counter };
  }

  private ensureRevision(workspacePath: string): number {
    const current = this.revisions.get(workspacePath);
    if (current !== undefined) return current;
    this.revisions.set(workspacePath, 0);
    return 0;
  }

  private listKnownWorkspaceIdentities(): Set<string> {
    const result = new Set(this.revisions.keys());
    for (const record of this.persistentRecords.values()) result.add(record.workspacePath);
    return result;
  }
}

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}
