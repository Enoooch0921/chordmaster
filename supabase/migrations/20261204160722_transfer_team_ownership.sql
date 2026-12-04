-- Only the two owner RPCs can create a transaction-local, exact identity
-- transition. The raw Data API and older SECURITY DEFINER paths cannot issue it.
create table chordmaster_private.team_identity_change (
  backend_pid integer not null,
  transaction_id bigint not null,
  library_id text not null,
  previous_owner uuid not null,
  next_owner uuid not null,
  previous_name text not null,
  next_name text not null,
  primary key(backend_pid,transaction_id,library_id)
);
alter table chordmaster_private.team_identity_change enable row level security;
revoke all on chordmaster_private.team_identity_change from public,anon,authenticated,service_role;

create unique index library_members_single_owner on public.library_members(library_id) where role='owner';

create function chordmaster_private.confirmed_team_deletion(p_library_id text,p_owner uuid)
returns boolean language sql stable security invoker set search_path='' return false;
revoke all on function chordmaster_private.confirmed_team_deletion(text,uuid) from public,anon,authenticated;

create or replace function public.enforce_library_row_integrity()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    if old.kind='team' and not chordmaster_private.confirmed_team_deletion(old.id,old.owner_user_id) then
      raise exception 'Team libraries cannot be deleted directly' using errcode='42501';
    end if;
    return old;
  end if;
  if new.id is distinct from old.id or new.kind is distinct from old.kind then
    raise exception 'Library id and kind are immutable' using errcode='42501';
  end if;
  if new.owner_user_id is distinct from old.owner_user_id or (old.kind='team' and new.name is distinct from old.name) then
    if old.kind<>'team' or not exists(select 1 from chordmaster_private.team_identity_change pending
      where pending.backend_pid=pg_backend_pid() and pending.transaction_id=txid_current() and pending.library_id=old.id
      and pending.previous_owner=old.owner_user_id and pending.previous_owner=auth.uid() and pending.next_owner=new.owner_user_id
      and pending.previous_name=old.name and pending.next_name=new.name) then
      raise exception 'Use the current team owner settings to change the team identity' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.enforce_library_row_integrity() from public,anon,authenticated;

-- The existing owner invariant checks the destination row. Also guard attempts
-- to move or delete the current team owner's membership at its original ID.
create function chordmaster_private.protect_team_owner_membership()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.libraries l where l.id=old.library_id and l.kind='team' and l.owner_user_id=old.user_id) then
    if tg_op='DELETE' or new.library_id is distinct from old.library_id or new.user_id is distinct from old.user_id then
      raise exception 'Transfer team ownership before removing the owner' using errcode='42501';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function chordmaster_private.protect_team_owner_membership() from public,anon,authenticated;
create trigger protect_team_owner_membership before delete or update of library_id,user_id on public.library_members
for each row when(old.role='owner') execute function chordmaster_private.protect_team_owner_membership();

-- All team role mutations already lock the library row first. The explicit
-- owner membership lock here also serializes with writers relying on that row.
create function chordmaster_private.lock_owned_team(p_library_id text) returns public.libraries
language plpgsql volatile security invoker set search_path='' as $$
declare team public.libraries;
begin
  select l.* into team from public.libraries l join public.library_members m on
    m.library_id=l.id and m.user_id=l.owner_user_id and m.role='owner'
    where l.id=p_library_id and l.kind='team' and l.owner_user_id=auth.uid() for update of l,m;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  return team;
end $$;
revoke all on function chordmaster_private.lock_owned_team(text) from public,anon,authenticated;

create function chordmaster_private.transfer_team_ownership(p_library_id text,p_expected_owner_id uuid,p_new_owner_id uuid)
returns void language plpgsql volatile security definer set search_path='' as $$
declare team public.libraries;
begin
  team:=chordmaster_private.lock_owned_team(p_library_id);
  if team.owner_user_id is distinct from p_expected_owner_id then raise exception 'Team owner changed' using errcode='40001'; end if;
  if p_new_owner_id is null or p_new_owner_id=team.owner_user_id then raise exception 'Choose an existing team administrator' using errcode='22023'; end if;
  perform 1 from public.library_members where library_id=team.id and user_id=p_new_owner_id and role='admin' for update;
  if not found then raise exception 'Choose an existing team administrator' using errcode='22023'; end if;

  insert into chordmaster_private.team_identity_change values(pg_backend_pid(),txid_current(),team.id,team.owner_user_id,p_new_owner_id,team.name,team.name);
  update public.libraries set owner_user_id=p_new_owner_id where id=team.id;
  delete from chordmaster_private.team_identity_change where backend_pid=pg_backend_pid() and transaction_id=txid_current() and library_id=team.id;

  update public.library_members set role='viewer' where library_id=team.id and user_id=team.owner_user_id;
  update public.library_members set role='owner' where library_id=team.id and user_id=p_new_owner_id;
end $$;

create function chordmaster_private.rename_team_library(p_library_id text,p_expected_name text,p_new_name text)
returns void language plpgsql volatile security definer set search_path='' as $$
declare team public.libraries; next_name text:=regexp_replace(p_new_name,'^[[:space:]　]+|[[:space:]　]+$','','g');
begin
  team:=chordmaster_private.lock_owned_team(p_library_id);
  if team.name is distinct from p_expected_name then raise exception 'Team name changed' using errcode='40001'; end if;
  if next_name is null or char_length(next_name) not between 1 and 100 or next_name ~ '[[:cntrl:]]' then
    raise exception 'Invalid team name' using errcode='22023';
  end if;
  if team.name=next_name then return; end if;
  insert into chordmaster_private.team_identity_change values(pg_backend_pid(),txid_current(),team.id,team.owner_user_id,team.owner_user_id,team.name,next_name);
  update public.libraries set name=next_name where id=team.id;
  delete from chordmaster_private.team_identity_change where backend_pid=pg_backend_pid() and transaction_id=txid_current() and library_id=team.id;
end $$;
create function public.transfer_team_ownership(p_library_id text,p_expected_owner_id uuid,p_new_owner_id uuid)
returns void language sql volatile security invoker set search_path=''
return chordmaster_private.transfer_team_ownership(p_library_id,p_expected_owner_id,p_new_owner_id);
create function public.rename_team_library(p_library_id text,p_expected_name text,p_new_name text)
returns void language sql volatile security invoker set search_path=''
return chordmaster_private.rename_team_library(p_library_id,p_expected_name,p_new_name);
revoke all on function public.transfer_team_ownership(text,uuid,uuid),chordmaster_private.transfer_team_ownership(text,uuid,uuid),
 public.rename_team_library(text,text,text),chordmaster_private.rename_team_library(text,text,text) from public,anon;
grant execute on function public.transfer_team_ownership(text,uuid,uuid),chordmaster_private.transfer_team_ownership(text,uuid,uuid),
 public.rename_team_library(text,text,text),chordmaster_private.rename_team_library(text,text,text) to authenticated;
notify pgrst, 'reload schema';
