export const isAiReviewGateway = import.meta.env.VITE_CHORDMASTER_REVIEW_GATEWAY === 'true';
export const publicWorkspaceUrl = 'https://enoooch0921.github.io/chordmaster/';

export const aiMcpEndpoint = isAiReviewGateway
  ? new URL('/mcp', window.location.origin).href
  : import.meta.env.VITE_CHORDMASTER_MCP_URL?.trim();

export function aiReviewUrl(): string | undefined {
  if (!aiMcpEndpoint) return undefined;
  try {
    const endpoint = new URL(aiMcpEndpoint);
    if (endpoint.protocol === 'https:' || (endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname))) {
      return new URL('/ai', endpoint.origin).href;
    }
  } catch { /* Keep the ordinary workspace usable when the endpoint is misconfigured. */ }
  return undefined;
}

export function safeAiAuthNextPath(path: string | null): string {
  if (path === '/ai') return path;
  if (path && /^\/ai\/review\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(path)) return path;
  return '/ai';
}
