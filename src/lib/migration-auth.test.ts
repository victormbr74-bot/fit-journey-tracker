import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ getUser: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('@tanstack/react-start/server', () => ({ getRequestHeader: () => undefined }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser: mocks.getUser }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }) }) }));
import { requireAuthenticatedUser, requireAdminUser } from './migration-auth.server';
beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.test');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'test-public-key');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-private-key');
  mocks.getUser.mockReset(); mocks.maybeSingle.mockReset();
});
describe('Migrated service authentication', () => {
  it('rejects calls without a signed-in user', async () => {
    await expect(requireAuthenticatedUser()).rejects.toThrow('Missing authorization header');
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
  it('rejects an invalid session', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error('invalid') });
    await expect(requireAuthenticatedUser('Bearer test-token')).rejects.toThrow('Invalid auth token');
  });
  it('rejects approval by a non-admin user', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null });
    mocks.maybeSingle.mockResolvedValue({ data: { is_admin: false }, error: null });
    await expect(requireAdminUser('Bearer test-token')).rejects.toThrow('Admin access required');
  });
  it('allows a verified admin', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'test-admin' } }, error: null });
    mocks.maybeSingle.mockResolvedValue({ data: { is_admin: true }, error: null });
    await expect(requireAdminUser('Bearer test-token')).resolves.toMatchObject({ user: { id: 'test-admin' } });
  });
});
