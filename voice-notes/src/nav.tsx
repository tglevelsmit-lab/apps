import { createContext, useContext } from 'react';

export type Route = { name: 'note'; id: number };

export interface Nav {
  push: (r: Route) => void;
  pop: () => void;
  version: number;
  bump: () => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('NavContext missing');
  return n;
}
