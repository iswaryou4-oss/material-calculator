import { CalcEvaluation, Operator, RepeatOperation } from '../types/calculator';

const OPERATORS: Operator[] = ['+', '−', '×', '÷'];

export function isOperator(char: string): char is Operator {
  return OPERATORS.includes(char as Operator);
}

/**
 * Formats a numeric value cleanly while avoiding IEEE 754 floating-point artifacts
 * like 0.30000000000000004 and switching smoothly to scientific notation for extreme values.
 */
export function formatResultNumber(num: number): string {
  if (!Number.isFinite(num)) {
    return 'Error';
  }
  const normalized = Object.is(num, -0) || Math.abs(num) < 1e-15 ? 0 : num;
  if (normalized === 0) {
    return '0';
  }

  const abs = Math.abs(normalized);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-9)) {
    const exp = normalized.toExponential(8);
    return exp.replace(/\.?0+e/, 'e').replace('-', '−');
  }

  // Round to 12 significant digits to eliminate floating-point noise
  const rounded = Number(normalized.toPrecision(12));
  const plain = rounded.toString();
  if (plain.includes('e') || plain.includes('E')) {
    return plain.replace(/\.?0+e/i, 'e').replace('-', '−');
  }
  return plain;
}

/**
 * Adds thousands separators to the integer portion of an expression or result
 * for clean scannability without altering the underlying raw tokens.
 */
export function formatDisplayText(raw: string): string {
  if (!raw) return '0';

  return raw.replace(/-?\d+(?:\.\d+)?/g, (match) => {
    const isNeg = match.startsWith('-');
    const unsigned = isNeg ? match.slice(1) : match;
    const [intPart, decPart] = unsigned.split('.');
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const prefix = isNeg ? '−' : '';
    return decPart !== undefined ? `${prefix}${grouped}.${decPart}` : `${prefix}${grouped}`;
  });
}

/**
 * Converts a display-formatted number string (with Unicode minus / commas) back to a plain JS number.
 */
export function parseNumericString(raw: string): number {
  const cleaned = raw.replace(/,/g, '').replace(/−/g, '-');
  return Number(cleaned);
}

interface Token {
  type: 'number' | 'op';
  value: string;
  isPercent?: boolean;
}

/**
 * Tokenizes a calculator expression using standard display operators (+, −, ×, ÷, %).
 * Unary minus inside negative numbers (e.g. `-5` or `×-3`) is attached directly to the number token.
 */
function tokenize(expression: string): Token[] {
  const expr = expression.replace(/,/g, '').replace(/\s+/g, '');
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    // Check for negative sign attached to a number
    const prev = tokens[tokens.length - 1];
    const isUnaryMinus =
      (ch === '-' || ch === '−') &&
      (!prev || prev.type === 'op') &&
      i + 1 < expr.length &&
      /[\d.]/.test(expr[i + 1]);

    if (isUnaryMinus || /[\d.]/.test(ch)) {
      let numStr = '';
      if (isUnaryMinus) {
        numStr += '-';
        i++;
      }
      let hasDot = false;
      while (i < expr.length && (/[\d]/.test(expr[i]) || (expr[i] === '.' && !hasDot))) {
        if (expr[i] === '.') hasDot = true;
        numStr += expr[i];
        i++;
      }
      // Handle scientific notation if present (e.g., from a previous formatted result)
      if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E')) {
        numStr += expr[i];
        i++;
        if (i < expr.length && (expr[i] === '+' || expr[i] === '-' || expr[i] === '−')) {
          numStr += expr[i] === '−' ? '-' : expr[i];
          i++;
        }
        while (i < expr.length && /\d/.test(expr[i])) {
          numStr += expr[i];
          i++;
        }
      }

      let isPercent = false;
      if (i < expr.length && expr[i] === '%') {
        isPercent = true;
        i++;
      }

      if (numStr !== '-' && numStr !== '.') {
        tokens.push({ type: 'number', value: numStr, isPercent });
      }
      continue;
    }

    if (isOperator(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '-') {
      tokens.push({ type: 'op', value: '−' });
      i++;
      continue;
    }

    i++;
  }

  return tokens;
}

/**
 * Safely evaluates a tokenized expression using standard operator precedence
 * and intuitive calculator percentage rules (no eval or Function).
 */
export function evaluateExpression(expression: string): CalcEvaluation {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: true, value: 0, formatted: '0' };
  }

  const tokens = tokenize(trimmed);
  if (tokens.length === 0) {
    return { ok: true, value: 0, formatted: '0' };
  }

  // Drop trailing operator for graceful preview/evaluation
  while (tokens.length > 0 && tokens[tokens.length - 1].type === 'op') {
    tokens.pop();
  }

  if (tokens.length === 0) {
    return { ok: true, value: 0, formatted: '0' };
  }

  // First pass: resolve multiplication and division with percent support
  const values: number[] = [];
  const ops: Operator[] = [];

  const first = tokens[0];
  if (first.type !== 'number') {
    return { ok: false, error: 'Invalid expression' };
  }

  const initialVal = Number(first.value);
  if (Number.isNaN(initialVal)) {
    return { ok: false, error: 'Invalid number' };
  }
  values.push(first.isPercent ? initialVal / 100 : initialVal);

  let idx = 1;
  while (idx < tokens.length) {
    const opTok = tokens[idx];
    const numTok = tokens[idx + 1];
    if (!opTok || opTok.type !== 'op' || !numTok || numTok.type !== 'number') {
      break;
    }

    const op = opTok.value as Operator;
    const rawNum = Number(numTok.value);
    if (Number.isNaN(rawNum)) {
      return { ok: false, error: 'Invalid number' };
    }

    if (op === '×' || op === '÷') {
      const right = numTok.isPercent ? rawNum / 100 : rawNum;
      const left = values[values.length - 1];
      if (op === '÷' && right === 0) {
        return { ok: false, error: 'Cannot divide by 0' };
      }
      const combined = op === '×' ? left * right : left / right;
      values[values.length - 1] = combined;
    } else {
      // For + and − with %, compute relative to the running total so far (e.g. 200 + 10% = 220)
      if (numTok.isPercent) {
        const runningBase = evaluateAddSub(values, ops);
        values.push(runningBase * (rawNum / 100));
      } else {
        values.push(rawNum);
      }
      ops.push(op);
    }

    idx += 2;
  }

  const result = evaluateAddSub(values, ops);
  if (!Number.isFinite(result)) {
    return { ok: false, error: 'Overflow' };
  }

  return {
    ok: true,
    value: Object.is(result, -0) ? 0 : result,
    formatted: formatResultNumber(result),
  };
}

function evaluateAddSub(values: number[], ops: Operator[]): number {
  let total = values[0] ?? 0;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const next = values[i + 1] ?? 0;
    total = op === '+' ? total + next : total - next;
  }
  return total;
}

/**
 * Extracts the last binary operator and operand so repeated "=" presses repeat the last operation.
 */
export function extractRepeatOperation(expression: string): RepeatOperation | null {
  const tokens = tokenize(expression);
  if (tokens.length < 3) return null;

  const last = tokens[tokens.length - 1];
  const op = tokens[tokens.length - 2];
  if (last.type === 'number' && op.type === 'op') {
    const operandText = last.isPercent ? `${last.value}%` : last.value;
    return {
      operator: op.value as Operator,
      operand: operandText,
    };
  }
  return null;
}

/**
 * Returns the active (last) number token range inside the expression for decimal / negate checks.
 */
export function getLastNumberSegment(expression: string): {
  start: number;
  segment: string;
} {
  let lastOpIndex = -1;
  for (let i = expression.length - 1; i >= 0; i--) {
    const ch = expression[i];
    if (isOperator(ch)) {
      // Allow unary minus attached to the start of the expression or right after another operator
      if (ch === '−' && (i === 0 || isOperator(expression[i - 1]))) {
        continue;
      }
      lastOpIndex = i;
      break;
    }
  }
  const start = lastOpIndex + 1;
  return { start, segment: expression.slice(start) };
}

/**
 * Returns true if the expression contains at least one binary operator (so live preview is helpful).
 */
export function hasBinaryOperation(expression: string): boolean {
  const tokens = tokenize(expression);
  return tokens.length >= 3;
}

/**
 * Toggles the sign of the current trailing number token safely.
 */
export function toggleSignInExpression(expression: string): string {
  if (!expression || expression === '0') {
    return '0';
  }

  // If ending with an operator, do nothing or keep clean
  if (isOperator(expression[expression.length - 1])) {
    return expression;
  }

  const { start, segment } = getLastNumberSegment(expression);
  if (!segment || segment === '0') {
    return expression;
  }

  const prefix = expression.slice(0, start);
  if (segment.startsWith('−') || segment.startsWith('-')) {
    return prefix + segment.slice(1);
  }
  if (prefix.endsWith('−')) {
    return prefix.slice(0, -1) + '+' + segment;
  }
  if (prefix.endsWith('+')) {
    return prefix.slice(0, -1) + '−' + segment;
  }
  return prefix + '−' + segment;
}

/**
 * Checks whether the expression ends with a trailing operator.
 */
export function endsWithOperator(expression: string): boolean {
  if (!expression) return false;
  return isOperator(expression[expression.length - 1]);
}

/**
 * Produces a neat expression string for history entries (e.g. "1,250 + 350").
 */
export function formatExpressionForHistory(expression: string): string {
  return formatDisplayText(expression)
    .replace(/\+/g, ' + ')
    .replace(/×/g, ' × ')
    .replace(/÷/g, ' ÷ ')
    .replace(/([0-9%])−/g, '$1 − ');
}

/**
 * Formats expression cleanly with comfortable spacing around binary operators for the live display.
 */
export function formatExpressionForDisplay(expression: string): string {
  if (!expression) return '0';
  const tokens = tokenize(expression);
  if (tokens.length === 0) {
    return formatDisplayText(expression);
  }

  const trailingOp =
    endsWithOperator(expression) && tokens[tokens.length - 1]?.type !== 'op'
      ? expression[expression.length - 1]
      : '';

  // Format each token cleanly while preserving in-progress typing (like trailing decimal "12.")
  let result = '';
  let i = 0;
  const expr = expression.replace(/,/g, '');

  while (i < expr.length) {
    const ch = expr[i];
    const prevChar = i > 0 ? expr[i - 1] : '';
    const isUnaryMinus =
      (ch === '-' || ch === '−') &&
      (i === 0 || isOperator(prevChar) || prevChar === 'e' || prevChar === 'E');

    if (isUnaryMinus || /[\d.]/.test(ch)) {
      let numStr = '';
      if (isUnaryMinus) {
        numStr += '−';
        i++;
      }
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        numStr += expr[i];
        i++;
      }
      if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E')) {
        numStr += expr[i];
        i++;
        if (i < expr.length && (expr[i] === '+' || expr[i] === '-' || expr[i] === '−')) {
          numStr += expr[i] === '-' ? '−' : expr[i];
          i++;
        }
        while (i < expr.length && /\d/.test(expr[i])) {
          numStr += expr[i];
          i++;
        }
      }

      // Group integer portion with commas, keep trailing dot or decimals intact
      const isNeg = numStr.startsWith('−');
      const unsigned = isNeg ? numStr.slice(1) : numStr;
      if (unsigned.includes('e') || unsigned.includes('E')) {
        result += (isNeg ? '−' : '') + unsigned;
      } else {
        const dotIdx = unsigned.indexOf('.');
        if (dotIdx >= 0) {
          const intPart = unsigned.slice(0, dotIdx);
          const decPart = unsigned.slice(dotIdx + 1);
          const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
          result += `${isNeg ? '−' : ''}${groupedInt}.${decPart}`;
        } else {
          const groupedInt = unsigned.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
          result += `${isNeg ? '−' : ''}${groupedInt}`;
        }
      }
      continue;
    }

    if (ch === '%') {
      result += '%';
      i++;
      continue;
    }

    if (isOperator(ch)) {
      result += ` ${ch} `;
      i++;
      continue;
    }

    result += ch;
    i++;
  }

  return trailingOp ? `${result.trimEnd()} ${trailingOp} ` : result.trimStart();
}
