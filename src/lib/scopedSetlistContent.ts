import { supabase } from './supabase';
import type { StoredSong } from '../types';

export type PerformanceDetails = { version: string; notes: string };
export const defaultPerformance: PerformanceDetails = { version: '', notes: '' };
type ScopedAction = 'create' | 'rename' | 'delete' | 'add' | 'remove' | 'performance';

async function read(id: string, catalog: boolean) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('read_scoped_setlist', { p_id: id, p_catalog: catalog });
  if (error) throw error;
  return data;
}

export const scopedSetlistContent = {
  async catalogue(id: string): Promise<StoredSong[]> {
    const rows: Array<Omit<StoredSong, 'sections' | 'updatedAt'>> = await read(id, true);
    return rows.map(song => ({ ...song, sections: [], updatedAt: 0 }));
  },
  async annotations(id: string): Promise<Record<string, PerformanceDetails>> {
    return await read(id, false);
  },
  async change(action: ScopedAction, id: string, project: string | null, data: object, expected: object) {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.rpc('change_scoped_setlist', {
      p_action: action, p_id: id, p_project: project, p_data: data, p_expected: expected,
    });
    if (error) throw error;
  },
};
