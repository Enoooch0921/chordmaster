import { describe, expect, it } from 'vitest';
import { DEFAULT_TEAM_INVITE_ROLE, EDITABLE_TEAM_ROLES, canManageTeamMember, getAssignableTeamRoles, getTeamRoleDescription, getTeamRoleLabel } from './teamRoles';

describe('team role copy', () => {
  it('uses action-oriented Traditional Chinese role names', () => {
    expect(getTeamRoleLabel('editor', 'zh')).toBe('歌曲庫管理員');
    expect(getTeamRoleLabel('admin', 'zh')).toBe('總管理員');
    expect(getTeamRoleLabel('setlist_manager', 'zh')).toBe('歌單管理員');
    expect(getTeamRoleLabel('viewer', 'zh')).toBe('一般成員');
  });

  it('makes the difference between song and setlist permissions explicit', () => {
    expect(getTeamRoleDescription('editor', 'zh')).toContain('刪除曲庫歌曲');
    expect(getTeamRoleDescription('setlist_manager', 'zh')).toContain('指定歌單');
    expect(getTeamRoleDescription('setlist_manager', 'zh')).toContain('版本及備註');
  });

  it('allows owners and admins to promote members while protecting existing admins and invitation defaults', () => {
    expect(DEFAULT_TEAM_INVITE_ROLE).toBe('viewer');
    expect(EDITABLE_TEAM_ROLES).not.toContain('admin');
    expect(EDITABLE_TEAM_ROLES).not.toContain('owner');
    expect(getAssignableTeamRoles('admin')).not.toContain('setlist_manager');
    expect(getAssignableTeamRoles('owner')).toContain('admin');
    expect(getAssignableTeamRoles('admin')).toContain('admin');
    expect(getAssignableTeamRoles('editor')).toEqual([]);
    expect(getAssignableTeamRoles('setlist_manager')).toEqual([]);
    expect(getAssignableTeamRoles('viewer')).toEqual([]);
    expect(canManageTeamMember('owner', 'admin')).toBe(true);
    expect(canManageTeamMember('owner', 'owner')).toBe(false);
    expect(canManageTeamMember('admin', 'owner')).toBe(false);
    expect(canManageTeamMember('admin', 'admin')).toBe(false);
    expect(canManageTeamMember('admin', 'editor')).toBe(true);
    expect(canManageTeamMember('editor', 'viewer')).toBe(false);
  });
});
