import { expect, it } from 'vitest';
import { isTeamAdministrator } from './teamPermissions';

it('reserves full workspace access for owners and team administrators', () => {
  expect(isTeamAdministrator('owner')).toBe(true);
  expect(isTeamAdministrator('admin')).toBe(true);
  for (const role of ['viewer', 'editor', 'setlist_manager'] as const) expect(isTeamAdministrator(role)).toBe(false);
});
