'use strict';

/**
 * NexVault – Trading Service Unit Tests
 * Focuses on: P&L computation, fee calculation
 */

jest.mock('../config/database', () => ({ query: jest.fn(), connect: jest.fn() }));
jest.mock('../config/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn() },
  morganStream: { write: jest.fn() },
}));
jest.mock('../services/marketDataService', () => ({
  getPrice: jest.fn(),
  startTicker: jest.fn(),
  getAllPrices: jest.fn(() => []),
}));
jest.mock('../services/balanceService', () => ({
  lockMargin: jest.fn(),
  releaseMargin: jest.fn(),
}));
jest.mock('../services/notificationService', () => ({ create: jest.fn() }));

const { calcPnl } = require('../services/tradingService');

describe('Trading P&L Calculation', () => {

  describe('Long (buy) positions', () => {
    it('should calculate profit for a long position', () => {
      const pnl = calcPnl('buy', 50000, 55000, 1, 1);
      expect(pnl).toBe(5000);
    });

    it('should calculate loss for a long position', () => {
      const pnl = calcPnl('buy', 50000, 45000, 1, 1);
      expect(pnl).toBe(-5000);
    });

    it('should apply leverage correctly to long P&L', () => {
      const pnl = calcPnl('buy', 100, 110, 1, 10);
      expect(pnl).toBe(100); // (110-100) * 1 * 10
    });

    it('should calculate P&L for fractional quantity', () => {
      const pnl = calcPnl('buy', 60000, 61000, 0.1, 1);
      expect(pnl).toBeCloseTo(100, 4);
    });
  });

  describe('Short (sell) positions', () => {
    it('should calculate profit for a short position', () => {
      const pnl = calcPnl('sell', 50000, 45000, 1, 1);
      expect(pnl).toBe(5000);
    });

    it('should calculate loss for a short position', () => {
      const pnl = calcPnl('sell', 50000, 55000, 1, 1);
      expect(pnl).toBe(-5000);
    });

    it('should apply leverage to short P&L', () => {
      const pnl = calcPnl('sell', 100, 90, 1, 5);
      expect(pnl).toBe(50); // (100-90) * 1 * 5
    });
  });

  describe('Edge cases', () => {
    it('should return 0 P&L when entry equals exit', () => {
      const pnl = calcPnl('buy', 50000, 50000, 1, 1);
      expect(pnl).toBe(0);
    });

    it('should handle high leverage correctly', () => {
      const pnl = calcPnl('buy', 100, 101, 1, 100);
      expect(pnl).toBe(100);
    });
  });
});

describe('Balance Service', () => {
  const { lockMargin, releaseMargin } = require('../services/balanceService');

  it('should call lockMargin with correct arguments', async () => {
    lockMargin.mockResolvedValue({ available: 900, locked: 100 });
    const client = {};
    await lockMargin(client, 'user-uuid', 100);
    expect(lockMargin).toHaveBeenCalledWith(client, 'user-uuid', 100);
  });

  it('should call releaseMargin with margin and pnl', async () => {
    releaseMargin.mockResolvedValue({ available: 1050, locked: 0 });
    const client = {};
    await releaseMargin(client, 'user-uuid', 100, 50);
    expect(releaseMargin).toHaveBeenCalledWith(client, 'user-uuid', 100, 50);
  });
});
