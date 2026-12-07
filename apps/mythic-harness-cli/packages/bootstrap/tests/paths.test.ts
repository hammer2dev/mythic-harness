import { describe, expect, it } from "vitest";
import { join, resolve } from "node:path";
import { getModelIoDir, getProjectMemoryRoot } from "../src/app/paths.js";

describe("getProjectMemoryRoot", () => {
  it("derives slug and hash from the workspace path", () => {
    const first = getProjectMemoryRoot("/tmp/mythic-harness-cli", "/workspace/first");
    const second = getProjectMemoryRoot("/tmp/mythic-harness-cli", "/workspace/second");

    expect(first).toMatch(/[\\/]memories[\\/]projects[\\/]first-[a-f0-9]{16}[\\/]memory$/);
    expect(second).toMatch(/[\\/]memories[\\/]projects[\\/]second-[a-f0-9]{16}[\\/]memory$/);
    expect(second).not.toBe(first);
  });

  it("normalizes the workspace path", () => {
    const relativeRoot = getProjectMemoryRoot("/tmp/mythic-harness-cli", ".");
    const absoluteRoot = getProjectMemoryRoot("/tmp/mythic-harness-cli", resolve("."));

    expect(relativeRoot).toBe(absoluteRoot);
    expect(relativeRoot).toMatch(/[\\/]memories[\\/]projects[\\/].+[\\/]memory$/);
  });
});

describe("getModelIoDir", () => {
  it("derives debug and rollout from the configured CLI storage root", () => {
    expect(getModelIoDir("/custom/storage/cli", true)).toBe(
      join("/custom/storage/cli", "debug"),
    );
    expect(getModelIoDir("/custom/storage/cli", false)).toBe(
      join("/custom/storage/cli", "rollout"),
    );
  });
});
