import { createContext, useContext, useEffect, useState } from 'react';

import { useLocation } from 'react-router-dom';

const StoreContext = createContext(null);

async function request(action, body) {
  const csrf = document.cookie.split('; ').find((cookie) => cookie.startsWith('csrftoken='))?.slice(10);
  const response = await fetch(`/api/${action}/`, body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf || '' },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Could not reach CarePoint. Please try again.');
  return result;
}

export function StoreProvider({ children }) {
  const { pathname } = useLocation();
  const publicHome = pathname === '/';
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    request('session').then((value) => { if (active) setState(value); })
      .catch(() => { if (active) setError('Could not connect to CarePoint. Check that Django is running.'); });
    return () => { active = false; };
  }, []);

  async function save(action, body) {
    try {
      setError('');
      setState(await request(action, body));
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    }
  }
  return <StoreContext.Provider value={{ ...state, save }}>
    {error && !publicHome && <div role="alert">{error} <button onClick={() => window.location.reload()}>Reload</button></div>}
    {state || publicHome ? children : !error && <p role="status">Connecting to CarePoint…</p>}
  </StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
