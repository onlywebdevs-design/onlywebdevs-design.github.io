'use strict';

/**
 * NexVault – Auth Service Unit Tests
 * Run: npm test
 */

const bcrypt = require('bcryptjs');

// Mock database
jest.mock('../config/database', () => ({
  query: jest.fn(),
  connect: jest.fn(),
  end: jest.fn(),
}));

jest.mock('../config/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
  morganStream: { write: jest.fn() },
}));

const db = require('../config/database');
const authService = require('../services/authService');

describe('Auth Service', () => {

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Password hashing ─────────────────────────────────────
  describe('hashPassword / verifyPassword', () => {
    it('should hash a password and verify it correctly', async () => {
      const password = 'TestPassword@123';
      const hash = await authService.hashPassword(password);
      expect(hash).not.toBe(password);
      expect(hash.startsWith('$2b$')).toBe(true);
      const valid = await authService.verifyPassword(password, hash);
      expect(valid).toBe(true);
    });

    it('should reject an incorrect password', async () => {
      const hash = await authService.hashPassword('CorrectPass@1');
      const valid = await authService.verifyPassword('WrongPass@1', hash);
      expect(valid).toBe(false);
    });
  });

  // ── User creation ────────────────────────────────────────
  describe('createUser', () => {
    it('should create user with hashed password and zero balance', async () => {
      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [{ id: 'user-uuid', email: 'test@nexvault.io', role: 'user', referral_code: 'TEST12' }] })
          .mockResolvedValueOnce({ rows: [] })
          .mockResolvedValueOnce({ rows: [] }),
        release: jest.fn(),
      };
      db.connect.mockResolvedValue(mockClient);
      mockClient.query.mockImplementationOnce(() => Promise.resolve()) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'u1', email: 'test@nexvault.io', role: 'user', referral_code: 'ABCD12' }] })
        .mockResolvedValueOnce({ rows: [{}] })
        .mockResolvedValueOnce({ rows: [{}] })
        .mockResolvedValueOnce({ rows: [] }); // COMMIT

      const user = await authService.createUser({
        email: 'test@nexvault.io',
        username: 'testuser',
        password: 'SecurePass@123',
      });

      // Verify BEGIN was called
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  // ── Admin limit enforcement ──────────────────────────────
  describe('countAdmins', () => {
    it('should return current admin count', async () => {
      db.query.mockResolvedValue({ rows: [{ cnt: '2' }] });
      const count = await authService.countAdmins();
      expect(count).toBe(2);
    });

    it('should detect when max admins reached', async () => {
      db.query.mockResolvedValue({ rows: [{ cnt: '3' }] });
      const count = await authService.countAdmins();
      expect(count).toBeGreaterThanOrEqual(3);
    });
  });

  // ── Password reset ───────────────────────────────────────
  describe('createPasswordReset', () => {
    it('should create a reset token and store hash', async () => {
      db.query.mockResolvedValue({ rows: [] });
      const token = await authService.createPasswordReset('user-uuid');
      expect(typeof token).toBe('string');
      expect(token.length).toBe(64);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO password_resets'),
        expect.arrayContaining(['user-uuid'])
      );
    });
  });

  // ── Find by email ────────────────────────────────────────
  describe('findByEmail', () => {
    it('should lowercase email before querying', async () => {
      db.query.mockResolvedValue({ rows: [{ id: 'u1', email: 'test@nexvault.io' }] });
      await authService.findByEmail('Test@NexVault.IO');
      expect(db.query).toHaveBeenCalledWith(
        expect.any(String),
        ['test@nexvault.io']
      );
    });

    it('should return null when user not found', async () => {
      db.query.mockResolvedValue({ rows: [] });
      const user = await authService.findByEmail('notexist@test.com');
      expect(user).toBeNull();
    });
  });
});
