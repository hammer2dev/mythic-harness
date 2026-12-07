import { useMythicHarnessStoreWithDefault } from "@/store/StoreProvider.js";

export function useIsOfficeMode(): boolean {
  return useMythicHarnessStoreWithDefault((state) => state.interfaceMode === "office", false);
}
