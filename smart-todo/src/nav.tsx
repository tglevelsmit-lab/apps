import { createContext, useContext } from 'react';

export type Route = { name: 'taskForm'; id?: number; list?: string };

export type Tab = 'today' | 'all' | 'done' | 'settings';

export interface Nav {
  push: (r: Route) => void;
  pop: () => void;
  replace: (r: Route) => void;
  setTab: (t: Tab) => void;
  version: number;
  bump: () => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('NavContext missing');
  return n;
}
