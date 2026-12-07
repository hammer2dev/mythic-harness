import { describe, expect, it } from "vitest";
import { resolveDefaultEmbeddedSearchBackend } from "../src/app/embedded-search-backend.js";

describe("resolveDefaultEmbeddedSearchBackend", () => {
  it("uses bundled bfs, ugrep, and ripgrep paths by default", () => {
    expect(
      resolveDefaultEmbeddedSearchBackend({
        env: {
          MYTHIC_HARNESS_BFS_BINARY: "/opt/mythic-harness/tools/bfs/bfs",
          MYTHIC_HARNESS_RG_BINARY: "/opt/mythic-harness/tools/ripgrep/rg",
          MYTHIC_HARNESS_UGREP_BINARY: "/opt/mythic-harness/tools/ugrep/ugrep",
        },
      }),
    ).toEqual({
      kind: "native-binaries",
      findCommand: "/opt/mythic-harness/tools/bfs/bfs",
      grepCommand: "/opt/mythic-harness/tools/ugrep/ugrep",
      rgCommand: "/opt/mythic-harness/tools/ripgrep/rg",
    });
  });

  it("falls back to bfs, ugrep, and rg command names when bundled paths are unavailable", () => {
    expect(resolveDefaultEmbeddedSearchBackend({ env: {} })).toEqual({
      kind: "native-binaries",
      findCommand: "bfs",
      grepCommand: "ugrep",
      rgCommand: "rg",
    });
  });

  it("preserves the explicit internal CLI compatibility override", () => {
    expect(
      resolveDefaultEmbeddedSearchBackend({
        env: { MYTHIC_HARNESS_EMBEDDED_SEARCH_COMMAND: "/tmp/mythic-harness-test" },
      }),
    ).toEqual({
      kind: "internal-cli",
      command: "/tmp/mythic-harness-test",
      args: ["__internal-search"],
    });
  });
});
