import React, { useEffect, useRef, useState } from 'react';
import { History, Copy, Check, Download } from 'lucide-react';
import { formatDisplayText, formatExpressionForDisplay } from '../utils/calculatorEngine';

interface DisplayAreaProps {
  expression: string;
  preview: string | null;
  error: string | null;
  justEvaluated: boolean;
  lastExpression: string | null;
  memoryValue: number;
  hasMemory: boolean;
  historyCount: number;
  onOpenHistory: () => void;
  onRecallMemory: () => void;
}

function getMainFontSizeClass(text: string): string {
  const len = text.length;
  if (len <= 9) return 'text-[52px] sm:text-[58px] leading-[1.08]';
  if (len <= 13) return 'text-[42px] sm:text-[46px] leading-[1.12]';
  if (len <= 17) return 'text-[34px] sm:text-[36px] leading-[1.16]';
  if (len <= 22) return 'text-[28px] sm:text-[30px] leading-[1.2]';
  return 'text-[24px] sm:text-[26px] leading-[1.22]';
}

export function DisplayArea({
  expression,
  preview,
  error,
  justEvaluated,
  lastExpression,
  memoryValue,
  hasMemory,
  historyCount,
  onOpenHistory,
  onRecallMemory,
}: DisplayAreaProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const formattedMain = formatExpressionForDisplay(expression);
  const formattedMemory = formatDisplayText(String(Number(memoryValue.toPrecision(12))));
  const formattedPreview = preview !== null ? formatDisplayText(preview) : null;

  // Keep the end of long expressions scrolled into view
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [formattedMain]);

  const handleCopy = async () => {
    const textToCopy = error ? '' : (preview && !justEvaluated ? preview : expression);
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy.replace(/−/g, '-'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  return (
    <div className="relative flex flex-col justify-between px-5 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6 bg-white rounded-b-[28px] lg:rounded-t-[32px] lg:rounded-b-none select-none min-h-[210px] sm:min-h-[230px]">
      {/* Subtle top action row: unboxed memory readout + mobile history trigger + copy */}
      <div className="flex items-center justify-between gap-3 min-h-[44px]">
        <div className="flex items-center gap-2 min-w-0">
          {hasMemory ? (
            <button
              type="button"
              onClick={onRecallMemory}
              title="Recall stored memory"
              className="flex items-center gap-1.5 min-h-[36px] px-2 -ml-2 rounded-lg text-[13px] font-medium text-[#0B57D0] hover:bg-[#F0F4F9] active:scale-[0.97] transition-all cursor-pointer truncate tabular-nums"
            >
              <span className="font-semibold">M</span>
              <span aria-hidden="true" className="text-[#9AA0A6]">·</span>
              <span className="truncate max-w-[140px]">{formattedMemory}</span>
            </button>
          ) : (
            <span className="text-[13px] font-medium text-[#5F6368] tracking-[-0.01em] whitespace-nowrap">
              Calculator
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!error && (expression !== '0' || justEvaluated) && (
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? 'Copied result' : 'Copy display value'}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] active:scale-[0.94] transition-all cursor-pointer"
            >
              {copied ? (
                <Check className="w-[18px] h-[18px] text-[#0B57D0]" strokeWidth={2.2} />
              ) : (
                <Copy className="w-[18px] h-[18px]" strokeWidth={1.8} />
              )}
            </button>
          )}

          {/* Download project source ZIP */}
          <a
            href="/material-calculator.zip"
            download="material-calculator.zip"
            aria-label="Download project ZIP"
            title="Download project ZIP"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] active:scale-[0.94] transition-all cursor-pointer"
          >
            <Download className="w-[18px] h-[18px]" strokeWidth={1.8} />
          </a>

          {/* History sheet toggle — shown on mobile/tablet where side panel is collapsed */}
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={`Open calculation history (${historyCount} items)`}
            className="lg:hidden min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] active:scale-[0.94] transition-all cursor-pointer"
          >
            <History className="w-[20px] h-[20px]" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {/* Main numerical readout area */}
      <div className="flex flex-col items-end justify-end gap-1.5 mt-4 min-h-[120px]">
        {/* Quiet prior expression line after pressing = */}
        <div className="w-full text-right min-h-[26px] overflow-x-auto no-scrollbar whitespace-nowrap">
          {justEvaluated && lastExpression && !error ? (
            <span className="text-[16px] sm:text-[17px] font-normal text-[#5F6368] tabular-nums">
              {lastExpression} =
            </span>
          ) : copied ? (
            <span className="text-[13px] font-medium text-[#0B57D0]">
              Copied to clipboard
            </span>
          ) : null}
        </div>

        {/* Active expression or evaluated result */}
        <div
          ref={scrollRef}
          role="region"
          aria-label="Calculator display"
          aria-live="polite"
          className="w-full overflow-x-auto no-scrollbar text-right whitespace-nowrap"
        >
          {error ? (
            <span className="text-[28px] sm:text-[32px] font-medium text-[#B3261E] tracking-[-0.02em]">
              {error}
            </span>
          ) : (
            <span
              key={justEvaluated ? `res-${expression}` : 'expr'}
              className={[
                'inline-block font-normal tracking-[-0.025em] text-[#1F1F1F] tabular-nums transition-all duration-150',
                justEvaluated ? 'animate-result-pop font-medium' : '',
                getMainFontSizeClass(formattedMain),
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {formattedMain}
            </span>
          )}
        </div>

        {/* Live preview line while entering an expression */}
        <div className="w-full text-right min-h-[32px] overflow-x-auto no-scrollbar whitespace-nowrap">
          {!error && !justEvaluated && formattedPreview !== null ? (
            <span className="text-[22px] sm:text-[24px] font-normal text-[#5F6368] tabular-nums">
              {formattedPreview}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
