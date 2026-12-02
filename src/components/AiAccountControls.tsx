import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { isAiReviewGateway, publicWorkspaceUrl } from '../lib/aiNavigation';
import type { AnchorHTMLAttributes } from 'react';
import './AiAccountControls.css';

export function AiWorkspaceLink({ to = '/', ...props }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to?: string }) {
  return isAiReviewGateway ? <a href={publicWorkspaceUrl + to.slice(1)} rel="noreferrer" {...props} /> : <Link to={to} {...props} />;
}

export function AiAccountControls({ email, zh, signOut }: { email: string; zh: boolean; signOut: () => Promise<void> }) {
  const [status, setStatus] = useState<'ready' | 'signing-out' | 'error'>('ready');

  async function handleSignOut() {
    setStatus('signing-out');
    try { await signOut(); }
    catch { setStatus('error'); }
  }

  return <div className="ai-account-controls" role="group" aria-label={zh ? '目前登入帳號' : 'Signed-in account'}>
    <span>{email}</span>
    <button type="button" onClick={() => void handleSignOut()} disabled={status === 'signing-out'}>
      <LogOut size={16} aria-hidden="true" />
      {status === 'signing-out' ? (zh ? '正在登出…' : 'Signing out…') : (zh ? '登出' : 'Sign out')}
    </button>
    {status === 'error' && <p role="alert">{zh ? '無法登出，請重試。' : 'Could not sign out. Please try again.'}</p>}
  </div>;
}
