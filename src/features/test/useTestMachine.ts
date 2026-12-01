import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import type { OptionId, Question, ScoreResult, TestLength, TestMode, TestSession } from '../../types';
import { buildItems, multipleResponseTarget, sampleQuestions } from './sampling';
import { scoreTest } from './scoring';
import { isComplete, isMultipleResponse, nextSelection } from '../../lib/answers';
import { clearSession, loadResumableSession, saveSession } from '../../lib/storage';
import type { ItemStatus } from '../../components/ProgressIndicator';

export const EXAM_DURATION_MS = 120 * 60_000;

export type Phase = 'idle' | 'in-progress' | 'finished';

interface State {
  phase: Phase;
  session: TestSession | null;
  questions: Question[];
  result: ScoreResult | null;
  /** Set when the bank could not satisfy the requested length. */
  notice: string | null;
  /**
   * Question ids whose answer has been revealed by Check. Kept out of the
   * persisted session on purpose: it is feedback state, not test data.
   */
  checked: Record<string, true>;
}

type Action =
  | { type: 'START'; bank: readonly Question[]; length: TestLength; mode: TestMode }
  | { type: 'ANSWER'; questionId: string; optionId: OptionId }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'FINISH'; reason: 'user' | 'timeout' | 'discard' }
  | { type: 'CHECK' }
  | { type: 'PAUSE' }
  | { type: 'UNPAUSE' }
  | { type: 'RESUME'; session: TestSession; questions: Question[] }
  | { type: 'RESTART' };

const NO_SELECTION: OptionId[] = [];

const initial: State = { phase: 'idle', session: null, questions: [], result: null, notice: null, checked: {} };

/** Says so whenever the bank cannot supply the test that was asked for. */
function sampleNotice(bankSize: number, questions: Question[], requested: number): string | null {
  if (questions.length < requested) {
    return `The bank holds ${bankSize} questions, so this test uses all ${questions.length} rather than ${requested}.`;
  }
  const multiple = questions.filter(isMultipleResponse).length;
  const wanted = multipleResponseTarget(requested);
  return multiple === wanted
    ? null
    : `The bank cannot fill the usual mix, so this test has ${multiple} multiple-response questions rather than ${wanted}.`;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'START': {
      const questions = sampleQuestions(action.bank, action.length);
      const session: TestSession = {
        id: crypto.randomUUID(),
        schemaVersion: 3,
        startedAt: Date.now(),
        endedAt: null,
        pausedAt: null,
        pausedMs: 0,
        mode: action.mode,
        requestedLength: action.length,
        status: 'in-progress',
        items: buildItems(questions),
        answers: {},
        currentIndex: 0,
      };
      return {
        phase: 'in-progress',
        session,
        questions,
        result: null,
        checked: {},
        notice: sampleNotice(action.bank.length, questions, action.length),
      };
    }

    case 'ANSWER': {
      if (state.phase !== 'in-progress' || !state.session) return state;
      const question = state.questions.find((q) => q.id === action.questionId);
      if (!question) return state;
      // Keyed by question id, so scoring never depends on slide order.
      const { [action.questionId]: previous = [], ...others } = state.session.answers;
      const selection = nextSelection(question, previous, action.optionId);
      // Deselecting everything leaves the question unanswered, not answered with nothing.
      const answers = selection.length > 0 ? { ...others, [action.questionId]: selection } : others;
      // Changing the answer invalidates any feedback already shown for it.
      const { [action.questionId]: _cleared, ...checked } = state.checked;
      void _cleared;
      return { ...state, checked, session: { ...state.session, answers } };
    }

    case 'NEXT':
    case 'PREV': {
      if (state.phase !== 'in-progress' || !state.session) return state;
      const delta = action.type === 'NEXT' ? 1 : -1;
      const currentIndex = Math.min(
        Math.max(state.session.currentIndex + delta, 0),
        state.session.items.length - 1,
      );
      return { ...state, session: { ...state.session, currentIndex } };
    }

    case 'CHECK': {
      if (state.phase !== 'in-progress' || !state.session) return state;
      // Exam mode never reveals answers mid-test.
      if (state.session.mode === 'exam') return state;
      const item = state.session.items[state.session.currentIndex];
      const question = state.questions[state.session.currentIndex];
      if (!item || !question || !isComplete(question, state.session.answers[item.questionId])) {
        return state;
      }
      return { ...state, checked: { ...state.checked, [item.questionId]: true } };
    }

    case 'PAUSE': {
      if (state.phase !== 'in-progress' || !state.session || state.session.pausedAt) return state;
      return { ...state, session: { ...state.session, pausedAt: Date.now() } };
    }

    case 'UNPAUSE': {
      if (state.phase !== 'in-progress' || !state.session || !state.session.pausedAt) return state;
      return {
        ...state,
        session: {
          ...state.session,
          pausedAt: null,
          // Fold the just-ended pause into the running total.
          pausedMs: state.session.pausedMs + (Date.now() - state.session.pausedAt),
        },
      };
    }

    case 'FINISH': {
      if (state.phase !== 'in-progress' || !state.session) return state;
      const now = Date.now();
      // Settle an open pause so the recorded duration never includes it.
      const pausedMs = state.session.pausedAt
        ? state.session.pausedMs + (now - state.session.pausedAt)
        : state.session.pausedMs;
      return {
        ...state,
        phase: 'finished',
        session: { ...state.session, status: 'finished', endedAt: now, pausedAt: null, pausedMs },
        result: scoreTest(state.questions, state.session.answers),
      };
    }

    case 'RESUME':
      return {
        phase: 'in-progress',
        session: action.session,
        questions: action.questions,
        result: null,
        notice: null,
        checked: {},
      };

    case 'RESTART':
      return initial;

    default:
      return state;
  }
}

export function useTestMachine(bank: readonly Question[]) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [now, setNow] = useState(() => Date.now());
  // Read once, during the first render, before any effect can clear it.
  const [resumable, setResumable] = useState<TestSession | null>(() => loadResumableSession(bank));

  const { session, phase } = state;

  // Persist on every answer and every navigation, so a refresh loses nothing.
  // Only an in-progress session is stored; finishing clears it so a reload
  // cannot resume a test that is already scored.
  useEffect(() => {
    if (phase === 'in-progress' && session) saveSession(session);
    else if (phase === 'finished') clearSession();
  }, [phase, session]);

  const resume = useCallback(() => {
    if (!resumable) return;
    const byId = new Map(bank.map((q) => [q.id, q]));
    const questions = resumable.items
      .map((item) => byId.get(item.questionId))
      .filter((q): q is Question => q !== undefined);
    // loadResumableSession already verified every id resolves; this is a guard.
    if (questions.length !== resumable.items.length) {
      clearSession();
      setResumable(null);
      return;
    }
    dispatch({ type: 'RESUME', session: resumable, questions });
    setResumable(null);
  }, [bank, resumable]);

  const discardResume = useCallback(() => {
    clearSession();
    setResumable(null);
  }, []);

  // Elapsed time is derived from startedAt and the wall clock, never accumulated,
  // so a backgrounded or throttled tab cannot drift.
  const isPaused = Boolean(session?.pausedAt);

  useEffect(() => {
    // No ticking while paused: the displayed time is frozen at pausedAt.
    if (phase !== 'in-progress' || isPaused) return;
    // Deliberate synchronous resync: `now` is stale after a pause/start, and waiting
    // for the first interval tick would show elapsed time off by up to a second.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [phase, isPaused]);

  const startedAt = session?.startedAt ?? 0;
  const endedAt = session?.endedAt ?? null;
  // Still derived from the wall clock, with paused time subtracted rather than
  // accumulated, so a throttled tab cannot drift.
  const elapsedMs = session
    ? Math.max(0, (endedAt ?? session.pausedAt ?? now) - startedAt - session.pausedMs)
    : 0;
  const remainingMs =
    session?.mode === 'exam' && phase === 'in-progress'
      ? Math.max(0, EXAM_DURATION_MS - elapsedMs)
      : undefined;

  useEffect(() => {
    if (remainingMs === 0) dispatch({ type: 'FINISH', reason: 'timeout' });
  }, [remainingMs]);

  const index = session?.currentIndex ?? 0;
  const item = session?.items[index];
  const question = state.questions[index];
  const selected = (item && session?.answers[item.questionId]) || NO_SELECTION;
  const isLast = session ? index === session.items.length - 1 : false;
  const revealed = item ? state.checked[item.questionId] === true : false;
  /** Check is a practice-mode study aid; exam mode never offers it. */
  const canCheck = session?.mode === 'practice';
  /** answered | skipped (passed over, still blank) | unseen. */
  const statuses = useMemo<ItemStatus[]>(() => {
    if (!session) return [];
    return session.items.map((item, i) => {
      // A half-filled multiple-response question is not answered yet.
      const question = state.questions[i];
      if (question && isComplete(question, session.answers[item.questionId])) return 'answered';
      return i < session.currentIndex ? 'skipped' : 'unseen';
    });
  }, [session, state.questions]);

  return {
    phase,
    session,
    resumable,
    resume,
    discardResume,
    questions: state.questions,
    result: state.result,
    notice: state.notice,
    index,
    item,
    question,
    selected,
    isLast,
    revealed,
    canCheck,
    statuses,
    isPaused,
    elapsedMs,
    remainingMs,
    start: useCallback(
      (length: TestLength, mode: TestMode) => dispatch({ type: 'START', bank, length, mode }),
      [bank],
    ),
    answer: useCallback(
      (questionId: string, optionId: OptionId) => dispatch({ type: 'ANSWER', questionId, optionId }),
      [],
    ),
    next: useCallback(() => dispatch({ type: 'NEXT' }), []),
    prev: useCallback(() => dispatch({ type: 'PREV' }), []),
    finish: useCallback(() => dispatch({ type: 'FINISH', reason: 'user' }), []),
    discard: useCallback(() => dispatch({ type: 'FINISH', reason: 'discard' }), []),
    check: useCallback(() => dispatch({ type: 'CHECK' }), []),
    pause: useCallback(() => dispatch({ type: 'PAUSE' }), []),
    unpause: useCallback(() => dispatch({ type: 'UNPAUSE' }), []),
    restart: useCallback(() => {
      clearSession();
      setResumable(null);
      dispatch({ type: 'RESTART' });
    }, []),
  };
}
