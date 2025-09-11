export interface IProjectionRepository {
  updateBalance(accountId: string, balance: number): Promise<void>;
}
