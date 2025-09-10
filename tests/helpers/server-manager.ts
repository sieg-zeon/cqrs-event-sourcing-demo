import type { ChildProcess } from "child_process";
import { spawn, execSync } from "child_process";
import request from "supertest";

export interface ServerProcess {
  name: string;
  process: ChildProcess | null;
  port: number;
  healthCheckUrl?: string;
}

export class ServerManager {
  private servers: Map<string, ServerProcess> = new Map();
  private readonly maxRetries = 30;
  private readonly retryInterval = 1000;

  async startServer(
    name: string,
    command: string,
    port: number,
    healthCheckUrl: string = "/health",
  ): Promise<void> {
    // まず既存のサーバーが動いているかチェック
    const isRunning = await this.checkServerHealth(`http://localhost:${port}`, healthCheckUrl);

    if (isRunning) {
      console.log(`✅ ${name} is already running on port ${port}`);
      this.servers.set(name, {
        name,
        process: null, // 既存のプロセスは管理しない
        port,
        healthCheckUrl,
      });
      return;
    }

    console.log(`🚀 Starting ${name} on port ${port}...`);

    const [cmd, ...args] = command.split(" ");
    const serverProcess = spawn(cmd, args, {
      stdio: "pipe",
      shell: true,
      detached: false,
    });

    this.servers.set(name, {
      name,
      process: serverProcess,
      port,
      healthCheckUrl,
    });

    serverProcess.stdout?.on("data", (data) => {
      if (process.env.DEBUG) {
        console.log(`[${name}] ${data.toString()}`);
      }
    });

    serverProcess.stderr?.on("data", (data) => {
      console.error(`[${name} ERROR] ${data.toString()}`);
    });

    serverProcess.on("error", (error) => {
      console.error(`[${name} ERROR] Failed to start: ${error.message}`);
    });

    // サーバーが起動するまで待機
    await this.waitForServer(`http://localhost:${port}`, healthCheckUrl, name);
  }

  private async checkServerHealth(baseUrl: string, healthCheckUrl: string): Promise<boolean> {
    try {
      const response = await request(baseUrl).get(healthCheckUrl).timeout(1000);
      return response.status === 200;
    } catch {
      return false;
    }
  }

  private async waitForServer(
    baseUrl: string,
    healthCheckUrl: string,
    name: string,
  ): Promise<void> {
    for (let i = 0; i < this.maxRetries; i++) {
      const isHealthy = await this.checkServerHealth(baseUrl, healthCheckUrl);

      if (isHealthy) {
        console.log(`✅ ${name} is ready!`);
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, this.retryInterval));
    }

    throw new Error(`Failed to start ${name} after ${this.maxRetries} attempts`);
  }

  async startAllServices(): Promise<void> {
    // Docker containers check
    console.log("🐳 Checking Docker containers...");
    await this.checkDockerContainers();

    // Clean up test data before starting tests
    await this.cleanupTestData();

    // Kill any existing services first to ensure clean state
    console.log("🔄 Cleaning up existing services...");
    execSync("pkill -f 'node.*command-api' || true");
    execSync("pkill -f 'node.*query-api' || true");
    execSync("pkill -f 'node.*projection' || true");
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Start services in parallel where possible
    await Promise.all([
      this.startServer("Command API", "pnpm run dev:command", 3001),
      this.startServer("Query API", "pnpm run dev:query", 3002),
    ]);

    // Projection service doesn't have an HTTP endpoint, so we just start it
    await this.startProjectionService();

    // Give services a moment to stabilize
    await new Promise((resolve) => setTimeout(resolve, 3000));

    console.log("🎉 All services are ready for testing!");
  }

  private async startProjectionService(): Promise<void> {
    const name = "Projection Service";

    // Check if projection service is already running
    const checkProcess = spawn("pgrep", ["-f", "projection-service"], {
      stdio: "pipe",
    });

    const isRunning = await new Promise<boolean>((resolve) => {
      let output = "";
      checkProcess.stdout?.on("data", (data) => {
        output += data.toString();
      });
      checkProcess.on("close", (code) => {
        resolve(code === 0 && output.trim().length > 0);
      });
    });

    if (isRunning) {
      console.log(`✅ ${name} is already running`);
      this.servers.set(name, {
        name,
        process: null,
        port: 0,
        healthCheckUrl: undefined,
      });
      return;
    }

    console.log(`🚀 Starting ${name}...`);

    const serverProcess = spawn("pnpm", ["run", "dev:projection"], {
      stdio: "pipe",
      shell: true,
      detached: false,
    });

    this.servers.set(name, {
      name,
      process: serverProcess,
      port: 0,
      healthCheckUrl: undefined,
    });

    serverProcess.stdout?.on("data", (data) => {
      if (process.env.DEBUG) {
        console.log(`[${name}] ${data.toString()}`);
      }
    });

    serverProcess.stderr?.on("data", (data) => {
      console.error(`[${name} ERROR] ${data.toString()}`);
    });

    serverProcess.on("error", (error) => {
      console.error(`[${name} ERROR] Failed to start: ${error.message}`);
    });

    // Projection Serviceは非同期でイベントを処理するので、起動確認は少し待つだけ
    await new Promise((resolve) => setTimeout(resolve, 3000));
    console.log(`✅ ${name} is ready!`);
  }

  private async checkDockerContainers(): Promise<void> {
    const containers = ["cqrs-mongo", "cqrs-mysql", "cqrs-redis"];

    for (const container of containers) {
      const checkCommand = spawn("docker", [
        "ps",
        "--filter",
        `name=${container}`,
        "--format",
        "{{.Names}}",
      ]);

      const output = await new Promise<string>((resolve) => {
        let data = "";
        checkCommand.stdout?.on("data", (chunk) => {
          data += chunk.toString();
        });
        checkCommand.on("close", () => {
          resolve(data.trim());
        });
      });

      if (!output.includes(container)) {
        throw new Error(
          `Docker container ${container} is not running. Please run 'docker-compose up -d' first.`,
        );
      }
    }

    console.log("✅ All Docker containers are running");
  }

  private async cleanupTestData(): Promise<void> {
    console.log("🧹 Cleaning up test data...");

    // Clean MongoDB events
    const mongoCleanup = spawn("docker", [
      "exec",
      "cqrs-mongo",
      "mongosh",
      "-u",
      "admin",
      "-p",
      "password",
      "event_store",
      "--eval",
      "db.events.deleteMany({})",
    ]);

    await new Promise((resolve) => {
      mongoCleanup.on("close", resolve);
    });

    // Clean MySQL balances
    const mysqlCleanup = spawn("docker", [
      "exec",
      "cqrs-mysql",
      "mysql",
      "-u",
      "user",
      "-ppassword",
      "read_model",
      "-e",
      "TRUNCATE TABLE balances;",
    ]);

    await new Promise((resolve) => {
      mysqlCleanup.on("close", resolve);
    });

    console.log("✅ Test data cleaned up");
  }

  async stopAll(): Promise<void> {
    console.log("🛑 Stopping test servers...");

    for (const [name, server] of this.servers.entries()) {
      if (server.process) {
        console.log(`Stopping ${name}...`);

        // Kill the process group
        try {
          process.kill(-server.process.pid!, "SIGTERM");
        } catch {
          // Process might already be dead
          server.process.kill("SIGTERM");
        }
      }
    }

    // Give processes time to clean up
    await new Promise((resolve) => setTimeout(resolve, 1000));

    this.servers.clear();
  }
}

export const serverManager = new ServerManager();
