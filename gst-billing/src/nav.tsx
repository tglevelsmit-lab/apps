import { createContext, useContext } from 'react';

export type Route =
  | { name: 'invoiceForm'; id?: number; customerId?: number }
  | { name: 'invoiceView'; id: number }
  | { name: 'customerForm'; id?: number }
  | { name: 'itemForm'; id?: number };

export type Tab = 'home' | 'invoices' | 'customers' | 'items' | 'settings';

export interface Nav {
  push: (r: Route) => void;
  pop: () => void;
  /** Replace the top route (e.g. after saving a new invoice, show it). */
  replace: (r: Route) => void;
  setTab: (t: Tab) => void;
  /** Increments whenever data may have changed; screens reload when it changes. */
  version: number;
  bump: () => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('NavContext missing');
  return n;
}
