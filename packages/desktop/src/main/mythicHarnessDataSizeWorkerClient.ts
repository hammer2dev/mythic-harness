import { Worker } from "node:worker_threads";

import {
  isMythicHarnessDataSizeScanResult,
  type MythicHarnessDataSizeScanRequest,
  type MythicHarnessDataSizeScanResult,
} from "./mythicHarnessDataSizeScanner.js";

export function scanMythicHarnessDataDirectoryInWorker(
  request: MythicHarnessDataSizeScanRequest,
  signal: AbortSignal,
): Promise<MythicHarnessDataSizeScanResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./mythicHarnessDataSizeWorker.js", import.meta.url), {
      workerData: request,
    });
    let settled = false;

    const finish = (run: () => void) => {
      if (settled) {
        return;
      }
      settled = true;
      signal.removeEventListener("abort", abort);
      run();
    };
    const abort = () => {
      void worker.terminate();
      finish(() => reject(new DOMException("Mythic-Harness data size scan aborted", "AbortError")));
    };

    worker.once("message", (message: unknown) => {
      const response = message as { ok?: unknown; result?: unknown; error?: unknown };
      if (response.ok === true && isMythicHarnessDataSizeScanResult(response.result)) {
        finish(() => resolve(response.result as MythicHarnessDataSizeScanResult));
        return;
      }
      finish(() =>
        reject(
          new Error(
            response.ok === false && typeof response.error === "string"
              ? response.error
              : "Invalid Mythic-Harness data size worker response",
          ),
        ),
      );
    });
    worker.once("error", (error) => finish(() => reject(error)));
    worker.once("exit", (code) => {
      if (code !== 0) {
        finish(() => reject(new Error(`Mythic-Harness data size worker exited with code ${code}`)));
      }
    });
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      abort();
      return;
    }
    worker.unref();
  });
}
