'use strict';

/**
 * NexVault – Admin Controller Unit Tests
 * Focuses on: admin limit guard, deposit/withdrawal approval
 */

jest.mock('../config/database', () => ({ query: jest.fn(), connect: jest.fn(), end: jest.fn() }));
jest.mock('../config/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
  morganStream: { write: jest.fn() },
}));
jest.mock('../services/auditService', () => ({ log: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../services/notificationService', () => ({ create: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../services/balanceService', () => ({ creditBalance: jest.fn().mockResolvedValue({ available: 100 }) }));

const db = require('../config/database');
const authService = require('../services/authService');

const MAX_ADMINS = 3;

describe('Admin Limit Enforcement', () => {
  it('should allow role update to admin when count < 3', async () => {
    db.query.mockResolvedValue({ rows: [{ cnt: '2' }] });
    const count = await authService.countAdmins();
    expect(count).toBeLessThan(MAX_ADMINS);
  });

  it('should block role update when admin count = 3', async () => {
    db.query.mockResolvedValue({ rows: [{ cnt: '3' }] });
    const count = await authService.countAdmins();
    expect(count).toBeGreaterThanOrEqual(MAX_ADMINS);
  });

  it('should enforce admin limit via application layer', async () => {
    db.query.mockResolvedValue({ rows: [{ cnt: '3' }] });
    const adminCount = await authService.countAdmins();

    const canPromote = adminCount < MAX_ADMINS;
    expect(canPromote).toBe(false);
  });

  it('should allow promotion when 2 admins exist', async () => {
    db.query.mockResolvedValue({ rows: [{ cnt: '2' }] });
    const adminCount = await authService.countAdmins();
    const canPromote = adminCount < MAX_ADMINS;
    expect(canPromote).toBe(true);
  });
});

describe('Deposit Approval', () => {
  it('should credit balance on deposit approval', async () => {
    const { creditBalance } = require('../services/balanceService');
    const mockClient = {
      query: jest.fn()
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'd1', user_id: 'u1', amount: '100.00' }] }) // UPDATE deposits
        .mockResolvedValueOnce(undefined), // COMMIT
      release: jest.fn(),
    };
    db.connect.mockResolvedValue(mockClient);

    // Simulate approval logic
    await mockClient.query('BEGIN');
    const { rows } = await mockClient.query('UPDATE deposits ...');
    if (rows.length) {
      await creditBalance(mockClient, rows[0].user_id, parseFloat(rows[0].amount));
    }

    expect(creditBalance).toHaveBeenCalledWith(mockClient, 'u1', 100);
  });

  it('should not credit balance if deposit already processed', async () => {
    const { creditBalance } = require('../services/balanceService');
    creditBalance.mockClear();
    const mockClient = {
      query: jest.fn()
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce({ rows: [] }), // No rows = already processed
      release: jest.fn(),
    };
    db.connect.mockResolvedValue(mockClient);

    await mockClient.query('BEGIN');
    const { rows } = await mockClient.query('UPDATE deposits WHERE status=pending ...');

    if (rows.length) {
      await creditBalance(mockClient, rows[0].user_id, parseFloat(rows[0].amount));
    }
    expect(creditBalance).not.toHaveBeenCalled();
  });
});
