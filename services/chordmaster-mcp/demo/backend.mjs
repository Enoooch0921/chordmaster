// A disposable local GoTrue/PostgREST adapter for exercising real RLS and RPCs.
// Only the loopback demo and its Vite review app can read these invented identities.
import { createServer } from 'node:http';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { openDisposablePostgres } from '../../../supabase/tests/disposable-postgres.mjs';

const db = await openDisposablePostgres(process.argv[2]);
await db.query("insert into chordmaster_private.mcp_service_config(connection_key) values(decode($1,'hex'))",
  [process.env.MCP_CONNECTION_KEY]);
await db.exec(await readFile(new URL('./seed.sql', import.meta.url), 'utf8'));
const frontend = 'http://127.0.0.1:3417';
const issuer = 'http://localhost:54329';
const mcp = 'http://localhost:3109';
const users = Object.fromEntries(['leader','musician'].map((name,i) => [name, {
  id: '11000000-0000-4000-8000-00000000000' + (i+1), email: name+'@example.invalid',
  role:'authenticated', aud:'authenticated', is_anonymous:false, app_metadata:{provider:'google',providers:['google']},
  user_metadata:{full_name:i === 0 ? '示範主領' : '示範樂手'}, created_at:new Date().toISOString()
}]));
const secret = randomBytes(32);
const sessions = new Map(), refresh = new Map(), browsers = new Map(), codes = new Map();
function newSession(user, sid = randomUUID()) {
  const encode = v=>Buffer.from(JSON.stringify(v)).toString('base64url');
  const exp = Math.floor(Date.now()/1000)+3600;
  const claims = {iss:issuer+'/auth/v1',sub:user.id,role:user.role,aud:user.aud,session_id:sid,exp};
  const body = encode({alg:'HS256',typ:'JWT'})+'.'+encode(claims);
  const access_token = body+'.'+createHmac('sha256',secret).update(body).digest('base64url');
  const refresh_token = randomUUID();
  const token = {access_token, refresh_token, token_type:'bearer', expires_in:3600, expires_at:exp,user};
  sessions.set(access_token,{user,claims});
  refresh.set(refresh_token,{user,sid});
  return token;
}
const body = async req => {
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length>350000) throw new Error('Request too large');
  }
  return data ? JSON.parse(data) : {};
};
const functions = {
  mcp_check_connection:['p_client_id','p_client_name','p_connection_id','p_scopes','p_issued_at','p_mac'],
  mcp_propose:['p_kind','p_payload','p_request_id'], mcp_get_proposal:['p_id'],
  mcp_confirm:['p_id','p_score'], mcp_cancel:['p_id'], mcp_revise_score:['p_id','p_score','p_expected_score'],
  mcp_list_targets:[],mcp_list_connections:[],mcp_list_proposals:[],mcp_revoke_connection:['p_id'],
  save_setlist_checked:['p_library_id','p_id','p_revision','p_header','p_changes','p_removed','p_team_role'],
  delete_setlist_checked:['p_library_id','p_id','p_revision'],
  set_shared_entry_key_checked:['p_entry_id','p_expected','p_key'],
  save_shared_setlist_song_settings:['p_setlist_id','p_entry_id','p_settings'],
  save_shared_setlist_song_settings_checked:['p_setlist_id','p_entry_id','p_settings','p_expected_tempo'],
  get_user_libraries:[],get_library_workspace_delta:['p_library_id','p_known_versions'],
  get_joined_workspace_snapshot:['p_known_version'],get_joined_setlists:[],get_joined_projects:[],
  get_notifications:[],get_my_team_invites:[],get_team_management:['p_library_id'],
  get_setlist_editor_assignments:['p_setlist_id'],sync_song_library_preferences:['p_user_id','p_library_id','p_changes'],
  inspect_team_song_import:['p_team_library_id','p_source_song_ids'],
  import_personal_songs_to_team:['p_team_library_id','p_items'],
};
const fields = {
  mcp_scores:'kind,id,library_id,setlist_id,score,version,section_order,performance_key,capo,order_index',
  mcp_songs:'kind,id,title,original_key,performance_key,key_mode,bpm,time_signature,setlist_id,setlist_name,order_index,archived,composer,lyricist,sections',
  mcp_setlists:'id,name,project,project_id,archived,updated_at,library_id,library_name,library_kind',
  mcp_projects:'id,name,library_id,archived,updated_at,library_name,library_kind',
  mcp_workspace_overview:'kind,id,name,archived,updated_at,library_id,library_name,library_kind,project_id,project_name,project_archived,project_state',
  mcp_library_song_refs:'id,library_id,title,archived',
  libraries:'id,name,kind,owner_user_id,created_at,updated_at',
  songs:'id,library_id,title,content_json,client_legacy_id,archived_at,archived_by,created_by,updated_by,created_at,updated_at',
  setlists:'id,library_id,name,display_mode,show_lyrics,archived,project_id,created_by,updated_by,created_at,updated_at,ai_revision',
  projects:'id,library_id,name,archived,created_by,updated_by,created_at,updated_at',
  setlist_songs:'id,setlist_id,song_id,order_index,override_json,source_baseline',
  setlist_editor_assignments:'setlist_id,user_id',
  user_setlist_capo_overrides:'setlist_song_id,user_id,capo,updated_at',
  personal_score_notes:'id,song_id,owner_id,operation'
};
function selectStatement(table,params) {
  const allowed = new Set(fields[table]?.split(',') || []);
  const column = (name) => {if (!allowed.has(name)) throw new Error('Unknown column'); return name;};
  const wanted = params.get('select') || '*';
  const columns = wanted === '*' ? [...allowed] : wanted.split(',').map(k=>column(k.trim()));
  const order = (params.get('order') || fields[table].split(',')[0]).split(',').map(k=>{
    const [name,direction] = k.split('.');
    if (direction && !['asc','desc'].includes(direction)) throw new Error('Unknown ordering');
    return column(name)+' '+(direction||'asc');
  });
  const filters=[],values=[];
  for (const [key,value] of params) {
    if (['select','order','limit','offset'].includes(key)) continue;
    const split = value.indexOf('.'), op = value.slice(0,split), term = value.slice(split+1);
    if (op==='in' && term.startsWith('(') && term.endsWith(')')) {
      const ids=term.slice(1,-1).split(',').map(id=>id.replace(/^"|"$/g,''));
      values.push(ids);
      filters.push(column(key)+'::text = any($'+values.length+'::text[])');
    } else if (op==='is' && term==='null') {
      filters.push(column(key)+' is null');
    } else {
      if (!['eq','ilike','gt'].includes(op)) throw new Error('Unsupported filter');
      values.push(term);
      filters.push(column(key)+({eq:' = ',ilike:' ilike ',gt:' > '})[op]+'$'+values.length);
    }
  }
  values.push(Number(params.get('limit')||20), Number(params.get('offset')||0));
  return [`select ${columns} from public.${table}` + (filters.length ? ' where '+filters.join(' and '):'')
    + ` order by ${order} limit $${values.length-1} offset $${values.length}`, values];
}
const route = async (req,res) => {
  const url = new URL(req.url,issuer), path = url.pathname, origin = req.headers.origin;
  const json = (status,data) => {res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  const allowedOrigins=[frontend,issuer,mcp];
  if (!['localhost:54329','127.0.0.1:54329'].includes(req.headers.host) || (origin && !allowedOrigins.includes(origin))) return json(403,{message:'Loopback demo only'});
  if (origin) res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Headers','authorization,apikey,x-client-info,content-type,prefer,accept-profile,content-profile,x-supabase-api-version,x-client-platform,x-client-platform-version,x-client-runtime,x-client-runtime-version');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return json(200,{});
  if (path === '/demo/health' || path === '/auth/v1/health') return json(200,{ready:true});
  if (path === '/demo/examples') {
    const examples=await db.query('select id,kind from chordmaster_private.mcp_proposals where user_id=$1 and request_id in ($2,$3,$4)',
      [users.leader.id,...['1','2','3'].map(n=>'01000000-0000-4000-8000-00000000000'+n)]);
    return json(200,Object.fromEntries(examples.rows.map(({id,kind})=>[({edit_setlist:'setlist',import_score:'score',create_setlist:'create'})[kind],id])));
  }
  if (path==='/demo/session') {
    const user=users[url.searchParams.get('as')];
    if (!user?.id) return json(400,{message:'Choose leader or musician'});
    if (!browsers.has(user.id) || browsers.get(user.id).expires_at<=Date.now()/1000) browsers.set(user.id,newSession(user));
    return json(200,browsers.get(user.id));
  }
  if (path === '/auth/v1/authorize') {
    const redirect = new URL(url.searchParams.get('redirect_to')), challenge = url.searchParams.get('code_challenge');
    const trustedCallback = [mcp,frontend].includes(redirect.origin) && redirect.pathname==='/auth/callback';
    if (!trustedCallback || !challenge || url.searchParams.get('code_challenge_method')?.toLowerCase()!=='s256') return json(400,{message:'Invalid demo redirect or challenge'});
    const user=users[url.searchParams.get('as')];
    if (!user?.id) {
      const links=Object.entries(users).map(([id,p])=>{
        const next=new URL(url);next.searchParams.set('as',id);
        return '<p><a href="'+next.pathname+'?'+next.searchParams.toString().replaceAll('&','&amp;')+'">'+p.user_metadata.full_name+'</a></p>';
      }).join('');
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
      return res.end('<!doctype html><html lang="zh-Hant"><meta name="viewport" content="width=device-width"><title>本機 ChordMaster 試用帳號</title><main><h1>選擇試用帳號</h1>'+links+'</main></html>');
    }
    const code=randomUUID(); codes.set(code,{challenge,user,expires:Date.now()+120000});redirect.searchParams.set('code',code);
    res.writeHead(302,{Location:redirect.href,'Cache-Control':'no-store'});return res.end();
  }
  if (path === '/auth/v1/token' && req.method==='POST') {
    const data=await body(req);
    if (url.searchParams.get('grant_type')==='refresh_token') {
      const session=refresh.get(data.refresh_token); if (!session) return json(401,{message:'Expired refresh token'});
      refresh.delete(data.refresh_token); return json(200,newSession(session.user,session.sid));
    }
    const code=codes.get(data.auth_code);
    if (!code || code.expires<Date.now() || createHash('sha256').update(data.code_verifier||'').digest('base64url')!==code.challenge)
      return json(400,{message:'Invalid demo code'});
    codes.delete(data.auth_code);
    return json(200,newSession(code.user));
  }
  const session=sessions.get(req.headers.authorization?.replace(/^Bearer /i,''));
  if (!session || session.claims.exp<=Date.now()/1000) return json(401,{message:'Use a local demo session'});
  if (path==='/auth/v1/user') return json(200,session.user);
  if (path==='/auth/v1/logout') return json(200,{});
  const name=path.split('/').pop();
  const isRPC=path==='/rest/v1/rpc/'+name && Object.hasOwn(functions,name) && req.method==='POST';
  const isRead=path==='/rest/v1/'+name && Object.hasOwn(fields,name) && req.method==='GET';
  const accountMaintenance=path==='/rest/v1/'+name && ['profiles','library_members'].includes(name) && req.method==='POST';
  if (!isRPC && !isRead && !accountMaintenance) return json(404,{message:'Route outside this local MCP rehearsal'});
  const args=isRPC || accountMaintenance ? await body(req):null;
  try {
    const value=await db.transaction(async tx=>{
      await tx.exec('set local role authenticated');
      await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[session.user.id,JSON.stringify(session.claims)]);
      if (accountMaintenance && name==='profiles') {
        await tx.query('insert into public.profiles(id,email,display_name,avatar_url) values($1,$2,$3,$4) on conflict(id) do update set email=excluded.email,display_name=excluded.display_name,avatar_url=excluded.avatar_url',
          [args.id,args.email,args.display_name,args.avatar_url]);
        return null;
      }
      if (accountMaintenance && name==='library_members') {
        const existing=await tx.query("select 1 from public.library_members m join public.libraries l on l.id=m.library_id where l.kind='personal' and l.owner_user_id=auth.uid() and m.user_id=auth.uid() and m.library_id=$1 and m.role='owner'",[args.library_id]);
        if (!existing.rows.length || args.user_id!==session.user.id || args.role!=='owner') throw new Error('Not a seeded personal membership');
        return null;
      }
      if (isRead) {
        const found=(await tx.query(...selectStatement(name,url.searchParams))).rows;
        return req.headers.accept?.includes('vnd.pgrst.object') ? found[0]||null : found;
      }
      const keys=functions[name].filter(k=>Object.hasOwn(args,k));
      const values=keys.map(k=>['p_scopes','p_source_song_ids','p_removed'].includes(k)?args[k]:typeof args[k]==='object'&&args[k]!==null?JSON.stringify(args[k]):args[k]);
      return (await tx.query('select public.'+name+'('+keys.map((k,i)=>k+' => $'+(i+1)).join(',')+') as result',values)).rows[0].result;
    });
    return json(200,value);
  } catch (err) {return json(400,{code:err.code||'22023',message:err.message});}
};
createServer((req,res)=>route(req,res).catch(()=>{res.writeHead(400);res.end();})).listen(54329,'127.0.0.1');
