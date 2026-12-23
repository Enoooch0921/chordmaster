const authRoutes = new Map([
  ['/auth/v1/authorize', ['GET']],
  ['/auth/v1/callback', ['GET']],
  ['/auth/v1/token', ['POST']],
  ['/auth/v1/user', ['GET']],
  ['/auth/v1/logout', ['POST']],
]);
const mcpRoutes = new Map([
  ['/mcp', ['GET', 'POST', 'DELETE', 'OPTIONS']],
  ['/.well-known/oauth-authorization-server', ['GET', 'OPTIONS']],
  ['/.well-known/oauth-protected-resource/mcp', ['GET', 'OPTIONS']],
  ['/authorize', ['GET', 'POST']],
  ['/register', ['POST', 'OPTIONS']],
  ['/consent', ['GET', 'POST']],
  ['/token', ['POST', 'OPTIONS']],
  ['/auth/callback', ['GET']],
]);
const reviewRoutes = new Set([
  'mcp_list_connections', 'mcp_revoke_connection', 'mcp_list_proposals', 'mcp_get_proposal',
  'mcp_cancel', 'mcp_revise_score', 'mcp_confirm', 'mcp_list_targets',
]);
const requestHeaders = [
  'accept', 'accept-language', 'authorization', 'content-type', 'cookie',
  'origin', 'user-agent', 'x-client-info', 'x-supabase-api-version',
  'access-control-request-method', 'access-control-request-headers',
];
const mcpRequestHeaders = [
  ...requestHeaders, 'last-event-id', 'mcp-protocol-version', 'mcp-session-id', 'mcp-method', 'mcp-name',
];
const responseHeaders = [
  'allow', 'content-type', 'mcp-protocol-version', 'mcp-session-id', 'retry-after', 'vary', 'www-authenticate',
  'access-control-allow-origin', 'access-control-allow-methods', 'access-control-allow-headers',
  'access-control-expose-headers', 'access-control-allow-credentials', 'x-sb-error-code', 'x-supabase-api-version',
];
const publicPlaceholder = 'sb_publishable_chordmaster_gateway';
const googleOrigin = 'https://accounts.google.com';
const authorizeParameters = new Set(['provider', 'redirect_to', 'code_challenge', 'code_challenge_method', 'prompt']);
const tokenParameters = ['access_token', 'refresh_token', 'provider_token', 'provider_refresh_token'];
const reviewPath = /^\/ai\/review\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

function httpsOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Expected an HTTPS origin');
  }
  return url;
}

function configuration(env) {
  const publicUrl = httpsOrigin(env.PUBLIC_ORIGIN);
  const mcp = httpsOrigin(env.MCP_UPSTREAM_ORIGIN);
  const auth = httpsOrigin(env.AUTH_UPSTREAM_ORIGIN);
  const rest = httpsOrigin(env.REST_UPSTREAM_ORIGIN || env.MCP_UPSTREAM_ORIGIN);
  if ([mcp, auth, rest].some(url => url.hostname === publicUrl.hostname)
      || typeof env.ORIGIN_VERIFICATION_KEY !== 'string' || env.ORIGIN_VERIFICATION_KEY.length < 32
      || !env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY === publicPlaceholder) {
    throw new Error('Invalid gateway bindings');
  }
  const privateHosts = [...new Set([mcp.hostname, auth.hostname, rest.hostname,
    ...(env.PRIVATE_ORIGIN_HOSTS || '').toLowerCase().split(',').map(host => host.trim()).filter(Boolean)])];
  return { publicUrl, mcp, auth, rest, privateHosts };
}

function errorResponse(status, error, extraHeaders = {}) {
  return Response.json({ error }, { status, headers: {
    'Cache-Control': 'no-store, private', 'Referrer-Policy': 'no-referrer', ...extraHeaders,
  } });
}

function includesPrivateHost(value, hosts) {
  let decoded = value;
  for (let i = 0; i < 3; i++) {
    if (hosts.some(host => decoded.toLowerCase().includes(host))) return true;
    const next = decoded.replace(/%([a-f0-9]{2})/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
    if (next === decoded) return false;
    decoded = next;
  }
  return hosts.some(host => decoded.toLowerCase().includes(host));
}

function onlyParameter(params, name) {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : null;
}

function validAuthQuery(url, publicUrl) {
  const params = url.searchParams;
  switch (url.pathname) {
    case '/auth/v1/authorize': {
      if ([...params.keys()].some(name => !authorizeParameters.has(name)) || onlyParameter(params, 'provider') !== 'google'
          || (params.has('prompt') && onlyParameter(params, 'prompt') !== 'select_account')) return false;
      let callback;
      try { callback = new URL(onlyParameter(params, 'redirect_to')); } catch { return false; }
      if (callback.origin !== publicUrl.origin || callback.username || callback.password || callback.hash) return false;
      if (callback.pathname === '/auth/callback' && !onlyParameter(callback.searchParams, 'state')) return false;
      return (callback.pathname === '/auth/callback' || callback.pathname === '/ai/callback')
        && /^[A-Za-z0-9_-]{43,128}$/.test(onlyParameter(params, 'code_challenge') || '')
        && onlyParameter(params, 'code_challenge_method')?.toLowerCase() === 's256';
    }
    case '/auth/v1/callback':
      return Boolean(onlyParameter(params, 'state') && (onlyParameter(params, 'code') || onlyParameter(params, 'error')))
        && !params.has('redirect_to');
    case '/auth/v1/token':
      return ['pkce', 'refresh_token'].includes(onlyParameter(params, 'grant_type'));
    case '/auth/v1/logout':
      return !params.has('scope') || ['local', 'global', 'others'].includes(onlyParameter(params, 'scope'));
    default:
      return true;
  }
}

function routeRequest(url) {
  if (mcpRoutes.has(url.pathname)) return { kind: 'mcp', methods: mcpRoutes.get(url.pathname) };
  if (authRoutes.has(url.pathname)) return { kind: 'auth', methods: authRoutes.get(url.pathname) };
  if (url.pathname.startsWith('/rest/v1/rpc/') && reviewRoutes.has(url.pathname.slice('/rest/v1/rpc/'.length))) {
    return { kind: 'rest', methods: ['POST'] };
  }
  if (['/ai', '/ai/', '/ai/callback'].includes(url.pathname) || reviewPath.test(url.pathname)) {
    return { kind: 'asset', pathname: '/index.html', methods: ['GET', 'HEAD'] };
  }
  if (/^\/assets\/[\w.-]+$/.test(url.pathname) || ['/favicon.svg', '/favicon.ico'].includes(url.pathname)) {
    return { kind: 'asset', pathname: url.pathname, methods: ['GET', 'HEAD'] };
  }
  return null;
}

function copyHeaders(source, names) {
  const result = new Headers();
  for (const name of names) {
    const value = source.get(name);
    if (value !== null) result.set(name, value);
  }
  return result;
}

function clientRedirect(url) {
  // Claude Code in the desktop app returns to this specific native route.
  if (url.protocol === 'claude:') {
    return url.host === 'claude.ai' && url.pathname === '/mcp-auth-callback/sdk' && !url.hash
      && !tokenParameters.some(name => url.searchParams.has(name));
  }
  return url.protocol === 'https:'
    || (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname.endsWith('.localhost')
      || /^127(?:\.\d{1,3}){3}$/.test(url.hostname) || url.hostname === '[::1]'))
    || /^([a-z][a-z0-9-]*\.)+[a-z][a-z0-9-]*:$/i.test(url.protocol)
    || url.protocol === 'codex:';
}

function safeLocation(value, url, kind, upstream, config) {
  if (kind === 'rest') return null;
  const { publicUrl, privateHosts } = config;
  let location;
  try { location = new URL(value, upstream); } catch { return null; }
  if (location.username || location.password) return null;

  if (location.origin === upstream.origin) {
    // Reverse proxies may supply an internal origin for a local relative hop.
    const redirected = new URL(publicUrl);
    redirected.pathname = location.pathname;
    redirected.search = location.search;
    redirected.hash = location.hash;
    location = redirected;
  }
  if (includesPrivateHost(location.href, privateHosts)) return null;

  if (kind === 'auth') {
    if (url.pathname === '/auth/v1/authorize' && location.origin === googleOrigin
        && ['/o/oauth2/auth', '/o/oauth2/v2/auth'].includes(location.pathname)
        && onlyParameter(location.searchParams, 'redirect_uri') === `${publicUrl.origin}/auth/v1/callback`) {
      return location.href;
    }
    if (url.pathname === '/auth/v1/callback' && location.origin === publicUrl.origin
        && ['/auth/callback', '/ai/callback'].includes(location.pathname)) {
      const fragment = new URLSearchParams(location.hash.slice(1));
      if (!tokenParameters.some(name => location.searchParams.has(name) || fragment.has(name))) return location.href;
    }
    return null;
  }

  if (!['/authorize', '/consent', '/auth/callback'].includes(url.pathname)) return null;
  if (location.origin === publicUrl.origin) {
    return ['/authorize', '/consent', '/auth/v1/authorize'].includes(location.pathname) ? location.href : null;
  }
  // FastMCP validates the OAuth client's registered redirect and PKCE state.
  return clientRedirect(location) ? location.href : null;
}

function responseCookies(headers, source, privateHosts) {
  const cookies = source.getSetCookie?.() ?? source.getAll?.('Set-Cookie') ?? [];
  for (const cookie of cookies) {
    const hostOnly = cookie.replace(/;\s*domain=[^;]*/gi, '');
    if (!includesPrivateHost(hostOnly, privateHosts)) {
      headers.append('Set-Cookie', /;\s*Secure(?:;|$)/i.test(hostOnly) ? hostOnly : `${hostOnly}; Secure`);
    }
  }
}

export function createGateway(fetchUpstream = fetch) {
  return {
    async fetch(request, env) {
      try {
        const config = configuration(env);
        const { publicUrl, privateHosts } = config;
        const url = new URL(request.url);
        if (url.origin !== publicUrl.origin) return errorResponse(404, 'not_found');
        if (url.pathname === '/' && ['GET', 'HEAD'].includes(request.method)) {
          return new Response(null, { status: 302, headers: { Location: `${publicUrl.origin}/ai`, 'Cache-Control': 'no-store' } });
        }
        const route = routeRequest(url);
        if (!route) return errorResponse(404, 'not_found');
        if (!route.methods.includes(request.method)) return errorResponse(405, 'method_not_allowed', { Allow: route.methods.join(', ') });
        if (route.kind === 'asset') {
          const asset = await env.ASSETS.fetch(new Request(new URL(route.pathname, publicUrl), { method: request.method }));
          if (route.pathname !== '/index.html') return asset;
          const headers = new Headers(asset.headers);
          headers.set('Cache-Control', 'no-store');
          headers.set('Referrer-Policy', 'no-referrer');
          return new Response(asset.body, { status: asset.status, headers });
        }
        if (route.kind === 'auth' && !validAuthQuery(url, publicUrl)) return errorResponse(400, 'invalid_request');

        const upstream = config[route.kind];
        const headers = copyHeaders(request.headers, url.pathname === '/mcp' ? mcpRequestHeaders : requestHeaders);
        headers.set('X-ChordMaster-Origin-Key', env.ORIGIN_VERIFICATION_KEY);
        headers.set('X-Forwarded-Host', publicUrl.host);
        headers.set('X-Forwarded-Proto', 'https');
        headers.set('Accept-Encoding', 'identity');
        if (route.kind !== 'mcp') {
          headers.set('apikey', env.SUPABASE_PUBLISHABLE_KEY);
          if (headers.get('authorization') === `Bearer ${publicPlaceholder}`) {
            headers.set('authorization', `Bearer ${env.SUPABASE_PUBLISHABLE_KEY}`);
          }
        }

        const upstreamResponse = await fetchUpstream(new URL(url.pathname + url.search, upstream), {
          method: request.method, headers, body: request.body, duplex: 'half', redirect: 'manual', cache: 'no-store',
        });
        if (upstreamResponse.status >= 500) return errorResponse(upstreamResponse.status, 'gateway_unavailable');
        const outbound = copyHeaders(upstreamResponse.headers, responseHeaders);
        outbound.set('Cache-Control', 'no-store, private');
        outbound.set('Referrer-Policy', 'no-referrer');
        for (const [name, value] of outbound) {
          if (!includesPrivateHost(value, privateHosts)) continue;
          outbound.delete(name);
          if (name === 'www-authenticate' && route.kind === 'mcp') {
            outbound.set(name, `Bearer resource_metadata="${publicUrl.origin}/.well-known/oauth-protected-resource/mcp"`);
          }
        }
        const redirect = upstreamResponse.headers.get('Location');
        if (redirect !== null) {
          const location = safeLocation(redirect, url, route.kind, upstream, config);
          if (!location) return errorResponse(502, 'invalid_upstream_redirect');
          outbound.set('Location', location);
        }
        if (route.kind !== 'rest') responseCookies(outbound, upstreamResponse.headers, privateHosts);

        // MCP responses may be SSE. Forward the body without buffering it.
        if (url.pathname === '/mcp' && upstreamResponse.ok) {
          if (upstreamResponse.headers.has('content-encoding')) {
            outbound.set('content-encoding', upstreamResponse.headers.get('content-encoding'));
          }
          return new Response(upstreamResponse.body, { status: upstreamResponse.status, headers: outbound });
        }
        // Discovery, HTML, redirects, review RPCs and Auth are bounded responses.
        // Filter private endpoint names before relaying a body outside the NAS.
        let body = upstreamResponse.body === null ? null : await upstreamResponse.text();
        if (url.pathname === '/auth/v1/token' && upstreamResponse.ok && body !== null) {
          const session = JSON.parse(body);
          delete session.provider_token;
          delete session.provider_refresh_token;
          body = JSON.stringify(session);
        }
        if (body !== null && includesPrivateHost(body, privateHosts)) {
          return errorResponse(upstreamResponse.ok ? 502 : upstreamResponse.status, 'invalid_upstream_response',
            outbound.has('www-authenticate') ? { 'WWW-Authenticate': outbound.get('www-authenticate') } : {});
        }
        return new Response(body, { status: upstreamResponse.status, headers: outbound });
      } catch {
        return errorResponse(502, 'gateway_unavailable');
      }
    },
  };
}

export default createGateway();
