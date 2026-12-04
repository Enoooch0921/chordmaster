import { supabase } from './supabase';
import type { TeamObserverSnapshot } from '../types';

export interface TeamDeletionPreview {
  name: string;
  ownerUserId: string;
  revision: string;
  songCount: number;
  projectCount: number;
  setlistCount: number;
  memberCount: number;
  blockers: string[];
}

export interface TeamTestingAccess {
  userId: string;
  name: string;
  email: string;
  grantedAt: string;
  revokedAt: string | null;
  revokedBy: string | null;
  canRead: boolean;
  canViewManagementDirectory: boolean;
  hiddenInDirectory?: boolean;
  canSetDirectoryPrivacy?: boolean;
}

async function request<T>(rpc: string, args: Record<string, string | boolean>) {
  if (!supabase) throw new Error('Cloud workspace required.');
  const { data, error } = await supabase.rpc(rpc, args);
  if (error) throw error;
  return data as T;
}

export const teamOwnership = {
  rename(id: string, previous: string, name: string) {
    return request<void>('rename_team_library', { p_library_id: id, p_expected_name: previous, p_new_name: name });
  },
  transfer(id: string, owner: string, successor: string) {
    return request<void>('transfer_team_ownership', { p_library_id: id, p_expected_owner_id: owner, p_new_owner_id: successor });
  },
  previewDeletion(id: string) {
    return request<TeamDeletionPreview>('get_team_deletion_preview', { p_library_id: id });
  },
  remove(id: string, owner: string, name: string, revision: string) {
    return request<string>('delete_team_library', { p_library_id: id, p_expected_owner_id: owner, p_confirmed_name: name, p_expected_revision: revision });
  },
  testingAccess(id: string) {
    return request<TeamTestingAccess[]>('list_team_testing_access', { p_library_id: id });
  },
  revokeTestingAccess(id: string, userId: string) {
    return request<void>('revoke_team_tester', { p_library_id: id, p_user_id: userId });
  },
  promoteTesterToAdmin(id: string, userId: string, grantedAt: string, hiddenInDirectory = false) {
    return request<void>(hiddenInDirectory ? 'promote_team_tester_to_private_admin' : 'promote_team_tester_to_admin', {
      p_library_id: id, p_user_id: userId, p_expected_designated_at: grantedAt,
    });
  },
  setAdminDirectoryPrivacy(id: string, userId: string, hiddenInDirectory: boolean, grantedAt: string) {
    return request<void>('set_team_admin_directory_privacy', {
      p_library_id: id, p_user_id: userId, p_hidden_in_directory: hiddenInDirectory,
      p_expected_designated_at: grantedAt,
    });
  },
  observerSnapshot(id: string) {
    return request<TeamObserverSnapshot>('get_team_tester_dashboard', { p_library_id: id });
  },
  setObserverVisibility(id: string, userId: string, enabled: boolean, grantedAt: string) {
    return request<void>('set_team_tester_directory_access', {
      p_library_id: id, p_user_id: userId, p_enabled: enabled, p_expected_designated_at: grantedAt,
    });
  },
  testerWorkspace(id: string) {
    return request<string | null>('get_my_team_test_workspace', { p_library_id: id });
  },
};
