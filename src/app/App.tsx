import { useEffect, useState, type ReactNode } from 'react';
import { TopBar } from '../components/TopBar';
import { useTheme } from '../lib/theme';
import { useTestMachine } from '../features/test/useTestMachine';
import { toHistoryEntry, useHistory } from '../features/history/useHistory';
import { QUESTION_BANK, BANK_SIZE } from '../data/loadBank';
import { exportExamPdf } from '../features/export/exportExamPdf';
import { HomeScreen } from '../screens/HomeScreen';
import { TestScreen } from '../screens/TestScreen';
import { ResultsScreen } from '../screens/ResultsScreen';
import { HistoryScreen } from '../screens/HistoryScreen';

export function App() {
  const machine = useTestMachine(QUESTION_BANK);
  const history = useHistory();
  const theme = useTheme();
  const [showHistory, setShowHistory] = useState(false);

  // Record the finished session exactly once. Depend on `record` (a stable
  // useCallback) rather than the whole history object: depending on the object
  // re-ran this effect on every history change, so clearing the history while
  // the results screen was still mounted immediately re-added the same entry.
  const { phase, session, result } = machine;
  const { record } = history;
  useEffect(() => {
    if (phase === 'finished' && session && result) {
      record(toHistoryEntry(session, result));
    }
  }, [phase, session, result, record]);

  const shell = (children: ReactNode) => (
    <main className="min-h-dvh px-4 py-8 sm:px-6 sm:py-12">
      <TopBar theme={theme.theme} onThemeChange={theme.setTheme} />
      {children}
    </main>
  );

  if (showHistory) {
    return shell(
      <>
        <HistoryScreen
          entries={history.entries}
          onBack={() => setShowHistory(false)}
          onClear={history.clear}
        />
      </>,
    );
  }

  return shell(
    <>
      {machine.phase === 'idle' && (
        <HomeScreen
          bankSize={BANK_SIZE}
          onStart={machine.start}
          resumable={machine.resumable}
          onResume={machine.resume}
          onDiscardResume={machine.discardResume}
          historyCount={history.entries.length}
          onViewHistory={() => setShowHistory(true)}
          onExportPdf={() => exportExamPdf(QUESTION_BANK)}
        />
      )}

      {machine.phase === 'in-progress' && machine.session && machine.item && machine.question && (
        <TestScreen
          question={machine.question}
          item={machine.item}
          index={machine.index}
          total={machine.session.items.length}
          statuses={machine.statuses}
          selected={machine.selected}
          isLast={machine.isLast}
          isFirst={machine.index === 0}
          elapsedMs={machine.elapsedMs}
          remainingMs={machine.remainingMs}
          notice={machine.notice}
          onSelect={(optionId) => machine.answer(machine.item!.questionId, optionId)}
          onNext={machine.next}
          onPrev={machine.prev}
          onFinish={machine.finish}
          onDiscard={machine.discard}
          isPaused={machine.isPaused}
          onPause={machine.pause}
          onUnpause={machine.unpause}
          canCheck={machine.canCheck}
          revealed={machine.revealed}
          onCheck={machine.check}
        />
      )}

      {machine.phase === 'finished' && machine.result && machine.session && (
        <ResultsScreen
          result={machine.result}
          questions={machine.questions}
          items={machine.session.items}
          answers={machine.session.answers}
          elapsedMs={machine.elapsedMs}
          onRestart={machine.restart}
          onViewHistory={() => setShowHistory(true)}
        />
      )}
    </>,
  );
}
