import { describe, expect, it } from 'vitest';
import { checkNewPerson } from '@server/people';
import { checkPassword, hashPassword, inviteCode, tempPassword } from '@server/password';

describe('checkNewPerson', () => {
  it('cleans and accepts a valid person', () => {
    expect(checkNewPerson({ name: ' Ann ', email: ' ANN@Example.GOV ', password: 'longenough' })).toEqual({ name: 'Ann', email: 'ann@example.gov', password: 'longenough' });
  });

  it('rejects a missing name, a bad email and a short password', () => {
    expect(() => checkNewPerson({ name: ' ', email: 'a@b.co', password: 'longenough' })).toThrow(/name/);
    expect(() => checkNewPerson({ name: 'A', email: 'nope', password: 'longenough' })).toThrow(/valid email/);
    expect(() => checkNewPerson({ name: 'A', email: 'a@b.co', password: 'short' })).toThrow(/8 characters/);
  });
});

describe('passwords', () => {
  it('verifies a hash, and refuses a wrong password or a missing hash', async () => {
    const h = await hashPassword('correct horse');
    expect(await checkPassword('correct horse', h)).toBe(true);
    expect(await checkPassword('wrong', h)).toBe(false);
    expect(await checkPassword('anything', null)).toBe(false);
  });

  it('generates readable temporary passwords and hex invite codes', () => {
    expect(tempPassword()).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{10}$/);
    expect(inviteCode()).toMatch(/^[0-9A-F]{8}$/);
  });
});
