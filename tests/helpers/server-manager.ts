import type { ChildProcess } from "child_process";
import { execSync, spawn } from "child_process";
import request from "supertest";

// Constants
const CONFIG = {
  MAX_RETRIES: 30,
  RETRY_INTERVAL: 1000,
  GRACEFUL_SHUTDOWN_WAIT: 2000,
  SERVICE_STABILIZE_WAIT: 3000,
  PORTS: {
    COMMAND_API: 3010,
    QUERY_API: 3011,
  },
  DOCKER_CONTAINERS: ["cqrs-mongo", "cqrs-mysql", "cqrs-redis"],
  MONGO_DB_NAME: "event_store",
  MYSQL_DB_NAME: "read_model",
} as const;

// Types
export interface ServerProcess {
  name: string;
  process: ChildProcess | null;
  port: number;
  healthCheckUrl?: string;
}

// Main ServerManager class
export class ServerManager {
  private servers: Map<string, ServerProcess> = new Map();

  // Public API
  async startAllServices(): Promise<void> {
    await this.checkDockerContainers();
    await this.cleanupTestData();
    await this.killExistingServices();

    // Start HTTP services in parallel
    await Promise.all([
      this.startServer(
        "Command API",
        "tsx watch src/presentation/api/command-api.ts",
        CONFIG.PORTS.COMMAND_API,
        "/health",
      ),
      this.startServer(
        "Query API",
        "tsx watch src/presentation/api/query-api.ts",
        CONFIG.PORTS.QUERY_API,
        "/health",
      ),
    ]);

    // Start background services
    await this.startProjectionService();
    await this.waitForStabilization();

    console.log("🎉 All services are ready for testing!");
  }

  async stopAll(): Promise<void> {
    console.log("🛑 Stopping test servers...");

    await this.gracefulShutdown();
    await this.forcefulCleanup();

    this.servers.clear();
  }

  // Server lifecycle management
  private async startServer(
    name: string,
    command: string,
    port: number,
    healthCheckUrl: string = "/health",
  ): Promise<void> {
    if (await this.isServerRunning(port, healthCheckUrl)) {
      console.log(`✅ ${name} is already running on port ${port}`);
      this.registerExistingServer(name, port, healthCheckUrl);
      return;
    }

    console.log(`🚀 Starting ${name} on port ${port}...`);
    const serverProcess = this.spawnServerProcess(command);

    this.registerNewServer(name, serverProcess, port, healthCheckUrl);
    this.attachProcessListeners(serverProcess, name);

    await this.waitForServer(`http://localhost:${port}`, healthCheckUrl, name);
  }

  private async startProjectionService(): Promise<void> {
    const name = "Projection Service";

    if (await this.isProjectionServiceRunning()) {
      console.log(`✅ ${name} is already running`);
      this.registerExistingServer(name, 0);
      return;
    }

    console.log(`🚀 Starting ${name}...`);
    const serverProcess = this.spawnServerProcess(
      "tsx src/presentation/api/projection-service-entry.ts",
    );

    this.registerNewServer(name, serverProcess, 0);
    this.attachProcessListeners(serverProcess, name);

    await this.waitForStabilization();
    console.log(`✅ ${name} is ready!`);
  }

  // Process management
  private spawnServerProcess(command: string): ChildProcess {
    const [cmd, ...args] = command.split(" ");
    return spawn(cmd, args, {
      stdio: "pipe",
      shell: true,
      detached: false,
    });
  }

  private attachProcessListeners(proc: ChildProcess, name: string): void {
    proc.stdout?.on("data", (data) => {
      if (process.env.DEBUG) {
        console.log(`[${name}] ${data.toString()}`);
      }
    });

    proc.stderr?.on("data", (data) => {
      console.error(`[${name} ERROR] ${data.toString()}`);
    });

    proc.on("error", (error) => {
      console.error(`[${name} ERROR] Failed to start: ${error.message}`);
    });
  }

  // Server registration
  private registerExistingServer(name: string, port: number, healthCheckUrl?: string): void {
    this.servers.set(name, {
      name,
      process: null,
      port,
      healthCheckUrl,
    });
  }

  private registerNewServer(
    name: string,
    process: ChildProcess,
    port: number,
    healthCheckUrl?: string,
  ): void {
    this.servers.set(name, {
      name,
      process,
      port,
      healthCheckUrl,
    });
  }

  // Health checks
  private async isServerRunning(port: number, healthCheckUrl: string): Promise<boolean> {
    return this.checkServerHealth(`http://localhost:${port}`, healthCheckUrl);
  }

  private async checkServerHealth(baseUrl: string, healthCheckUrl: string): Promise<boolean> {
    try {
      const response = await request(baseUrl).get(healthCheckUrl).timeout(1000);
      return response.status === 200;
    } catch {
      return false;
    }
  }

  private async isProjectionServiceRunning(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const checkProcess = spawn("pgrep", ["-f", "projection-service"], {
        stdio: "pipe",
      });

      let output = "";
      checkProcess.stdout?.on("data", (data) => {
        output += data.toString();
      });

      checkProcess.on("close", (code) => {
        resolve(code === 0 && output.trim().length > 0);
      });
    });
  }

  private async waitForServer(
    baseUrl: string,
    healthCheckUrl: string,
    name: string,
  ): Promise<void> {
    for (let i = 0; i < CONFIG.MAX_RETRIES; i++) {
      if (await this.checkServerHealth(baseUrl, healthCheckUrl)) {
        console.log(`✅ ${name} is ready!`);
        return;
      }
      await this.sleep(CONFIG.RETRY_INTERVAL);
    }

    throw new Error(`Failed to start ${name} after ${CONFIG.MAX_RETRIES} attempts`);
  }

  // Shutdown procedures
  private async gracefulShutdown(): Promise<void> {
    for (const [name, server] of this.servers.entries()) {
      if (server.process) {
        console.log(`Stopping ${name}...`);
        this.terminateProcess(server.process, "SIGTERM");
      }
    }
    await this.sleep(CONFIG.GRACEFUL_SHUTDOWN_WAIT);
  }

  private async forcefulCleanup(): Promise<void> {
    const ports = Object.values(CONFIG.PORTS);

    for (const port of ports) {
      const processIds = await this.getProcessIdsOnPort(port);
      for (const pid of processIds) {
        this.killProcessById(pid, port);
      }
    }
  }

  private terminateProcess(proc: ChildProcess, signal: NodeJS.Signals): void {
    try {
      if (proc.pid) {
        process.kill(-proc.pid, signal);
      }
    } catch {
      try {
        proc.kill(signal);
      } catch {
        // Process might already be dead
      }
    }
  }

  private async getProcessIdsOnPort(port: number): Promise<string[]> {
    try {
      const output = execSync(`lsof -ti:${port} 2>/dev/null || true`, {
        encoding: "utf-8",
      });
      return output.trim().split("\n").filter(Boolean);
    } catch {
      return [];
    }
  }

  private killProcessById(pid: string, port: number): void {
    try {
      process.kill(parseInt(pid), "SIGKILL");
      console.log(`Forcefully killed process ${pid} on port ${port}`);
    } catch {
      // Process might have already exited
    }
  }

  // Docker and cleanup
  private async checkDockerContainers(): Promise<void> {
    console.log("🐳 Checking Docker containers...");

    for (const container of CONFIG.DOCKER_CONTAINERS) {
      if (!(await this.isDockerContainerRunning(container))) {
        throw new Error(
          `Docker container ${container} is not running. Please run 'docker-compose up -d' first.`,
        );
      }
    }

    console.log("✅ All Docker containers are running");
  }

  private async isDockerContainerRunning(containerName: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const checkCommand = spawn("docker", [
        "ps",
        "--filter",
        `name=${containerName}`,
        "--format",
        "{{.Names}}",
      ]);

      let output = "";
      checkCommand.stdout?.on("data", (chunk) => {
        output += chunk.toString();
      });

      checkCommand.on("close", () => {
        resolve(output.includes(containerName));
      });
    });
  }

  private async cleanupTestData(): Promise<void> {
    console.log("🧹 Cleaning up test data...");

    await this.cleanupMongoDB();
    await this.cleanupMySQL();

    console.log("✅ Test data cleaned up");
  }

  private async cleanupMongoDB(): Promise<void> {
    return new Promise((resolve) => {
      const mongoCleanup = spawn("docker", [
        "exec",
        "cqrs-mongo",
        "mongosh",
        "-u",
        "admin",
        "-p",
        "password",
        CONFIG.MONGO_DB_NAME,
        "--eval",
        "db.events.deleteMany({})",
      ]);

      mongoCleanup.on("close", resolve);
    });
  }

  private async cleanupMySQL(): Promise<void> {
    return new Promise((resolve) => {
      const mysqlCleanup = spawn("docker", [
        "exec",
        "cqrs-mysql",
        "mysql",
        "-u",
        "user",
        "-ppassword",
        CONFIG.MYSQL_DB_NAME,
        "-e",
        "TRUNCATE TABLE balances;",
      ]);

      mysqlCleanup.on("close", resolve);
    });
  }

  private async killExistingServices(): Promise<void> {
    console.log("🔄 Cleaning up existing services...");

    const killCommands = [
      "pkill -f 'node.*command-api' || true",
      "pkill -f 'node.*query-api' || true",
      "pkill -f 'node.*projection' || true",
    ];

    for (const cmd of killCommands) {
      execSync(cmd);
    }

    await this.sleep(1000);
  }

  // Utilities
  private async waitForStabilization(): Promise<void> {
    await this.sleep(CONFIG.SERVICE_STABILIZE_WAIT);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const serverManager = new ServerManager();
