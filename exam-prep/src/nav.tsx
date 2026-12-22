import { createContext, useContext } from 'react';
import type { Mode } from './db';
import type { Question } from './questions.ts';

export interface QuizSpec {
  mode: Mode;
  title: string;
  subject: string;
  questions: Question[];
  timed: boolean; // mock tests: countdown, no instant feedback
  minutes: number;
}

export type Route =
  | { name: 'quiz'; spec: QuizSpec }
  | { name: 'result'; spec: QuizSpec; answers: number[]; seconds: number }
  | { name: 'examPicker' };

export type Tab = 'home' | 'practice' | 'progress' | 'settings';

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
