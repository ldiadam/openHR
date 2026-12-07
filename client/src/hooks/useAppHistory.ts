import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

function getHistoryIdx(): number {
  if (typeof window === 'undefined') return 0;
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === 'number' && idx >= 0 ? idx : 0;
}

export function useAppHistory() {
  const navigate = useNavigate();
  const location = useLocation();
  const navType = useNavigationType();

  const [state, setState] = useState(() => {
    const idx = getHistoryIdx();
    return { currentIdx: idx, maxIdx: idx };
  });

  useEffect(() => {
    const idx = getHistoryIdx();
    setState((prev) => {
      if (navType === 'PUSH') {
        return { currentIdx: idx, maxIdx: idx };
      }
      return {
        currentIdx: idx,
        maxIdx: Math.max(prev.maxIdx, idx),
      };
    });
  }, [location.key, navType]);

  const canGoBack = state.currentIdx > 0;
  const canGoForward = state.currentIdx < state.maxIdx;

  const goBack = () => {
    if (canGoBack) navigate(-1);
  };

  const goForward = () => {
    if (canGoForward) navigate(1);
  };

  return { canGoBack, canGoForward, goBack, goForward };
}
