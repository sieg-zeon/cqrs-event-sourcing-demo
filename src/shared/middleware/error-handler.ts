import type { NextFunction, Request, Response } from "express";
import { BaseError } from "../errors";

export interface ErrorResponse {
  error: {
    name: string;
    message: string;
    statusCode: number;
    timestamp: Date;
    details?: unknown;
  };
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response<ErrorResponse>,
  _next: NextFunction,
): void {
  // カスタムエラーの場合
  if (err instanceof BaseError) {
    res.status(err.statusCode).json({
      error: {
        name: err.name,
        message: err.message,
        statusCode: err.statusCode,
        timestamp: err.timestamp,
      },
    });
    return;
  }

  // 予期しないエラーの場合
  console.error("Unexpected error:", err);
  res.status(500).json({
    error: {
      name: "InternalServerError",
      message: "An unexpected error occurred",
      statusCode: 500,
      timestamp: new Date(),
    },
  });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      name: "NotFound",
      message: "Resource not found",
      statusCode: 404,
      timestamp: new Date(),
    },
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
