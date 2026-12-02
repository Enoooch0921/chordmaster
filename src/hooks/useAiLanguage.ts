import { useState } from 'react';
import type { AppLanguage } from '../types';

const key = 'chordmaster.ai-language.v1';

export function useAiLanguage() {
  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved === 'zh' || saved === 'en') return saved;
    } catch { /* Private mode may not expose storage. */ }
    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  });
  const switchLanguage = () => {
    const next = language === 'zh' ? 'en' : 'zh';
    setLanguage(next);
    try { localStorage.setItem(key, next); } catch { /* Keep the choice for this view. */ }
  };
  return { language, switchLanguage };
}
