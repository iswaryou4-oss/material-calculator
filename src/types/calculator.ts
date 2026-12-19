export type Operator = '+' | '−' | '×' | '÷';

export type ButtonVariant = 'memory' | 'utility' | 'operator' | 'digit' | 'equals';

export type ButtonAction =
  | { type: 'digit'; value: string }
  | { type: 'decimal' }
  | { type: 'operator'; value: Operator }
  | { type: 'equals' }
  | { type: 'clear' }
  | { type: 'backspace' }
  | { type: 'percent' }
  | { type: 'negate' }
  | { type: 'memory'; op: 'MC' | 'MR' | 'M+' | 'M−' };

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  timestamp: number;
}

export interface RepeatOperation {
  operator: Operator;
  operand: string;
}

export interface CalcEvaluation {
  ok: boolean;
  value?: number;
  formatted?: string;
  error?: string;
}
