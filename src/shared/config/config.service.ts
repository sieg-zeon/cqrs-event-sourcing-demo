import dotenv from "dotenv";
import { ApplicationError } from "../errors";
import type { AppConfig } from "./config.schema";
import { DEFAULT_CONFIG } from "./config.schema";

export class ConfigService {
  private static instance: ConfigService;
  private config: AppConfig;

  private constructor() {
    dotenv.config();
    this.config = this.loadConfig();
    this.validateConfig();
  }

  public static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  private loadConfig(): AppConfig {
    return {
      nodeEnv: (process.env.NODE_ENV as AppConfig["nodeEnv"]) || DEFAULT_CONFIG.nodeEnv!,
      commandApi: {
        port: parseInt(process.env.COMMAND_API_PORT || "") || DEFAULT_CONFIG.commandApi!.port,
      },
      queryApi: {
        port: parseInt(process.env.QUERY_API_PORT || "") || DEFAULT_CONFIG.queryApi!.port,
      },
      mongodb: {
        uri: process.env.MONGO_URI || "mongodb://localhost:27017/event_store",
      },
      mysql: {
        host: process.env.MYSQL_HOST || DEFAULT_CONFIG.mysql!.host,
        port: parseInt(process.env.MYSQL_PORT || "") || DEFAULT_CONFIG.mysql!.port,
        user: process.env.MYSQL_USER || DEFAULT_CONFIG.mysql!.user,
        password: process.env.MYSQL_PASSWORD || DEFAULT_CONFIG.mysql!.password,
        database: process.env.MYSQL_DATABASE || DEFAULT_CONFIG.mysql!.database,
      },
      redis: {
        host: process.env.REDIS_HOST || DEFAULT_CONFIG.redis!.host,
        port: parseInt(process.env.REDIS_PORT || "") || DEFAULT_CONFIG.redis!.port,
      },
    };
  }

  private validateConfig(): void {
    const errors: string[] = [];

    // MongoDB URI validation
    if (!this.config.mongodb.uri) {
      errors.push("MONGO_URI is required");
    }

    // Port validations
    if (this.config.commandApi.port < 1 || this.config.commandApi.port > 65535) {
      errors.push("COMMAND_API_PORT must be between 1 and 65535");
    }

    if (this.config.queryApi.port < 1 || this.config.queryApi.port > 65535) {
      errors.push("QUERY_API_PORT must be between 1 and 65535");
    }

    if (this.config.mysql.port < 1 || this.config.mysql.port > 65535) {
      errors.push("MYSQL_PORT must be between 1 and 65535");
    }

    if (this.config.redis.port < 1 || this.config.redis.port > 65535) {
      errors.push("REDIS_PORT must be between 1 and 65535");
    }

    // Check for required MySQL config
    if (!this.config.mysql.host) {
      errors.push("MYSQL_HOST is required");
    }

    if (!this.config.mysql.user) {
      errors.push("MYSQL_USER is required");
    }

    if (!this.config.mysql.database) {
      errors.push("MYSQL_DATABASE is required");
    }

    // Check for required Redis config
    if (!this.config.redis.host) {
      errors.push("REDIS_HOST is required");
    }

    if (errors.length > 0) {
      throw new ApplicationError(`Configuration validation failed:\n${errors.join("\n")}`, 500);
    }
  }

  public get(): AppConfig {
    return this.config;
  }

  public getCommandApiPort(): number {
    return this.config.commandApi.port;
  }

  public getQueryApiPort(): number {
    return this.config.queryApi.port;
  }

  public getMongoUri(): string {
    return this.config.mongodb.uri;
  }

  public getMysqlConfig() {
    return this.config.mysql;
  }

  public getRedisConfig() {
    return this.config.redis;
  }

  public isDevelopment(): boolean {
    return this.config.nodeEnv === "development";
  }

  public isProduction(): boolean {
    return this.config.nodeEnv === "production";
  }

  public isTest(): boolean {
    return this.config.nodeEnv === "test";
  }
}
