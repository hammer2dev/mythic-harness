import type { WindowProjectDirectoryServices } from "#src/window-project-directory/contract.js";

export async function windowProjectDirectoryExample(directory: WindowProjectDirectoryServices) {
  await directory.changesService.getCapabilities();
  return directory.projectService.readTree({ includeDeleted: true });
}
