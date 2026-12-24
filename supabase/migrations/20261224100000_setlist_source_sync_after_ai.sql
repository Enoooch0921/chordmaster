-- PostgREST replays a transaction that fails with SQLSTATE 40001 without a
-- limit, so a business conflict raised with that code never reached the app:
-- the request ran until the gateway timed out and kept a connection busy.
-- PT409 is returned once, as HTTP 409. Real serialization failures are raised
-- by PostgreSQL itself and keep their own code.
do $migration$
declare fn record; definition text;
begin
  for fn in select p.oid,p.oid::regprocedure::text as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','chordmaster_private') and p.prokind='f' and p.prosrc ~* 'errcode\s*=\s*''40001'''
  loop
    definition:=regexp_replace(pg_get_functiondef(fn.oid),'(errcode\s*=\s*)''40001''','\1''PT409''','gi');
    execute definition;
  end loop;

  -- reconcile_setlist_source compares the exact entry, baseline and source
  -- while holding the parent lock, so it may write a setlist that an AI change
  -- has already touched. Mark only this parent, and only after those checks.
  definition:=pg_get_functiondef('public.reconcile_setlist_source(text,text,timestamptz,jsonb,jsonb,jsonb,text,boolean)'::regprocedure);
  if (length(definition)-length(replace(definition,'before_entry:=to_jsonb(entry);','')))/length('before_entry:=to_jsonb(entry);')<>1
    or (length(definition)-length(replace(definition,'return jsonb_build_object(''source''','')))/length('return jsonb_build_object(''source''')<>1
    or definition like '%chordmaster.checked_setlist%' then
    raise exception 'reconcile_setlist_source differs from the expected release';
  end if;
  definition:=replace(definition,'before_entry:=to_jsonb(entry);',
    'before_entry:=to_jsonb(entry);
  perform set_config(''chordmaster.checked_setlist'',parent.id,true);');
  definition:=replace(definition,'return jsonb_build_object(''source''',
    'perform set_config(''chordmaster.checked_setlist'','''',true);
  return jsonb_build_object(''source''');
  execute definition;

  if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','chordmaster_private') and p.prosrc ~* 'errcode\s*=\s*''40001''') then
    raise exception 'A conflict is still reported with a retryable code';
  end if;
end $migration$;
