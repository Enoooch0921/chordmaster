-- Two accounts share one song, then a bundle containing the same song.
begin;

create function pg_temp.check_value(ok boolean, reason text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Failed: %', reason; end if;
end; $$;

insert into auth.users(id,email) values
  ('10000000-0000-4000-8000-000000000001','song-owner@example.invalid'),
  ('10000000-0000-4000-8000-000000000002','song-recipient@example.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
  ('sender-library','Sender','personal','10000000-0000-4000-8000-000000000001');
insert into public.library_members(library_id,user_id,role) values
  ('sender-library','10000000-0000-4000-8000-000000000001','owner') on conflict do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
  ('song-a','sender-library','Song A','{"sections":[{"title":"Verse","bars":[{"chords":["Am","F"]}]}],"lyricsDoc":{"chinese":"歌詞"},"currentKey":"C"}',auth.uid(),auth.uid()),
  ('song-b','sender-library','Song B','{"sections":[]}',auth.uid(),auth.uid()),
  ('private-song','sender-library','Unshared song','{"sections":[]}',auth.uid(),auth.uid());
insert into public.share_links(resource_type,resource_id,token,created_by) values
  ('song','song-a','single-song-link',auth.uid());

-- The Edge Function uses service_role to store the authorized bundle and its link.
reset role;
insert into public.song_share_bundles(id,library_id,created_by) values ('bundle','sender-library',auth.uid());
insert into public.song_share_bundle_items(bundle_id,song_id,order_index) values ('bundle','song-b',0),('bundle','song-a',1);
insert into public.share_links(resource_type,resource_id,token,created_by) values ('song_bundle','bundle','multi-song-link',auth.uid());

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.check_value(public.inspect_shared_song_import('single-song-link') @> '{"conflictCount":0}', 'first import has no conflict');
select pg_temp.check_value(public.import_shared_songs('single-song-link') @> '{"createdCount":1}', 'single-song import');
select pg_temp.check_value((
  select count(*) = 1 from public.songs
  where library_id = (select id from public.libraries where owner_user_id=auth.uid() and kind='personal')
    and id <> 'song-a' and content_json#>'{sections,0,bars,0,chords}' = '["Am","F"]'
    and content_json#>>'{lyricsDoc,chinese}' = '歌詞' and content_json->>'currentKey' = 'C'
), 'recipient owns an independent copy of the complete chart');
select pg_temp.check_value((
  select inspection->>'conflictCount' = '1' and inspection#>>'{songs,0,sourceSongId}' = 'song-b'
    and inspection#>>'{songs,1,sourceSongId}' = 'song-a' and inspection#>>'{songs,1,existingSongId}' is not null
  from (select public.inspect_shared_song_import('multi-song-link') as inspection) inspected
), 'bundle order and cross-link duplicate detection');
select pg_temp.check_value(public.import_shared_songs('multi-song-link','duplicate','{"song-a":"overwrite"}')
  @> '{"createdCount":1,"overwrittenCount":1,"duplicatedCount":0}', 'mixed first import and overwrite in one transaction');
select pg_temp.check_value((select count(*) from public.songs) = 2
  and not exists(select 1 from public.setlists), 'only the two selected songs enter the personal library');
select pg_temp.check_value(public.import_shared_songs('single-song-link','duplicate')
  @> '{"duplicatedCount":1}', 'recipient can explicitly keep another copy');

rollback;
