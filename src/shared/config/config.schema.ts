export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  commandApi: {
    port: number;
  };
  queryApi: {
    port: number;
  };
  mongodb: {
    uri: string;
  };
  mysql: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
  };
  redis: {
    host: string;
    port: number;
  };
}

export const DEFAULT_CONFIG: Partial<AppConfig> = {
  nodeEnv: "development",
  commandApi: {
    port: 3010,
  },
  queryApi: {
    port: 3011,
  },
  mysql: {
    host: "localhost",
    port: 3306,
    user: "root",
    password: "password",
    database: "cqrs_db",
  },
  redis: {
    host: "localhost",
    port: 6379,
  },
};
