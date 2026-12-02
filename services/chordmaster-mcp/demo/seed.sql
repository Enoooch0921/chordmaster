insert into auth.users(id,email) values
 ('11000000-0000-4000-8000-000000000001','leader@example.invalid'),
 ('11000000-0000-4000-8000-000000000002','musician@example.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
 ('demo-team','練習團隊','team','11000000-0000-4000-8000-000000000001'),
 ('demo-personal','主領的個人曲庫','personal','11000000-0000-4000-8000-000000000001'),
 ('demo-musician','樂手的個人曲庫','personal','11000000-0000-4000-8000-000000000002');
insert into public.library_members(library_id,user_id,role) values
 ('demo-team','11000000-0000-4000-8000-000000000001','owner'),
 ('demo-team','11000000-0000-4000-8000-000000000002','viewer'),
 ('demo-personal','11000000-0000-4000-8000-000000000001','owner'),
 ('demo-musician','11000000-0000-4000-8000-000000000002','owner') on conflict do nothing;
insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
select s.id,'demo-team',s.title,jsonb_build_object('title',s.title,'originalKey',s.key,'currentKey',s.key,
 'tempo',s.bpm,'timeSignature','4/4','sections',jsonb_build_array(jsonb_build_object('title','主歌',
 'bars',jsonb_build_array(jsonb_build_object('chords',jsonb_build_array(s.key)))))),
 '11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001'
from (values ('dawn','晨光','C',96),('grace','恩典','A',84),('peace','安靜等候','D',68)) s(id,title,key,bpm);
insert into public.setlists(id,library_id,name,display_mode,created_by,updated_by)
values ('sunday','demo-team','主日早堂','chord-fixed-key','11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001');
insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json) values
 ('opening','sunday','grace',0,'{}'),('middle','sunday','dawn',1,'{}'),('prayer','sunday','peace',2,'{}'),('closing','sunday','grace',3,'{}');
