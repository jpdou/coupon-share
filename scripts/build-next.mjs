import { spawnSync } from "node:child_process";
import path from "node:path";

const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const currentOptions = process.env.NODE_OPTIONS || "";
const nodeOptions = /--max-old-space-size=/.test(currentOptions)
  ? currentOptions
  : `${currentOptions} --max-old-space-size=4096`.trim();

const result = spawnSync(process.execPath, [nextBin, "build"], {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: process.env.NEXT_TELEMETRY_DISABLED || "1",
    NODE_OPTIONS: nodeOptions,
  },
});

process.exit(result.status ?? 1);
