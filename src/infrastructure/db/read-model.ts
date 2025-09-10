import mysql from "mysql2/promise";

export class ReadModel {
  private connection: mysql.Connection | null = null;

  constructor(
    private host: string,
    private port: number,
    private user: string,
    private password: string,
    private database: string,
  ) {}

  async connect(): Promise<mysql.Connection> {
    this.connection = await mysql.createConnection({
      host: this.host,
      port: this.port,
      user: this.user,
      password: this.password,
      database: this.database,
      namedPlaceholders: true,
    });
    console.log("Connected to MySQL");
    return this.connection;
  }

  async close(): Promise<void> {
    if (this.connection) {
      await this.connection.end();
    }
  }
}
