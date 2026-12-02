import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './review.css';

const AiConnectionsPage = lazy(() => import('../../../../src/pages/AiConnectionsPage'));
const AiReviewPage = lazy(() => import('../../../../src/pages/AiReviewPage'));
const AuthCallbackPage = lazy(() => import('../../../../src/pages/AuthCallbackPage'));

createRoot(document.getElementById('root')!).render(<StrictMode>
  <BrowserRouter>
    <Suspense fallback={<p className="review-loading" role="status">正在載入 ChordMaster AI…</p>}>
      <Routes>
        <Route path="/ai" element={<AiConnectionsPage />} />
        <Route path="/ai/review/:id" element={<AiReviewPage />} />
        <Route path="/ai/callback" element={<AuthCallbackPage aiOnly />} />
        <Route path="*" element={<Navigate to="/ai" replace />} />
      </Routes>
    </Suspense>
  </BrowserRouter>
</StrictMode>);
