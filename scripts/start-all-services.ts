import type { ChildProcess } from "child_process";
import { spawn } from "child_process";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const services = [
  {
    name: "Command API",
    script: "src/presentation/api/command-api.ts",
    port: 3010,
  },
  {
    name: "Query API",
    script: "src/presentation/api/query-api.ts",
    port: 3011,
  },
  {
    name: "Projection Service",
    script: "src/presentation/api/projection-service-entry.ts",
    port: null,
  },
];

console.log("🚀 Starting all CQRS services...");

const processes: ChildProcess[] = [];

services.forEach((service) => {
  console.log(`Starting ${service.name}...`);

  const proc = spawn("npx", ["tsx", service.script], {
    cwd: path.resolve(__dirname, ".."),
    stdio: "inherit",
    shell: true,
  });

  processes.push(proc);

  proc.on("error", (err) => {
    console.error(`❌ Error starting ${service.name}:`, err);
  });

  proc.on("exit", (code) => {
    if (code !== 0) {
      console.error(`❌ ${service.name} exited with code ${code}`);
    }
  });
});

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\n🛑 Stopping all services...");
  processes.forEach((proc) => {
    proc.kill("SIGTERM");
  });
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\n🛑 Stopping all services...");
  processes.forEach((proc) => {
    proc.kill("SIGTERM");
  });
  process.exit(0);
});

console.log("✅ All services started. Press Ctrl+C to stop.");
