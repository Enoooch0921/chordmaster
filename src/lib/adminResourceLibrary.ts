import { supabase } from './supabase';

/** Returns the owning team only when the signed-in user currently administers it. */
export async function getAdminResourceLibrary(kind: 'setlist' | 'project', id: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_admin_resource_library', {
    p_resource_type: kind,
    p_resource_id: id
  });
  if (error) throw error;
  return typeof data === 'string' && data.length > 0 ? data : null;
}
