-- The incumbent owner may replace one specific read-only tester designation
-- with an ordinary, visible administrator membership in the same official team.
create function chordmaster_private.promote_team_tester_to_admin(
  p_library_id text, p_user_id uuid, p_expected_designated_at timestamptz
) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  perform chordmaster_private.lock_owned_team(p_library_id);
  perform chordmaster_private.lock_test_workspace(p_library_id);
  perform 1 from chordmaster_private.team_test_workspaces t
    join public.library_members m on m.library_id=t.library_id and m.user_id=t.user_id and m.role='viewer'
    where t.library_id=p_library_id and t.user_id=p_user_id and t.designated_at=p_expected_designated_at
    for update of t,m;
  if not found then raise exception 'Tester designation changed' using errcode='40001'; end if;

  -- Retirement records the acting owner and withdraws any tester-only directory
  -- consent by FK. Keep both the live membership and the separately owned
  -- workspace; the existing role setter applies the usual administrator rules.
  perform chordmaster_private.retire_team_tester(p_library_id,p_user_id);
  perform public.update_team_member_role(p_library_id,p_user_id,'admin');
end $$;
create function public.promote_team_tester_to_admin(
  p_library_id text, p_user_id uuid, p_expected_designated_at timestamptz
) returns void language sql volatile security invoker set search_path=''
return chordmaster_private.promote_team_tester_to_admin(p_library_id,p_user_id,p_expected_designated_at);

revoke all on function public.promote_team_tester_to_admin(text,uuid,timestamptz),
  chordmaster_private.promote_team_tester_to_admin(text,uuid,timestamptz) from public,anon,service_role;
grant execute on function public.promote_team_tester_to_admin(text,uuid,timestamptz),
  chordmaster_private.promote_team_tester_to_admin(text,uuid,timestamptz) to authenticated;
notify pgrst,'reload schema';
