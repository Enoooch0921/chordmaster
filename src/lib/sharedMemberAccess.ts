import type { ProjectShareStatus, ShareParticipant, SharedMemberRole } from '../types';

export function directShareRole(member: ShareParticipant, kind: 'project' | 'setlist', id: string): SharedMemberRole | null {
  // Earlier snapshots contained only directly joined members.
  if (!member.sources) return member.role ?? 'viewer';
  return member.sources.find(source => source.kind === kind && source.id === id)?.role ?? null;
}

export function canManageShareMembers(status: ProjectShareStatus | null, allowLegacyManagement: boolean): boolean {
  if (!status) return false;
  return status.canManageMembers ?? (allowLegacyManagement && status.participants.every(member => !member.sources));
}

export function managerAppointmentAccess(status: ProjectShareStatus | null, kind: 'project' | 'setlist') {
  return kind === 'project' ? status?.canAppointProjectManagers : status?.canAppointSetlistManagers;
}
