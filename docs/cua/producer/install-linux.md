# Installing mythic-harness-cua on Linux

> DEPRECATED. The Python MCP server that lived in this repo is **removed**. The
> canonical CUA MCP tool is now the TypeScript package **@mythic-harness/cua**
> (npm). This document described the old
> `uvx --from mythic-harness-cua[linux]@<wheel> mythic-harness-cua` install path plus the
> `scripts/mythic-harness-cua-linux` distro-`pyatspi`
> launcher — all of which targeted the removed Python server and no longer apply.

Install the canonical tool from npm:

```bash
npm install @mythic-harness/cua
# or, without installing:
npx @mythic-harness/cua
```

Source and the Linux/AT-SPI backend live in the mythic-harness repo:
[git.example.invalid/codegeex/mythic-harness](https://git.example.invalid/codegeex/mythic-harness)
→ package [@mythic-harness/cua](https://www.npmjs.com/package/@mythic-harness/cua).

What this repo still hosts (the real-model act-verify harness, the canonical
skill, screenshot-pipeline parity fixtures) is described in the top-level
`README.md`. The earlier Python-server Linux install guide is preserved in the
git history of this repo (see the commit prior to `refactor/deprecate-python`).

Current producer integration is documented in the
[monorepo migration guide](../mythic-harness-cua-monorepo-migration.md).
