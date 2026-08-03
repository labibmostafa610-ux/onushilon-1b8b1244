import { createServerFn } from "@tanstack/react-start";

/** Admin-triggered manual backup run. */
export const runCloudBackup = createServerFn({ method: "POST" }).handler(async () => {
  const { runBackup } = await import("./cloudBackup.server");
  return runBackup();
});

/** Latest backup runs + per-table watermarks. */
export const getCloudBackupStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { readBackupStatus } = await import("./cloudBackup.server");
  return readBackupStatus();
});
