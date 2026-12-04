import type { AppLanguage, LibraryRole } from '../types';

export const DEFAULT_TEAM_INVITE_ROLE: Exclude<LibraryRole, 'owner'> = 'viewer';

export const TEAM_ROLES: ReadonlyArray<LibraryRole> = ['owner', 'admin', 'editor', 'viewer'];

// Invitations never grant administrative access. Owners and admins promote existing
// members to admin separately after they have joined the team.
export const EDITABLE_TEAM_ROLES: ReadonlyArray<Exclude<LibraryRole, 'owner'>> = [
  'editor',
  'viewer'
];

export const getAssignableTeamRoles = (currentUserRole: LibraryRole): ReadonlyArray<Exclude<LibraryRole, 'owner'>> => {
  if (currentUserRole === 'owner' || currentUserRole === 'admin') return ['admin', ...EDITABLE_TEAM_ROLES];
  return [];
};

export const canManageTeamMember = (currentUserRole: LibraryRole, targetRole: LibraryRole) =>
  targetRole !== 'owner' && (
    currentUserRole === 'owner'
    || (currentUserRole === 'admin' && targetRole !== 'admin')
  );

export const getTeamRoleLabel = (role: LibraryRole, language: AppLanguage) => {
  if (language === 'zh') {
    switch (role) {
      case 'owner': return '團隊擁有者';
      case 'admin': return '總管理員';
      case 'editor': return '歌曲庫管理員';
      case 'setlist_manager': return '歌單管理員';
      case 'viewer': return '一般成員';
      default: return role;
    }
  }

  switch (role) {
    case 'owner': return 'Team Owner';
    case 'admin': return 'Team Admin';
    case 'editor': return 'Song Library Manager';
    case 'setlist_manager': return 'Setlist Manager';
    case 'viewer': return 'Member';
    default: return role;
  }
};

export const getTeamRoleDescription = (role: LibraryRole, language: AppLanguage) => {
  if (language === 'zh') {
    switch (role) {
      case 'owner': return '完整權限，可管理歌曲、歌單、專案、成員與邀請，並指派或撤銷總管理員。';
      case 'admin': return '可管理全團隊的歌曲、專案與歌單，並任免歌曲庫、專案與歌單管理員。';
      case 'editor': return '可新增、編輯及刪除曲庫歌曲，包括歌詞、和弦與曲譜。可以另外受任管理專案或歌單。';
      case 'setlist_manager': return '可在指定歌單加入、移除和排序歌曲，調整 Key、版本及備註。';
      case 'viewer': return '可查看有權存取的曲譜、專案和歌單，並設定個人 Capo。';
      default: return '';
    }
  }

  switch (role) {
    case 'owner': return 'Full access to songs, setlists, projects, members, and invitations, including assigning and removing team admins.';
    case 'admin': return 'Can manage all team songs, setlists, projects, regular members, and invitations, including promoting regular members to admin. Cannot change the owner or other admins.';
    case 'editor': return 'Can create, edit and delete library songs, including lyrics, chords and charts. May also be appointed to specific projects or setlists.';
    case 'setlist_manager': return 'Can select, remove and reorder songs and change keys, versions and notes in appointed setlists.';
    case 'viewer': return 'Can view team songs, setlists, and projects and choose their own capo without changing shared content.';
    default: return '';
  }
};

export const getTeamRoleRecommendation = (role: LibraryRole, language: AppLanguage) => {
  if (language === 'zh') {
    switch (role) {
      case 'owner': return '保留團隊所有權，指派總管理員。';
      case 'admin': return '受託管理團隊日常運作與人員分工。';
      case 'editor': return '負責維護團隊原始歌譜的人員。';
      case 'setlist_manager': return '負責安排服事歌單及編排的同工。';
      case 'viewer': return '只需要看譜、練習與演出的團員。';
    }
  }
  switch (role) {
    case 'owner': return 'Retains team ownership and appoints administrators.';
    case 'admin': return 'Manages day-to-day team operations and member responsibilities.';
    case 'editor': return 'People who maintain the team’s source charts.';
    case 'setlist_manager': return 'People who arrange service setlists.';
    case 'viewer': return 'Members who need charts for practice and performance.';
  }
};
