import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete } from 'lucide-react';
import { CalcButton } from './components/CalcButton';
import { DisplayArea } from './components/DisplayArea';
import { HistoryContent, MobileHistorySheet } from './components/HistorySheet';
import {
  ButtonAction,
  ButtonVariant,
  HistoryItem,
  Operator,
  RepeatOperation,
} from './types/calculator';
import {
  endsWithOperator,
  evaluateExpression,
  extractRepeatOperation,
  formatExpressionForHistory,
  formatResultNumber,
  getLastNumberSegment,
  hasBinaryOperation,
  isOperator,
  toggleSignInExpression,
} from './utils/calculatorEngine';

const STORAGE_KEY_HISTORY = 'm3-calc-history-v1';
const STORAGE_KEY_MEMORY = 'm3-calc-memory-v1';
const MAX_HISTORY_ITEMS = 40;

interface KeypadCell {
  id: string;
  label: React.ReactNode;
  ariaLabel: string;
  variant: ButtonVariant;
  action: ButtonAction;
}

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HistoryItem =>
        item &&
        typeof item.id === 'string' &&
        typeof item.expression === 'string' &&
        typeof item.result === 'string' &&
        typeof item.timestamp === 'number'
    );
  } catch {
    return [];
  }
}

function loadMemory(): { value: number; hasMemory: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MEMORY);
    if (!raw) return { value: 0, hasMemory: false };
    const parsed = JSON.parse(raw);
    if (typeof parsed?.value === 'number' && Number.isFinite(parsed.value)) {
      return { value: parsed.value, hasMemory: Boolean(parsed.hasMemory) };
    }
    return { value: 0, hasMemory: false };
  } catch {
    return { value: 0, hasMemory: false };
  }
}

export default function App() {
  const [expression, setExpression] = useState<string>('0');
  const [lastExpression, setLastExpression] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [repeatOp, setRepeatOp] = useState<RepeatOperation | null>(null);

  const initialMemory = useMemo(() => loadMemory(), []);
  const [memoryValue, setMemoryValue] = useState<number>(initialMemory.value);
  const [hasMemory, setHasMemory] = useState<boolean>(initialMemory.hasMemory);

  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [historySheetOpen, setHistorySheetOpen] = useState<boolean>(false);

  const [pressedKeyId, setPressedKeyId] = useState<string | null>(null);
  const pressTimerRef = useRef<number | null>(null);

  // Persist history & memory in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history));
    } catch {
      // Ignore storage quota issues
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_MEMORY,
        JSON.stringify({ value: memoryValue, hasMemory })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [memoryValue, hasMemory]);

  const flashKey = useCallback((id: string) => {
    setPressedKeyId(id);
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
    }
    pressTimerRef.current = window.setTimeout(() => {
      setPressedKeyId(null);
    }, 130);
  }, []);

  // Compute live preview when expression contains an active binary operation
  const preview = useMemo<string | null>(() => {
    if (error || justEvaluated) return null;
    if (!hasBinaryOperation(expression)) return null;
    const evalResult = evaluateExpression(expression);
    if (!evalResult.ok || evalResult.formatted === undefined) {
      return null;
    }
    return evalResult.formatted;
  }, [expression, error, justEvaluated]);

  // Determine active trailing operator for subtle visual highlight
  const activeOperator = useMemo<Operator | null>(() => {
    if (error || justEvaluated) return null;
    const lastChar = expression[expression.length - 1];
    if (lastChar && isOperator(lastChar)) {
      return lastChar;
    }
    return null;
  }, [expression, error, justEvaluated]);

  const pushHistory = useCallback((exprText: string, resultText: string) => {
    const newItem: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      expression: exprText,
      result: resultText,
      timestamp: Date.now(),
    };
    setHistory((prev) => [newItem, ...prev].slice(0, MAX_HISTORY_ITEMS));
  }, []);

  const getCurrentNumericValue = useCallback((): number | null => {
    if (error) return null;
    const evalRes = evaluateExpression(expression);
    if (!evalRes.ok || evalRes.value === undefined) return null;
    return evalRes.value;
  }, [error, expression]);

  const handleDigit = useCallback(
    (digit: string) => {
      setError(null);
      if (justEvaluated) {
        setExpression(digit);
        setJustEvaluated(false);
        setLastExpression(null);
        setRepeatOp(null);
        return;
      }

      setExpression((prev) => {
        if (prev === '0') {
          return digit;
        }
        const { start, segment } = getLastNumberSegment(prev);
        // If current segment ends with '%', start a new multiplication implicitly? Better: replace cleanly
        if (segment.endsWith('%')) {
          return prev + '×' + digit;
        }
        if (segment === '0') {
          return prev.slice(0, start) + digit;
        }
        if (segment === '−0') {
          return prev.slice(0, start) + '−' + digit;
        }
        // Cap individual number length gracefully to keep display usable
        if (segment.replace(/[−.]/g, '').length >= 16) {
          return prev;
        }
        return prev + digit;
      });
    },
    [justEvaluated]
  );

  const handleDecimal = useCallback(() => {
    setError(null);
    if (justEvaluated) {
      setExpression('0.');
      setJustEvaluated(false);
      setLastExpression(null);
      setRepeatOp(null);
      return;
    }

    setExpression((prev) => {
      if (endsWithOperator(prev)) {
        return prev + '0.';
      }
      const { segment } = getLastNumberSegment(prev);
      if (segment.endsWith('%')) {
        return prev + '×0.';
      }
      if (segment.includes('.')) {
        return prev;
      }
      return prev + '.';
    });
  }, [justEvaluated]);

  const handleOperator = useCallback(
    (op: Operator) => {
      setError(null);
      if (justEvaluated) {
        setJustEvaluated(false);
        setLastExpression(null);
        setRepeatOp(null);
        setExpression((prev) => (prev === 'Error' ? '0' : prev) + op);
        return;
      }

      setExpression((prev) => {
        if (!prev) return '0' + op;
        if (endsWithOperator(prev)) {
          // Replace the trailing operator cleanly
          return prev.slice(0, -1) + op;
        }
        // Remove dangling decimal point before operator (e.g. "12." -> "12+")
        if (prev.endsWith('.')) {
          return prev.slice(0, -1) + op;
        }
        return prev + op;
      });
    },
    [justEvaluated]
  );

  const handlePercent = useCallback(() => {
    setError(null);
    if (justEvaluated) {
      const val = getCurrentNumericValue();
      if (val === null) return;
      const pct = formatResultNumber(val / 100);
      setExpression(pct);
      setJustEvaluated(false);
      setLastExpression(null);
      setRepeatOp(null);
      return;
    }

    setExpression((prev) => {
      if (!prev || prev === '0' || endsWithOperator(prev)) {
        return prev;
      }
      const { segment } = getLastNumberSegment(prev);
      if (!segment || segment.endsWith('%')) {
        return prev;
      }
      const cleaned = prev.endsWith('.') ? prev.slice(0, -1) : prev;
      return cleaned + '%';
    });
  }, [justEvaluated, getCurrentNumericValue]);

  const handleNegate = useCallback(() => {
    setError(null);
    if (justEvaluated) {
      setJustEvaluated(false);
      setLastExpression(null);
      setRepeatOp(null);
    }
    setExpression((prev) => toggleSignInExpression(prev));
  }, [justEvaluated]);

  const handleClear = useCallback(() => {
    setExpression('0');
    setLastExpression(null);
    setJustEvaluated(false);
    setError(null);
    setRepeatOp(null);
  }, []);

  const handleBackspace = useCallback(() => {
    if (error) {
      handleClear();
      return;
    }
    if (justEvaluated) {
      setJustEvaluated(false);
      setLastExpression(null);
      setRepeatOp(null);
      setExpression((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    setExpression((prev) => {
      if (prev.length <= 1) return '0';
      const next = prev.slice(0, -1);
      if (next === '' || next === '−') return '0';
      return next;
    });
  }, [error, justEvaluated, handleClear]);

  const handleEquals = useCallback(() => {
    if (error) {
      handleClear();
      return;
    }

    // Repeat the previous binary operation when "=" is pressed repeatedly
    if (justEvaluated && repeatOp) {
      const repeatedExpr = `${expression}${repeatOp.operator}${repeatOp.operand}`;
      const evalRes = evaluateExpression(repeatedExpr);
      if (!evalRes.ok || evalRes.formatted === undefined) {
        setError(evalRes.error ?? 'Error');
        setJustEvaluated(true);
        setRepeatOp(null);
        return;
      }
      const prettyExpr = formatExpressionForHistory(repeatedExpr);
      setLastExpression(prettyExpr);
      setExpression(evalRes.formatted);
      pushHistory(prettyExpr, evalRes.formatted);
      return;
    }

    // Trim trailing operator cleanly before evaluating
    let targetExpr = expression;
    while (endsWithOperator(targetExpr)) {
      targetExpr = targetExpr.slice(0, -1);
    }
    if (!targetExpr) {
      targetExpr = '0';
    }

    const evalRes = evaluateExpression(targetExpr);
    if (!evalRes.ok || evalRes.formatted === undefined) {
      setError(evalRes.error ?? 'Error');
      setJustEvaluated(true);
      setRepeatOp(null);
      return;
    }

    const hasOp = hasBinaryOperation(targetExpr) || targetExpr.includes('%');
    const prettyExpr = formatExpressionForHistory(targetExpr);
    const extracted = extractRepeatOperation(targetExpr);

    setLastExpression(prettyExpr);
    setExpression(evalRes.formatted);
    setJustEvaluated(true);
    setRepeatOp(extracted);

    if (hasOp) {
      pushHistory(prettyExpr, evalRes.formatted);
    }
  }, [error, expression, justEvaluated, repeatOp, handleClear, pushHistory]);

  const handleMemory = useCallback(
    (op: 'MC' | 'MR' | 'M+' | 'M−') => {
      if (op === 'MC') {
        setMemoryValue(0);
        setHasMemory(false);
        return;
      }

      if (op === 'MR') {
        if (!hasMemory) return;
        const recalled = formatResultNumber(memoryValue);
        setError(null);
        if (justEvaluated || expression === '0') {
          setExpression(recalled);
          setJustEvaluated(false);
          setLastExpression(null);
          setRepeatOp(null);
        } else if (endsWithOperator(expression)) {
          setExpression((prev) => prev + recalled);
        } else {
          const { start } = getLastNumberSegment(expression);
          setExpression((prev) => prev.slice(0, start) + recalled);
        }
        return;
      }

      const currentVal = getCurrentNumericValue();
      if (currentVal === null) return;

      const delta = op === 'M+' ? currentVal : -currentVal;
      setMemoryValue((prev) => {
        const next = (hasMemory ? prev : 0) + delta;
        return Math.abs(next) < 1e-15 ? 0 : next;
      });
      setHasMemory(true);
    },
    [hasMemory, memoryValue, justEvaluated, expression, getCurrentNumericValue]
  );

  const handleRecallFromHistory = useCallback((item: HistoryItem) => {
    setError(null);
    setExpression(item.result);
    setLastExpression(item.expression);
    setJustEvaluated(true);
    setRepeatOp(null);
    setHistorySheetOpen(false);
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const handleRecallMemoryFromPanel = useCallback(() => {
    handleMemory('MR');
    setHistorySheetOpen(false);
  }, [handleMemory]);

  const handleAction = useCallback(
    (action: ButtonAction) => {
      switch (action.type) {
        case 'digit':
          handleDigit(action.value);
          break;
        case 'decimal':
          handleDecimal();
          break;
        case 'operator':
          handleOperator(action.value);
          break;
        case 'equals':
          handleEquals();
          break;
        case 'clear':
          handleClear();
          break;
        case 'backspace':
          handleBackspace();
          break;
        case 'percent':
          handlePercent();
          break;
        case 'negate':
          handleNegate();
          break;
        case 'memory':
          handleMemory(action.op);
          break;
      }
    },
    [
      handleDigit,
      handleDecimal,
      handleOperator,
      handleEquals,
      handleClear,
      handleBackspace,
      handlePercent,
      handleNegate,
      handleMemory,
    ]
  );

  // Full physical keyboard support with matching button press highlight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key;
      if (key >= '0' && key <= '9') {
        e.preventDefault();
        flashKey(`d-${key}`);
        handleDigit(key);
        return;
      }
      if (key === '.' || key === ',') {
        e.preventDefault();
        flashKey('decimal');
        handleDecimal();
        return;
      }
      if (key === '+') {
        e.preventDefault();
        flashKey('op-add');
        handleOperator('+');
        return;
      }
      if (key === '-' || key === '−') {
        e.preventDefault();
        flashKey('op-sub');
        handleOperator('−');
        return;
      }
      if (key === '*' || key === 'x' || key === 'X' || key === '×') {
        e.preventDefault();
        flashKey('op-mul');
        handleOperator('×');
        return;
      }
      if (key === '/' || key === '÷') {
        e.preventDefault();
        flashKey('op-div');
        handleOperator('÷');
        return;
      }
      if (key === '%') {
        e.preventDefault();
        flashKey('percent');
        handlePercent();
        return;
      }
      if (key === 'Enter' || key === '=') {
        e.preventDefault();
        flashKey('equals');
        handleEquals();
        return;
      }
      if (key === 'Backspace') {
        e.preventDefault();
        flashKey('backspace');
        handleBackspace();
        return;
      }
      if (key === 'Escape' || key === 'Delete') {
        e.preventDefault();
        if (historySheetOpen && key === 'Escape') {
          setHistorySheetOpen(false);
          return;
        }
        flashKey('clear');
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    flashKey,
    handleDigit,
    handleDecimal,
    handleOperator,
    handlePercent,
    handleEquals,
    handleBackspace,
    handleClear,
    historySheetOpen,
  ]);

  // Exact 6x4 Material 3 button layout (24 controls)
  const keypad: KeypadCell[] = useMemo(
    () => [
      // Row 1: Memory keys
      {
        id: 'mc',
        label: 'MC',
        ariaLabel: 'Memory clear',
        variant: 'memory',
        action: { type: 'memory', op: 'MC' },
      },
      {
        id: 'mr',
        label: 'MR',
        ariaLabel: 'Memory recall',
        variant: 'memory',
        action: { type: 'memory', op: 'MR' },
      },
      {
        id: 'm-plus',
        label: 'M+',
        ariaLabel: 'Memory add',
        variant: 'memory',
        action: { type: 'memory', op: 'M+' },
      },
      {
        id: 'm-minus',
        label: 'M−',
        ariaLabel: 'Memory subtract',
        variant: 'memory',
        action: { type: 'memory', op: 'M−' },
      },
      // Row 2: Clear, Backspace, Percent, Divide
      {
        id: 'clear',
        label: 'AC',
        ariaLabel: 'All clear',
        variant: 'utility',
        action: { type: 'clear' },
      },
      {
        id: 'backspace',
        label: <Delete className="w-[22px] h-[22px]" strokeWidth={1.9} />,
        ariaLabel: 'Backspace',
        variant: 'utility',
        action: { type: 'backspace' },
      },
      {
        id: 'percent',
        label: '%',
        ariaLabel: 'Percentage',
        variant: 'utility',
        action: { type: 'percent' },
      },
      {
        id: 'op-div',
        label: '÷',
        ariaLabel: 'Divide',
        variant: 'operator',
        action: { type: 'operator', value: '÷' },
      },
      // Row 3: 7 8 9 Multiply
      {
        id: 'd-7',
        label: '7',
        ariaLabel: '7',
        variant: 'digit',
        action: { type: 'digit', value: '7' },
      },
      {
        id: 'd-8',
        label: '8',
        ariaLabel: '8',
        variant: 'digit',
        action: { type: 'digit', value: '8' },
      },
      {
        id: 'd-9',
        label: '9',
        ariaLabel: '9',
        variant: 'digit',
        action: { type: 'digit', value: '9' },
      },
      {
        id: 'op-mul',
        label: '×',
        ariaLabel: 'Multiply',
        variant: 'operator',
        action: { type: 'operator', value: '×' },
      },
      // Row 4: 4 5 6 Subtract
      {
        id: 'd-4',
        label: '4',
        ariaLabel: '4',
        variant: 'digit',
        action: { type: 'digit', value: '4' },
      },
      {
        id: 'd-5',
        label: '5',
        ariaLabel: '5',
        variant: 'digit',
        action: { type: 'digit', value: '5' },
      },
      {
        id: 'd-6',
        label: '6',
        ariaLabel: '6',
        variant: 'digit',
        action: { type: 'digit', value: '6' },
      },
      {
        id: 'op-sub',
        label: '−',
        ariaLabel: 'Subtract',
        variant: 'operator',
        action: { type: 'operator', value: '−' },
      },
      // Row 5: 1 2 3 Add
      {
        id: 'd-1',
        label: '1',
        ariaLabel: '1',
        variant: 'digit',
        action: { type: 'digit', value: '1' },
      },
      {
        id: 'd-2',
        label: '2',
        ariaLabel: '2',
        variant: 'digit',
        action: { type: 'digit', value: '2' },
      },
      {
        id: 'd-3',
        label: '3',
        ariaLabel: '3',
        variant: 'digit',
        action: { type: 'digit', value: '3' },
      },
      {
        id: 'op-add',
        label: '+',
        ariaLabel: 'Add',
        variant: 'operator',
        action: { type: 'operator', value: '+' },
      },
      // Row 6: Negate, 0, Decimal, Equals
      {
        id: 'negate',
        label: '±',
        ariaLabel: 'Toggle positive or negative sign',
        variant: 'digit',
        action: { type: 'negate' },
      },
      {
        id: 'd-0',
        label: '0',
        ariaLabel: '0',
        variant: 'digit',
        action: { type: 'digit', value: '0' },
      },
      {
        id: 'decimal',
        label: '.',
        ariaLabel: 'Decimal point',
        variant: 'digit',
        action: { type: 'decimal' },
      },
      {
        id: 'equals',
        label: '=',
        ariaLabel: 'Equals',
        variant: 'equals',
        action: { type: 'equals' },
      },
    ],
    []
  );

  return (
    <div className="min-h-[100dvh] w-full bg-white lg:bg-[#F4F6FA] flex flex-col lg:items-center lg:justify-center lg:p-8">
      {/* Main responsive container: edge-to-edge on mobile, balanced 2-column Material 3 workspace on desktop */}
      <main className="w-full h-[100dvh] lg:h-auto lg:max-w-[880px] flex flex-col lg:grid lg:grid-cols-[minmax(380px,420px)_1fr] lg:gap-6 lg:items-stretch">
        {/* Calculator surface */}
        <section
          aria-label="Calculator"
          className="flex flex-col flex-1 w-full bg-white lg:min-h-[680px] lg:rounded-[32px] lg:shadow-[0_12px_40px_-12px_rgba(15,23,42,0.09)] lg:border lg:border-[#E8ECF2] overflow-hidden"
        >
          {/* Display Area */}
          <div className="shrink-0 flex flex-col justify-end flex-[0.38] min-h-[210px] sm:min-h-[235px]">
            <DisplayArea
              expression={expression}
              preview={preview}
              error={error}
              justEvaluated={justEvaluated}
              lastExpression={lastExpression}
              memoryValue={memoryValue}
              hasMemory={hasMemory}
              historyCount={history.length}
              onOpenHistory={() => setHistorySheetOpen(true)}
              onRecallMemory={handleRecallMemoryFromPanel}
            />
          </div>

          {/* Hairline divider */}
          <div className="mx-5 h-px bg-[#ECEFF4] shrink-0" aria-hidden="true" />

          {/* 6x4 Button Grid */}
          <div
            role="group"
            aria-label="Calculator keypad"
            className="flex-[0.62] grid grid-cols-4 grid-rows-[0.72fr_repeat(5,1fr)] gap-2.5 sm:gap-3 px-4 pt-3.5 pb-safe-pad sm:px-5 sm:pt-4 lg:pb-5 bg-white"
          >
            {keypad.map((cell) => {
              const isMemoryClearOrRecall =
                cell.id === 'mc' || cell.id === 'mr';
              const isDisabled = isMemoryClearOrRecall && !hasMemory;
              const isActive =
                (cell.action.type === 'operator' &&
                  activeOperator === cell.action.value) ||
                (cell.id === 'mr' && hasMemory);

              return (
                <CalcButton
                  key={cell.id}
                  label={cell.label}
                  ariaLabel={cell.ariaLabel}
                  variant={cell.variant}
                  disabled={isDisabled}
                  isActive={isActive}
                  isKeyboardPressed={pressedKeyId === cell.id}
                  onClick={() => handleAction(cell.action)}
                />
              );
            })}
          </div>
        </section>

        {/* Desktop side History panel */}
        <aside
          aria-label="Calculation history and memory"
          className="hidden lg:flex flex-col bg-white rounded-[32px] border border-[#E8ECF2] shadow-[0_12px_40px_-12px_rgba(15,23,42,0.06)] overflow-hidden min-h-[680px] max-h-[760px]"
        >
          <HistoryContent
            items={history}
            onSelect={handleRecallFromHistory}
            onClear={handleClearHistory}
            memoryValue={memoryValue}
            hasMemory={hasMemory}
            onRecallMemory={handleRecallMemoryFromPanel}
            onClearMemory={() => handleMemory('MC')}
            variant="panel"
          />
        </aside>
      </main>

      {/* Mobile bottom sheet for history */}
      <MobileHistorySheet
        open={historySheetOpen}
        onClose={() => setHistorySheetOpen(false)}
        items={history}
        onSelect={handleRecallFromHistory}
        onClear={handleClearHistory}
        memoryValue={memoryValue}
        hasMemory={hasMemory}
        onRecallMemory={handleRecallMemoryFromPanel}
        onClearMemory={() => handleMemory('MC')}
      />
    </div>
  );
}
