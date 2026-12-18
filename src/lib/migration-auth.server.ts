import { createClient } from '@supabase/supabase-js';
import { getRequestHeader } from '@tanstack/react-start/server';
import type { Database } from '@/integrations/supabase/types';

export const getSupabaseEnv = () => {
  const url = process.env['SUPABASE_URL'] || import.meta.env['VITE_SUPABASE_URL'];
  const anonKey = process.env['SUPABASE_PUBLISHABLE_KEY'] || process.env['SUPABASE_ANON_KEY'] || import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  const serviceRoleKey = process.env['SUPABASE_SERVICE_ROLE_KEY'] || '';
  if (!url || !anonKey) throw new Error('Lovable Cloud connection is unavailable');
  return { url, anonKey, serviceRoleKey };
};

export const createAdminClient = () => {
  const { url, serviceRoleKey } = getSupabaseEnv();
  if (!serviceRoleKey) throw new Error('Lovable Cloud admin connection is unavailable');
  return createClient<Database>(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
};

export const requireAuthenticatedUser = async (authorizationHeader: string | null | undefined = getRequestHeader('Authorization')) => {
  if (!authorizationHeader?.startsWith('Bearer ')) throw new Error('Missing authorization header');
  const { url, anonKey } = getSupabaseEnv();
  const userClient = createClient<Database>(url, anonKey, { global: { headers: { Authorization: authorizationHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await userClient.auth.getUser(authorizationHeader.slice(7));
  if (error || !data.user) throw new Error('Invalid auth token');
  return { user: data.user, userClient };
};

export const requireAdminUser = async (authorizationHeader: string | null | undefined = getRequestHeader('Authorization')) => {
  const { user } = await requireAuthenticatedUser(authorizationHeader);
  const adminClient = createAdminClient();
  const { data: profile, error } = await adminClient.from('profiles').select('id, is_admin').eq('id', user.id).maybeSingle();
  if (error || !profile?.is_admin) throw new Error('Admin access required');
  return { user, adminClient };
};
