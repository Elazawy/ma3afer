import { parsePromoteAdminArgs } from './promote-admin';

describe('parsePromoteAdminArgs', () => {
  it('parses --email <address> and normalizes whitespace/case', () => {
    expect(
      parsePromoteAdminArgs(['--email', '  Admin@Mo3afer.com '], {}),
    ).toEqual({
      email: 'admin@mo3afer.com',
    });
  });

  it('parses --email=<address> and positional email arguments', () => {
    expect(parsePromoteAdminArgs(['--email=Ops@Mo3afer.com'], {})).toEqual({
      email: 'ops@mo3afer.com',
    });
    expect(parsePromoteAdminArgs(['Founder@Mo3afer.com'], {})).toEqual({
      email: 'founder@mo3afer.com',
    });
  });

  it('falls back to ADMIN_EMAIL environment variable when argv is empty', () => {
    expect(
      parsePromoteAdminArgs([], { ADMIN_EMAIL: 'Admin@Mo3afer.com' }),
    ).toEqual({
      email: 'admin@mo3afer.com',
    });
  });

  it('throws on missing or invalid email addresses', () => {
    expect(() => parsePromoteAdminArgs([], {})).toThrow(/email/i);
    expect(() => parsePromoteAdminArgs(['--email'], {})).toThrow(/email/i);
    expect(() =>
      parsePromoteAdminArgs(['--email', 'not-an-email'], {}),
    ).toThrow(/valid email/i);
  });
});
