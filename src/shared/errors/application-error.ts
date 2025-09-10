import { BaseError } from "./base-error";

export class ApplicationError extends BaseError {
  constructor(message: string, statusCode = 400) {
    super(message, statusCode, true);
    this.name = "ApplicationError";
  }
}

export class ValidationError extends ApplicationError {
  public readonly field?: string;
  public readonly value?: unknown;

  constructor(message: string, field?: string, value?: unknown) {
    super(message, 400);
    this.name = "ValidationError";
    this.field = field;
    this.value = value;
  }
}

export class RequiredFieldError extends ValidationError {
  constructor(field: string) {
    super(`${field} is required`, field);
    this.name = "RequiredFieldError";
  }
}
