import type { AppLanguage, LibraryRole } from '../types';

export const DEFAULT_TEAM_INVITE_ROLE: Exclude<LibraryRole, 'owner'> = 'viewer';

export const TEAM_ROLES: ReadonlyArray<LibraryRole> = ['owner', 'admin', 'editor', 'setlist_manager', 'viewer'];

// Invitations never grant administrative access. Owners and admins promote existing
// members to admin separately after they have joined the team.
export const EDITABLE_TEAM_ROLES: ReadonlyArray<Exclude<LibraryRole, 'owner'>> = [
  'editor',
  'setlist_manager',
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
      case 'editor': return '歌曲管理員';
      case 'setlist_manager': return '歌單管理員';
      case 'viewer': return '僅可檢視';
      default: return role;
    }
  }

  switch (role) {
    case 'owner': return 'Team Owner';
    case 'admin': return 'Team Admin';
    case 'editor': return 'Song Manager';
    case 'setlist_manager': return 'Setlist Manager';
    case 'viewer': return 'View Only';
    default: return role;
  }
};

export const getTeamRoleDescription = (role: LibraryRole, language: AppLanguage) => {
  if (language === 'zh') {
    switch (role) {
      case 'owner': return '完整權限，可管理歌曲、歌單、專案、成員與邀請，並指派或撤銷總管理員。';
      case 'admin': return '可管理全部團隊歌曲、歌單、專案及一般成員的權限與邀請，也可將一般成員升為總管理員；不能變更擁有者或其他總管理員。';
      case 'editor': return '可管理團隊歌曲、建立歌單與專案、管理自己建立的專案，並編輯自己建立或被指派的歌單。';
      case 'setlist_manager': return '可建立歌單與專案，管理自己建立的專案，並在自己建立或被指派的歌單中從團隊曲庫選歌、排序及設定共用 Key。團隊曲庫為唯讀，歌單內的和弦、歌詞與段落也僅可檢視。';
      case 'viewer': return '可查看團隊歌曲、歌單與專案，並設定自己的 Capo；不能修改共用內容。';
      default: return '';
    }
  }

  switch (role) {
    case 'owner': return 'Full access to songs, setlists, projects, members, and invitations, including assigning and removing team admins.';
    case 'admin': return 'Can manage all team songs, setlists, projects, regular members, and invitations, including promoting regular members to admin. Cannot change the owner or other admins.';
    case 'editor': return 'Can manage team songs, create setlists and projects, manage their own projects, and edit setlists they create or are assigned.';
    case 'setlist_manager': return 'Can create setlists and projects, manage their own projects, and add songs from the team library, reorder them, and set shared keys in setlists they create or are assigned. Source songs, chords, lyrics, and sections are read-only.';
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
