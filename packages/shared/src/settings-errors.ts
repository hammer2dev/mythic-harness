import { normalizeUnknownError } from "./errors.js";

export const DATA_BASE_DIR_FORBIDDEN_WINDOWS_INSTALL_DIR_ERROR_CODE =
  "DATA_BASE_DIR_FORBIDDEN_WINDOWS_INSTALL_DIR";
export const DATA_BASE_DIR_TARGET_HAS_APP_DATA_ERROR_CODE = "DATA_BASE_DIR_TARGET_HAS_APP_DATA";

export function isDataBaseDirForbiddenWindowsInstallDirError(error: unknown): boolean {
  return hasSettingsErrorCode(error, DATA_BASE_DIR_FORBIDDEN_WINDOWS_INSTALL_DIR_ERROR_CODE);
}

export function isDataBaseDirTargetHasAppDataError(error: unknown): boolean {
  return hasSettingsErrorCode(error, DATA_BASE_DIR_TARGET_HAS_APP_DATA_ERROR_CODE);
}

function hasSettingsErrorCode(error: unknown, code: string): boolean {
  const normalized = normalizeUnknownError(error);
  return normalized.code === code || normalized.message.includes(code);
}
