import assert from 'node:assert/strict';
import test from 'node:test';
import { createGateway } from './worker.mjs';

const publicOrigin = 'https://chordmaster-mcp.test-account.workers.dev';
const env = {
  PUBLIC_ORIGIN: publicOrigin,
  MCP_UPSTREAM_ORIGIN: 'https://mcp-origin.example.test',
  AUTH_UPSTREAM_ORIGIN: 'https://auth-origin.example.test',
  REST_UPSTREAM_ORIGIN: 'https://rest-origin.example.test',
  PRIVATE_ORIGIN_HOSTS: 'private-nas.example.test',
  ORIGIN_VERIFICATION_KEY: 'test-secret-not-for-deployment-0123456789',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
};
const redirect = location => new Response(null, { status: 302, headers: { Location: location } });
const request = (path, options) => new Request(new URL(path, publicOrigin), options);
const providerLink = redirectTo => '/auth/v1/authorize?' + new URLSearchParams({
  provider: 'google', redirect_to: redirectTo, code_challenge: 'a'.repeat(43), code_challenge_method: 's256',
});

test('discovery and dedicated Google PKCE flow allow a registered localhost client callback', async () => {
  const clientCallback = 'http://127.0.0.1:9218/callback';
  const workerCallback = publicOrigin + '/auth/callback?state=local-test';
  const google = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    redirect_uri: publicOrigin + '/auth/v1/callback',
  });
  const requests = [];
  const gateway = createGateway(async (url, options) => {
    requests.push([url.origin, url.pathname]);
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers.get('X-ChordMaster-Origin-Key'), env.ORIGIN_VERIFICATION_KEY);
    assert.equal(options.headers.get('X-Forwarded-Host'), new URL(publicOrigin).host);
    switch (url.pathname) {
      case '/.well-known/oauth-protected-resource/mcp':
        return Response.json({ resource: publicOrigin + '/mcp', authorization_servers: [publicOrigin] });
      case '/.well-known/oauth-authorization-server':
        return Response.json({ issuer: publicOrigin, authorization_endpoint: publicOrigin + '/authorize' });
      case '/authorize':
        assert.equal(url.searchParams.get('redirect_uri'), clientCallback);
        return redirect(env.MCP_UPSTREAM_ORIGIN + '/consent?txn_id=local-test');
      case '/consent': {
        assert.equal(await new Response(options.body).text(), 'action=approve');
        const headers = new Headers({ Location: publicOrigin + providerLink(workerCallback) });
        headers.append('Set-Cookie', 'oauth=state; Path=/auth/callback; Domain=mcp-origin.example.test; HttpOnly; SameSite=Lax; Secure');
        headers.append('Set-Cookie', 'csrf=csrf; Path=/; SameSite=Strict');
        return new Response(null, { status: 303, headers });
      }
      case '/auth/v1/authorize':
        assert.equal(url.searchParams.get('redirect_to'), workerCallback);
        return redirect(google);
      case '/auth/v1/callback':
        return redirect(workerCallback + '&code=provider-code');
      case '/auth/callback':
        assert.equal(options.headers.get('cookie'), 'oauth=state');
        return redirect(clientCallback + '?iss=' + encodeURIComponent(publicOrigin) + '&code=mcp-code');
      case '/token':
        assert.equal(await new Response(options.body).text(), 'code=mcp-code');
        return Response.json({ access_token: 'test-mcp-token' });
      default:
        assert.fail('Unexpected path ' + url.pathname);
    }
  });

  const send = (path, options) => gateway.fetch(request(path, options), env);
  assert.equal((await (await send('/.well-known/oauth-protected-resource/mcp')).json()).resource, publicOrigin + '/mcp');
  assert.equal((await (await send('/.well-known/oauth-authorization-server')).json()).issuer, publicOrigin);
  const authorize = await send('/authorize?redirect_uri=' + encodeURIComponent(clientCallback));
  assert.equal(authorize.headers.get('location'), publicOrigin + '/consent?txn_id=local-test');
  const consent = await send(authorize.headers.get('location'), { method: 'POST', body: 'action=approve' });
  assert.equal(consent.status, 303);
  assert.deepEqual(consent.headers.getSetCookie(), [
    'oauth=state; Path=/auth/callback; HttpOnly; SameSite=Lax; Secure',
    'csrf=csrf; Path=/; SameSite=Strict; Secure',
  ]);
  assert.equal((await send(consent.headers.get('location'))).headers.get('location'), google);
  const callback = await send('/auth/v1/callback?code=google-code&state=google-state');
  const client = await send(callback.headers.get('location'), { headers: { cookie: 'oauth=state' } });
  assert.equal(new URL(client.headers.get('location')).origin, 'http://127.0.0.1:9218');
  const token = await send('/token', { method: 'POST', body: 'code=mcp-code' });
  assert.deepEqual(await token.json(), { access_token: 'test-mcp-token' });
  assert.deepEqual(requests.filter(([, path]) => path.startsWith('/auth/v1')), [
    [env.AUTH_UPSTREAM_ORIGIN, '/auth/v1/authorize'], [env.AUTH_UPSTREAM_ORIGIN, '/auth/v1/callback'],
  ]);
});

test('forwards registered MCP client callbacks with the OAuth response intact', async () => {
  const clients = [
    'claude://claude.ai/mcp-auth-callback/sdk',
    'https://claude.ai/api/mcp/auth_callback',
    'https://claude.com/api/mcp/auth_callback',
    'https://chatgpt.com/connector/oauth/return',
    'codex://oauth/callback',
    'http://localhost:1455/callback',
    'https://client.example.test/oauth/callback',
    'com.example.client:/oauth/callback',
  ];
  for (const client of clients) {
    for (const result of ['code=test%2Bcode', 'error=access_denied']) {
      const target = client + '?' + result + '&state=test%2Fstate&iss=' + encodeURIComponent(publicOrigin);
      const gateway = createGateway(async () => redirect(target));
      const response = await gateway.fetch(request('/auth/callback?code=google-code&state=txn'), env);
      assert.equal(response.status, 302, client);
      assert.equal(response.headers.get('location'), target);
    }
  }
});

test('limits Claude deep links to the desktop MCP callback and keeps other redirect checks', async () => {
  const callback = 'claude://claude.ai/mcp-auth-callback/sdk';
  for (const target of [
    'claude://other.example.test/mcp-auth-callback/sdk',
    'claude://claude.ai:443/mcp-auth-callback/sdk',
    'claude://user@claude.ai/mcp-auth-callback/sdk',
    'claude://claude.ai/settings',
    callback + '/extra',
    callback + '#access_token=token',
    callback + '?access_token=token',
    callback + '?state=private-nas.example.test',
    'unknown://callback',
    'http://client.example.test/callback',
  ]) {
    const gateway = createGateway(async () => redirect(target));
    const response = await gateway.fetch(request('/auth/callback?code=google-code&state=txn'), env);
    assert.equal(response.status, 502, target);
    assert.equal(response.headers.get('location'), null);
    assert.deepEqual(await response.json(), { error: 'invalid_upstream_redirect' });
  }
  const gateway = createGateway(async () => redirect(callback + '?code=test&state=txn'));
  for (const path of ['/auth/v1/callback?code=code&state=txn', '/mcp']) {
    assert.equal((await gateway.fetch(request(path), env)).status, 502);
  }
});

test('neutral review serves its SPA routes and uses private bindings for Auth and review RPCs', async () => {
  const assets = [];
  const gateway = createGateway(async (url, options) => {
    assert.equal(options.headers.get('apikey'), env.SUPABASE_PUBLISHABLE_KEY);
    assert.equal(options.headers.get('x-backend'), null);
    if (url.pathname === '/rest/v1/rpc/mcp_confirm') {
      assert.equal(url.origin, env.REST_UPSTREAM_ORIGIN);
      assert.equal(options.headers.get('authorization'), 'Bearer user-jwt');
      assert.equal(options.headers.get('X-ChordMaster-Origin-Key'), env.ORIGIN_VERIFICATION_KEY);
      assert.deepEqual(JSON.parse(await new Response(options.body).text()), { p_id: 'draft' });
      return Response.json({ status: 'confirmed' });
    }
    if (url.pathname === '/auth/v1/token') {
      assert.equal(url.origin, env.AUTH_UPSTREAM_ORIGIN);
      assert.equal(options.headers.get('authorization'), 'Bearer ' + env.SUPABASE_PUBLISHABLE_KEY);
      assert.equal(options.headers.get('mcp-method'), null);
      assert.equal(options.headers.get('mcp-protocol-version'), null);
      return Response.json({ access_token: 'review-jwt', provider_token: 'private-provider', provider_refresh_token: 'private-refresh' });
    }
    assert.equal(url.pathname, '/auth/v1/callback');
    return redirect(publicOrigin + '/ai/callback?flow_id=flow&code=review-code');
  });
  const settings = { ...env, ASSETS: { fetch: async req => {
    assets.push(new URL(req.url).pathname);
    return new Response('review asset');
  } } };
  for (const path of ['/ai', '/ai/callback?code=review-code', '/ai/review/afc3a068-d158-45ad-9b49-e580955502ab', '/assets/index-Xxw9.css']) {
    assert.equal(await (await gateway.fetch(request(path), settings)).text(), 'review asset');
  }
  assert.deepEqual(assets, ['/index.html', '/index.html', '/index.html', '/assets/index-Xxw9.css']);
  assert.equal((await gateway.fetch(request('/ai/review/invalid'), settings)).status, 404);
  assert.equal((await gateway.fetch(request('/auth/v1/callback?code=code&state=state'), settings)).headers.get('location'),
    publicOrigin + '/ai/callback?flow_id=flow&code=review-code');
  assert.deepEqual(await (await gateway.fetch(request('/auth/v1/token?grant_type=pkce', {
    method: 'POST', headers: { authorization: 'Bearer sb_publishable_chordmaster_gateway',
      'Mcp-Method': 'tools/list', 'Mcp-Protocol-Version': '2026-07-28' }, body: '{"auth_code":"code"}',
  }), settings)).json(), { access_token: 'review-jwt' });
  assert.deepEqual(await (await gateway.fetch(request('/rest/v1/rpc/mcp_confirm', {
    method: 'POST', headers: { apikey: 'browser-override', authorization: 'Bearer user-jwt', 'x-backend': 'spoofed',
      'X-ChordMaster-Origin-Key': 'spoofed' }, body: JSON.stringify({ p_id: 'draft' }),
  }), settings)).json(), { status: 'confirmed' });
});

test('denies unsupported routes and unsafe OAuth requests before contacting an upstream', async () => {
  let calls = 0;
  const gateway = createGateway(() => { calls += 1; return new Response(); });
  const invalid = [
    ['/auth/v1/admin/users', undefined, 404],
    ['/rest/v1/songs', undefined, 404],
    ['/rest/v1/rpc/mcp_check_connection', { method: 'POST' }, 404],
    ['/rest/v1/rpc/mcp_list_connections', undefined, 405],
    ['/mcp', { method: 'PATCH' }, 405],
    ['/auth/v1/authorize?provider=google', undefined, 400],
    [providerLink('https://external.example.test/ai/callback'), undefined, 400],
    [providerLink(publicOrigin + '/auth/callback'), undefined, 400],
    [providerLink(publicOrigin + '/ai/callback') + '&provider=github', undefined, 400],
    [providerLink(publicOrigin + '/ai/callback') + '&scopes=admin', undefined, 400],
    [providerLink(publicOrigin + '/ai/callback').replace('s256', 'plain'), undefined, 400],
    ['/auth/v1/callback?code=code&state=state&redirect_to=https://example.test', undefined, 400],
    ['/auth/v1/token?grant_type=password', { method: 'POST' }, 400],
    ['https://unexpected.example.test/mcp', undefined, 404],
  ];
  for (const [path, options, status] of invalid) {
    assert.equal((await gateway.fetch(request(path, options), env)).status, status, path);
  }
  assert.equal(calls, 0);
});

test('preserves MCP 2.0 routing headers and the matching JSON-RPC request body', async () => {
  const version = '2026-07-28';
  const meta = {
    'io.modelcontextprotocol/protocolVersion': version,
    'io.modelcontextprotocol/clientCapabilities': {},
  };
  const operations = [
    ['server/discover', {}],
    ['tools/list', {}],
    ['tools/call', { name: 'list_setlists', arguments: { limit: 1 } }],
  ];

  for (const [method, params] of operations) {
    const body = { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: meta } };
    const gateway = createGateway(async (url, options) => {
      assert.equal(url.origin, env.MCP_UPSTREAM_ORIGIN);
      assert.equal(url.pathname, '/mcp');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers.get('authorization'), 'Bearer test-client-token');
      assert.equal(options.headers.get('mcp-protocol-version'), version);
      assert.equal(options.headers.get('mcp-method'), method);
      assert.equal(options.headers.get('mcp-name'), params.name ?? null);
      assert.equal(options.headers.get('mcp-unknown'), null);
      assert.deepEqual(await new Response(options.body).json(), body);
      return Response.json({ jsonrpc: '2.0', id: 1, result: {} });
    });
    const headers = new Headers({
      Authorization: 'Bearer test-client-token',
      'Content-Type': 'application/json',
      'Mcp-Protocol-Version': version,
      'Mcp-Method': method,
      'Mcp-Unknown': 'ignore',
    });
    if (params.name) headers.set('Mcp-Name', params.name);
    const response = await gateway.fetch(request('/mcp', { method: 'POST', headers, body: JSON.stringify(body) }), env);
    assert.equal(response.status, 200, method);
    assert.deepEqual(await response.json(), { jsonrpc: '2.0', id: 1, result: {} });
  }
});

test('passes SSE without buffering and preserves the bearer challenge', { timeout: 2500 }, async () => {
  let controller;
  const stream = new ReadableStream({ start(next) { controller = next; } });
  const gateway = createGateway(async (_, options) => options.headers.get('authorization') ?
    new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Mcp-Session-Id': 'local-session' } }) :
    Response.json({ error: 'invalid_token' }, { status: 401, headers: {
      'WWW-Authenticate': 'Bearer resource_metadata="' + publicOrigin + '/.well-known/oauth-protected-resource/mcp"',
    } }));
  const unauthorized = await gateway.fetch(request('/mcp'), env);
  assert.equal(unauthorized.status, 401);
  assert.match(unauthorized.headers.get('www-authenticate'), /workers\.dev/);
  const response = await gateway.fetch(request('/mcp', { headers: { authorization: 'Bearer token' } }), env);
  assert.equal(response.headers.get('content-type'), 'text/event-stream');
  assert.equal(response.headers.get('mcp-session-id'), 'local-session');
  assert.match(response.headers.get('cache-control'), /no-store/);
  const reader = response.body.getReader();
  controller.enqueue(new TextEncoder().encode('data: {"jsonrpc":"2.0"}\n\n'));
  assert.match(new TextDecoder().decode((await reader.read()).value), /jsonrpc/);
  controller.close();
  assert.equal((await reader.read()).done, true);
});

test('contains malformed redirects and private origin details in upstream errors and discovery', async () => {
  const cases = [
    [providerLink(publicOrigin + '/ai/callback'), redirect('https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=' +
      encodeURIComponent(env.AUTH_UPSTREAM_ORIGIN + '/auth/v1/callback')), 502],
    ['/auth/v1/callback?code=code&state=state', redirect('https://private-nas.example.test/auth/callback?code=code'), 502],
    ['/auth/v1/callback?code=code&state=state', redirect(publicOrigin + '/ai/callback#access_token=token'), 502],
    ['/auth/callback?code=code&state=state', redirect('https://client.example.test/callback?error=' +
      encodeURIComponent('https://private-nas%2eexample%2etest')), 502],
    ['/authorize', redirect(env.MCP_UPSTREAM_ORIGIN + '//attacker.example.test/authorize'), 502],
    ['/auth/callback?code=code&state=state', redirect('javascript:alert(1)'), 502],
    ['/.well-known/oauth-protected-resource/mcp', Response.json({ resource: env.MCP_UPSTREAM_ORIGIN + '/mcp' }), 502],
    ['/authorize', Response.json({ location: 'https://private-nas.example.test' }, { status: 500 }), 500],
  ];
  for (const [path, upstream, status] of cases) {
    const response = await createGateway(async () => upstream).fetch(request(path), env);
    assert.equal(response.status, status, path);
    assert.equal(response.headers.get('location'), null, path);
    assert.doesNotMatch(await response.text(), /example\.test/i, path);
  }
});
