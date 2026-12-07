import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  PATCH_MARKER,
  patchNsisInstallUtilSource,
  patchNsisInstallSectionSource,
  stageNsisTemplates,
} from "../scripts/patch-nsis-install-section.mjs";

function createInstallSectionFixture(eol = "\r\n") {
  return [
    "InitPluginsDir",
    "",
    "${IfNot} ${Silent}",
    "  SetDetailsPrint none",
    "${endif}",
    "",
    "!insertmacro uninstallOldVersion SHELL_CONTEXT",
    "!insertmacro handleUninstallResult SHELL_CONTEXT",
    "",
    '${if} $installMode == "all"',
    "  !insertmacro uninstallOldVersion HKEY_CURRENT_USER",
    "  !insertmacro handleUninstallResult HKEY_CURRENT_USER",
    "${endIf}",
    "",
    "SetOutPath $INSTDIR",
    "",
    "!insertmacro installApplicationFiles",
    "!insertmacro registryAddInstallInfo",
    "!insertmacro addStartMenuLink $keepShortcuts",
    "!insertmacro addDesktopLink $keepShortcuts",
  ].join(eol);
}

describe("NSIS installSection template patch", () => {
  it("在独立构建目录补齐真实模板的阶段，保留依赖模板原字节", async () => {
    const require = createRequire(import.meta.url);
    const templates = join(
      dirname(require.resolve("app-builder-lib/package.json")),
      "templates",
      "nsis",
    );
    const section = "installSection.nsh";
    const util = join("include", "installUtil.nsh");
    const source = await readFile(join(templates, section), "utf8");
    const utilSource = await readFile(join(templates, util), "utf8");
    const root = await mkdtemp(join(tmpdir(), "mythic-harness-nsis-template-"));
    const buildTemplates = join(root, "nsis");
    try {
      await stageNsisTemplates(templates, buildTemplates);
      const patched = await readFile(join(buildTemplates, section), "utf8");
      expect(patched).not.toBe(source);
      expect(await readFile(join(buildTemplates, util), "utf8")).toContain(
        "!insertmacro customOldUninstallPrepare",
      );
      const sequence = [
        "!insertmacro customInstallSectionStarted",
        "!insertmacro customInstallCleanupStarted",
        "!insertmacro uninstallOldVersion SHELL_CONTEXT",
        "!insertmacro uninstallOldVersion HKEY_CURRENT_USER",
        "!insertmacro customInstallCleanupCompleted",
        "!insertmacro customInstallExtractStarted",
        "!insertmacro installApplicationFiles",
        "!insertmacro customInstallExtractCompleted",
        "!insertmacro customInstallShortcutsStarted",
        "!insertmacro addStartMenuLink",
        "!insertmacro customInstallShortcutsCompleted",
      ].map((marker) => patched.indexOf(marker));
      expect(
        sequence.every((index, offset) => index >= 0 && (!offset || index > sequence[offset - 1]!)),
      ).toBe(true);
      expect(await readFile(join(templates, section), "utf8")).toBe(source);
      expect(await readFile(join(templates, util), "utf8")).toBe(utilSource);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
  it("opens file details and inserts the install phases without changing CRLF", () => {
    const source = createInstallSectionFixture();
    const patched = patchNsisInstallSectionSource(source);

    expect(patched).toContain(PATCH_MARKER.replaceAll("\n", "\r\n"));
    expect(patched).toContain("  SetDetailsPrint listonly\r\n");
    expect(patched).toContain("!insertmacro customInstallExtractStarted\r\n");
    expect(patched).toContain("!insertmacro customInstallExtractCompleted\r\n");
    expect(patched).toContain("!insertmacro customInstallShortcutsStarted\r\n");
    expect(patched).toContain("!insertmacro customInstallShortcutsCompleted\r\n");
    expect(patched).not.toContain("SetDetailsPrint none");
    expect(patchNsisInstallSectionSource(patched)).toBe(patched);
  });

  it("模板结构变化时应立即失败，而不是静默生成缺少诊断的安装器", () => {
    expect(() => patchNsisInstallSectionSource("InitPluginsDir\n")).toThrow(
      "electron-builder installSection.nsh 缺少预期锚点",
    );
  });
});

describe("NSIS old uninstaller cleanup protection", () => {
  it("patches the real uninstaller before destructive cleanup and removes the false running-app prompt", async () => {
    const require = createRequire(import.meta.url);
    const source = await readFile(
      join(
        dirname(require.resolve("app-builder-lib/package.json")),
        "templates/nsis/include/installUtil.nsh",
      ),
      "utf8",
    );
    const patched = patchNsisInstallUtilSource(source);
    expect(patched.indexOf("!insertmacro customOldUninstallPrepare")).toBeLessThan(
      patched.indexOf("UninstallLoop:"),
    );
    expect(patched).toContain(
      "!ifmacrodef customOldUninstallPrepare\n  !insertmacro customOldUninstallPrepare\n!endif",
    );
    expect(patched).not.toContain("MythicHarnessStopPreviousInstallProcesses");
    expect(patched.indexOf("!insertmacro customOldUninstallRetryFailed")).toBeGreaterThan(
      patched.indexOf("UninstallLoop:"),
    );
    expect(patched).toContain("!else\n      MessageBox MB_RETRYCANCEL");
    expect(patchNsisInstallUtilSource(patched)).toBe(patched);
    expect(patchNsisInstallUtilSource(source.replaceAll("\n", "\r\n"))).toContain(
      "customOldUninstallPrepare\r\n",
    );
    expect(() => patchNsisInstallUtilSource("unknown template")).toThrow("缺少预期锚点");
  });
});
