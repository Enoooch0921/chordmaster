import { describe, expect, it } from 'vitest';
import type { LibraryRole, Project, Setlist, TeamManagementScope } from '../types';
import { buildTeamManagementScope, getTeamScopeSummary, normalizeTeamManagementScope } from './teamScope';

const project = (id: string, createdBy?: string, archived = false): Project => ({
  id, name: id, createdBy, archived, createdAt: 1, updatedAt: 1,
});
const setlist = (id: string, createdBy?: string, assignedToCurrentUser = false, archived = false): Setlist => ({
  id, name: id, createdBy, assignedToCurrentUser, archived, displayMode: 'chord-fixed-key', songs: [], createdAt: 1, updatedAt: 1,
});

describe('team management scope', () => {
  const source = {
    userId: 'me',
    projects: [project('other-project', 'other'), project('own-project', 'me'), project('unknown-project')],
    setlists: [setlist('other-list', 'other'), setlist('own-list', 'me'), setlist('assigned-list', 'other', true), setlist('unknown-list')],
  };

  it.each(['editor', 'setlist_manager', 'viewer'] as LibraryRole[])('requires server appointments to determine %s scope', role => {
    expect(buildTeamManagementScope(role, source)).toBeUndefined();
  });

  it.each(['owner', 'admin'] as LibraryRole[])('includes all team resources for %s without claiming they created every resource', (role) => {
    const scope = buildTeamManagementScope(role, source)!;
    expect(scope.projects).toHaveLength(3);
    expect(scope.setlists).toHaveLength(4);
    expect(scope.setlists.find((entry) => entry.id === 'own-list')?.access).toBe('administrator');
    expect(scope.setlists.find((entry) => entry.id === 'assigned-list')?.access).toBe('administrator');
    expect(scope.setlists.find((entry) => entry.id === 'unknown-list')?.access).toBe('administrator');
    expect(getTeamScopeSummary(role, scope, 'zh')).toBe('全團隊管理');
  });

  it('includes both inherited and directly appointed setlists for regular members', () => {
    const scope = { projects: [{ id: 'p', name: 'P', archived: false }], setlists: [
      { id: 's', name: 'Sunday', projectId: 'p', archived: false, access: 'project' as const },
      { id: 't', name: 'Friday', projectId: null, archived: false, access: 'assigned' as const },
    ] };
    for (const role of ['viewer', 'editor'] as const) {
      expect(normalizeTeamManagementScope(scope, role)).toEqual(scope);
      expect(getTeamScopeSummary(role, scope, 'zh')).toContain('1 個專案 · 2 份歌單');
    }
  });

  it('preserves complete server scope and removes unrelated fields', () => {
    const scope: TeamManagementScope = {
      projects: [{ id: 'p', name: 'Project', archived: true }],
      setlists: [{ id: 's', name: 'Sunday', projectId: 'p', archived: false, access: 'assigned' }],
    };
    expect(normalizeTeamManagementScope({ ...scope, extra: 'ignored' }, 'setlist_manager')).toEqual(scope);
    expect(normalizeTeamManagementScope(undefined, 'editor')).toBeUndefined();
  });

  it.each([
    { projects: [] },
    { projects: [{ id: 'p', name: 'P' }], setlists: [] },
    { projects: [], setlists: [{ id: 's', name: 'S', projectId: null, archived: false, access: 'invalid' }] },
    { projects: [{ id: 'p', name: 'P', archived: false }, { id: 'p', name: 'P', archived: false }], setlists: [] },
    { projects: [], setlists: [null] },
  ])('rejects incomplete or ambiguous server scope without inventing counts: %j', (scope) => {
    expect(normalizeTeamManagementScope(scope, 'admin')).toBeUndefined();
  });

  it('rejects server scope that conflicts with the actual member role', () => {
    const scope = { projects: [], setlists: [{ id: 's', name: 'S', projectId: null, archived: false, access: 'administrator' }] };
    expect(normalizeTeamManagementScope(scope, 'admin')).toEqual(scope);
    expect(normalizeTeamManagementScope(scope, 'setlist_manager')).toBeUndefined();
    expect(normalizeTeamManagementScope(scope, 'editor')).toBeUndefined();
    expect(normalizeTeamManagementScope(scope, 'viewer')).toBeUndefined();
    expect(normalizeTeamManagementScope({ projects: [], setlists: [] }, 'viewer')).toEqual({ projects: [], setlists: [] });
  });
});
