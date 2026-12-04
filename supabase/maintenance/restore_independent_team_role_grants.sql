-- DBA-only data rollback for 20261204153723. Execute inside the schema
-- rollback transaction, before dropping the manager_only columns/journal or
-- restoring the 26.12.5 function/trigger definitions. Commit the complete
-- schema + data rollback together. A separately committed role-data rollback
-- is incompatible with the new authorization functions.
-- Start that transaction with:
-- SET LOCAL chordmaster.reverting_role_migration = '20261204153723';
do $$
begin
 if current_setting('chordmaster.reverting_role_migration',true) is distinct from '20261204153723' then
   raise exception 'Role recovery requires the explicit schema-rollback transaction';
 end if;
end $$;
lock table public.projects, public.setlists, public.libraries, public.library_members, public.team_invites,
 public.user_project_memberships, public.user_setlist_memberships,public.setlist_editor_assignments in share row exclusive mode;

-- Skip no changed row silently. If staff made a later role change then leave
-- everything untouched and reconcile the recorded differences separately.
do $$
declare j record; current_row jsonb;
begin
 for j in select * from chordmaster_private.team_scope_migration_journal loop
   case j.kind
   when 'project' then select to_jsonb(pm) into current_row from public.user_project_memberships pm
     where pm.project_id=j.row_key->>0 and pm.user_id=(j.row_key->>1)::uuid;
   when 'setlist' then select to_jsonb(sm) into current_row from public.user_setlist_memberships sm
     where sm.setlist_id=j.row_key->>0 and sm.user_id=(j.row_key->>1)::uuid;
   when 'legacy_assignment' then select to_jsonb(a) into current_row from public.setlist_editor_assignments a
     where a.setlist_id=j.row_key->>0 and a.user_id=(j.row_key->>1)::uuid;
   when 'team_role' then select jsonb_build_object('role',m.role) into current_row from public.library_members m
     where m.library_id=j.row_key->>0 and m.user_id=(j.row_key->>1)::uuid;
   when 'invite_role' then select jsonb_build_object('role',i.role) into current_row from public.team_invites i
     where i.id=(j.row_key->>0)::uuid and i.accepted_at is null and i.revoked_at is null;
   else raise exception 'Unrecognized role recovery entry'; end case;
   if current_row is distinct from j.after_row then
     raise exception 'Role changed since conversion: % %',j.kind,j.row_key;
   end if;
 end loop;
end $$;

alter table public.library_members disable trigger team_member_scope_role;
alter table public.library_members disable trigger team_admin_covers_scopes;
alter table public.team_invites disable trigger team_invite_scope_role;
alter table public.user_project_memberships disable trigger guard_subordinate_project_grants;
alter table public.user_project_memberships disable trigger project_manager_covers_setlists;
alter table public.user_setlist_memberships disable trigger guard_subordinate_setlist_grants;

update public.library_members m set role=j.before_row->>'role' from chordmaster_private.team_scope_migration_journal j
where j.kind='team_role' and m.library_id=j.row_key->>0 and m.user_id=(j.row_key->>1)::uuid;
update public.team_invites i set role=j.before_row->>'role' from chordmaster_private.team_scope_migration_journal j
where j.kind='invite_role' and i.id=(j.row_key->>0)::uuid;
delete from public.user_setlist_memberships sm using chordmaster_private.team_scope_migration_journal j
where j.kind='setlist' and sm.setlist_id=j.row_key->>0 and sm.user_id=(j.row_key->>1)::uuid;
delete from public.user_project_memberships pm using chordmaster_private.team_scope_migration_journal j
where j.kind='project' and pm.project_id=j.row_key->>0 and pm.user_id=(j.row_key->>1)::uuid;
insert into public.user_project_memberships
 select (jsonb_populate_record(null::public.user_project_memberships,j.before_row)).*
 from chordmaster_private.team_scope_migration_journal j where j.kind='project' and j.before_row is not null;
insert into public.user_setlist_memberships
 select (jsonb_populate_record(null::public.user_setlist_memberships,j.before_row)).*
 from chordmaster_private.team_scope_migration_journal j where j.kind='setlist' and j.before_row is not null;
insert into public.setlist_editor_assignments
 select (jsonb_populate_record(null::public.setlist_editor_assignments,j.before_row)).*
 from chordmaster_private.team_scope_migration_journal j where j.kind='legacy_assignment' and j.before_row is not null;

alter table public.library_members enable trigger team_member_scope_role;
alter table public.library_members enable trigger team_admin_covers_scopes;
alter table public.team_invites enable trigger team_invite_scope_role;
alter table public.user_project_memberships enable trigger guard_subordinate_project_grants;
alter table public.user_project_memberships enable trigger project_manager_covers_setlists;
alter table public.user_setlist_memberships enable trigger guard_subordinate_setlist_grants;
