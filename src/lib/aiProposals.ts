import type { Song } from '../types';
import { supabase } from './supabase';

export type AiProposalStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired';
export interface AiEntryPreview {
  entry_id: string;
  title: string;
  key: string | null;
  bpm?: number | null;
  performance?: {
    before: Record<string, unknown>;
    after: Record<string, unknown>;
    details: BarEdit[];
  };
}

export interface AiProposalSummary {
  title: string;
  created_at: string;
  kind: 'import_score' | 'edit_score' | 'import_batch' | 'edit_setlist' | 'create_setlist' | 'edit_project' | 'create_project';
  id: string;
  status: AiProposalStatus;
  expires_at: string;
  receipt: null | { resource_type: 'song' | 'setlist' | 'project'; resource_id: string; song_ids?: string[]; library_id: string | null };
}

interface AiDestination {
  library_id?: string;
  library_kind?: 'team' | 'personal';
  library_name?: string;
}

export interface AiResourcePreview extends AiDestination {
  name: string;
  before_name?: string | null;
  before_archived?: boolean | null;
  archived?: boolean;
}

export interface AiProjectProposal extends AiProposalSummary {
  status: 'pending';
  kind: 'create_project' | 'edit_project';
  preview: AiResourcePreview;
}

export interface AiSetlistProposal extends AiProposalSummary {
  status: 'pending';
  kind: 'edit_setlist' | 'create_setlist';
  preview: AiResourcePreview & { copied_from?: string; before_project?: string | null; project?: string | null; before: AiEntryPreview[]; after: AiEntryPreview[] };
}

export interface AiScoreProposal extends AiProposalSummary {
  status: 'pending';
  kind: 'import_score';
  preview: AiDestination & { library_name: string;
    source?: { kind: 'paper' | 'audio' | 'youtube'; youtube_video_id?: string; start_seconds?: number; end_seconds?: number };
    title: string; score: Song; questions: string[]; duplicates: { id: string; title: string }[] };
}

export interface BarEdit {
  section: string;
  section_index: number;
  bar_index: number;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

export interface AiScoreEdit extends AiProposalSummary {
  status: 'pending';
  kind: 'edit_score';
  preview: AiDestination & { song_id: string; details: BarEdit[] };
}

export interface AiScoreBatch extends AiProposalSummary {
  status: 'pending';
  kind: 'import_batch';
  preview: AiDestination & {
    library_name: string;
    items: (Omit<AiScoreProposal['preview'], 'library_name'> & { batch_duplicate: boolean })[];
  };
}

export type AiPendingProposal = AiScoreBatch | AiScoreEdit | AiSetlistProposal | AiScoreProposal | AiProjectProposal;
export type AiProposal = AiPendingProposal | (AiProposalSummary & {
  status: Exclude<AiProposalStatus, 'pending'>;
  preview: null;
});

async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new Error('Not configured');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const listAiProposals = () => call<AiProposalSummary[]>('mcp_list_proposals');
export const getAiProposal = (id: string) => call<AiProposal>('mcp_get_proposal', { p_id: id });
export const cancelAiProposal = (id: string) => call<AiProposal>('mcp_cancel', { p_id: id });
export const reviseAiScore = (id: string, score: Song, expectedScore: Song) => call<AiProposal>('mcp_revise_score', {
  p_id: id, p_score: score, p_expected_score: expectedScore,
});
export const confirmAiProposal = (proposal: AiPendingProposal, selected?: number[]) => call<AiProposal>('mcp_confirm', {
  p_id: proposal.id,
  ...(proposal.kind === 'import_batch' ? { p_score: selected } : {}),
  ...(proposal.kind === 'import_score' ? { p_score: proposal.preview.score } : {}),
});
