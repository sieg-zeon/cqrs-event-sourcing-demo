import { BaseError } from "./base-error";

export class InfrastructureError extends BaseError {
  constructor(message: string, statusCode = 500) {
    super(message, statusCode, false);
    this.name = "InfrastructureError";
  }
}

export class DatabaseConnectionError extends InfrastructureError {
  public readonly database: string;

  constructor(database: string, originalError?: Error) {
    const message = originalError
      ? `Failed to connect to ${database}: ${originalError.message}`
      : `Failed to connect to ${database}`;
    super(message, 503);
    this.name = "DatabaseConnectionError";
    this.database = database;
  }
}

export class ExternalServiceError extends InfrastructureError {
  public readonly service: string;

  constructor(service: string, message: string) {
    super(`External service error (${service}): ${message}`, 503);
    this.name = "ExternalServiceError";
    this.service = service;
  }
}

export class EventBusError extends InfrastructureError {
  constructor(operation: string, originalError?: Error) {
    const message = originalError
      ? `Event bus ${operation} failed: ${originalError.message}`
      : `Event bus ${operation} failed`;
    super(message, 503);
    this.name = "EventBusError";
  }
}
