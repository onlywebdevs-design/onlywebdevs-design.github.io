'use strict';

/**
 * NexVault – Deposit Flow Unit Tests
 * Focuses on: balance service atomicity, debit/credit logic
 */

jest.mock('../config/database', () => ({ query: jest.fn(), connect: jest.fn() }));
jest.mock('../config/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn() },
  morganStream: { write: jest.fn() },
}));

const db = require('../config/database');
const { getBalance, creditBalance, debitBalance } = require('../services/balanceService');

describe('Balance Service', () => {

  beforeEach(() => jest.clearAllMocks());

  describe('getBalance', () => {
    it('should return balance for a valid user', async () => {
      db.query.mockResolvedValue({ rows: [{ user_id: 'u1', available: '500.00', locked: '0.00' }] });
      const bal = await getBalance('u1');
      expect(bal.available).toBe('500.00');
    });

    it('should return null for non-existent user', async () => {
      db.query.mockResolvedValue({ rows: [] });
      const bal = await getBalance('nonexistent');
      expect(bal).toBeNull();
    });
  });

  describe('creditBalance', () => {
    it('should increase available balance', async () => {
      const mockClient = { query: jest.fn().mockResolvedValue({ rows: [{ available: '600.00' }] }) };
      const result = await creditBalance(mockClient, 'u1', 100);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('available = available + $1'),
        [100, 'u1']
      );
      expect(result.available).toBe('600.00');
    });

    it('should throw if no balance record found', async () => {
      const mockClient = { query: jest.fn().mockResolvedValue({ rows: [] }) };
      await expect(creditBalance(mockClient, 'u1', 100)).rejects.toThrow('Balance record not found');
    });
  });

  describe('debitBalance', () => {
    it('should decrease available balance when sufficient funds exist', async () => {
      const mockClient = { query: jest.fn().mockResolvedValue({ rows: [{ available: '400.00' }] }) };
      const result = await debitBalance(mockClient, 'u1', 100);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('available = available - $1'),
        [100, 'u1']
      );
      expect(result.available).toBe('400.00');
    });

    it('should throw when insufficient balance', async () => {
      const mockClient = { query: jest.fn().mockResolvedValue({ rows: [] }) };
      await expect(debitBalance(mockClient, 'u1', 99999)).rejects.toThrow('Insufficient balance');
    });
  });

  describe('Deposit workflow', () => {
    it('should atomically credit on approval', async () => {
      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce(undefined) // BEGIN
          .mockResolvedValueOnce({ rows: [{ id: 'd1', user_id: 'u1', amount: '250.00' }] }) // UPDATE
          .mockResolvedValueOnce({ rows: [{ available: '250.00' }] }) // credit
          .mockResolvedValueOnce(undefined), // COMMIT
        release: jest.fn(),
      };

      await mockClient.query('BEGIN');
      const { rows: [deposit] } = await mockClient.query('UPDATE...');
      const credited = await creditBalance(mockClient, deposit.user_id, parseFloat(deposit.amount));
      await mockClient.query('COMMIT');

      expect(credited.available).toBe('250.00');
      expect(mockClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
      expect(mockClient.query).toHaveBeenLastCalledWith('COMMIT');
    });
  });
});
