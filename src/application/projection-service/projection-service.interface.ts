export interface IProjectionService {
  start(): Promise<void>;
  stop(): Promise<void>;
}
