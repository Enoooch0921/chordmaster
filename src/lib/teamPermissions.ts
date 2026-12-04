import type { LibraryRole } from '../types';

export const isTeamAdministrator = (role: LibraryRole) => role === 'owner' || role === 'admin';
