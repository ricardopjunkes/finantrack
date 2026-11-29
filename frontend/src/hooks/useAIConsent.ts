import { useEffect, useState } from 'react';
import { apiRequest } from '../services/transactionsApi';
export function useAIConsent() {
  const [remote, setRemote] = useState(false),
    [consent, setConsent] = useState(false);
  useEffect(() => {
    let active = true;
    void apiRequest<{ remote: boolean }>('/ai/status')
      .then((s) => {
        if (active) setRemote(s.remote === true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return { remote, consent, setConsent };
}
