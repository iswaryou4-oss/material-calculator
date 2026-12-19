import React from 'react';
import { Trash2, X, Clock, Download } from 'lucide-react';
import { HistoryItem } from '../types/calculator';
import { formatDisplayText } from '../utils/calculatorEngine';

interface HistoryListProps {
  items: HistoryItem[];
  onSelect: (item: HistoryItem) => void;
  onClear: () => void;
  memoryValue: number;
  hasMemory: boolean;
  onRecallMemory: () => void;
  onClearMemory: () => void;
  variant: 'sheet' | 'panel';
  onClose?: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function HistoryContent({
  items,
  onSelect,
  onClear,
  memoryValue,
  hasMemory,
  onRecallMemory,
  onClearMemory,
  variant,
  onClose,
}: HistoryListProps) {
  const formattedMemory = formatDisplayText(String(Number(memoryValue.toPrecision(12))));

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3E7EE]/80 shrink-0">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[17px] font-semibold text-[#1F1F1F] tracking-[-0.015em]">
            History
          </h2>
          {items.length > 0 && (
            <span className="text-[13px] font-normal text-[#5F6368] tabular-nums">
              · {items.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear calculation history"
              className="min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-[13px] font-medium text-[#5F6368] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-[15px] h-[15px]" strokeWidth={1.8} />
              <span>Clear</span>
            </button>
          )}
          {variant === 'sheet' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close history"
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] active:scale-[0.95] transition-all cursor-pointer"
            >
              <X className="w-[20px] h-[20px]" strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>

      {/* Stored Memory summary row */}
      <div className="px-6 py-3.5 border-b border-[#E3E7EE]/60 flex items-center justify-between gap-3 shrink-0 bg-[#F9FAFC]">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[#5F6368]">Stored memory</p>
          <p className="text-[18px] font-medium text-[#1F1F1F] tabular-nums truncate mt-0.5">
            {hasMemory ? formattedMemory : 'Empty'}
          </p>
        </div>
        {hasMemory && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRecallMemory}
              className="min-h-[36px] px-3 rounded-full bg-[#D3E3FD] text-[#041E49] text-[12px] font-semibold hover:bg-[#C2D8FB] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
            >
              Recall
            </button>
            <button
              type="button"
              onClick={onClearMemory}
              className="min-h-[36px] px-3 rounded-full bg-[#E8EDF5] text-[#444746] text-[12px] font-medium hover:bg-[#DCE3EE] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* History list */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center h-full min-h-[200px] px-6 py-10">
            <div className="w-12 h-12 rounded-full bg-[#F0F4F9] flex items-center justify-center mb-3">
              <Clock className="w-5 h-5 text-[#5F6368]" strokeWidth={1.7} />
            </div>
            <p className="text-[14px] font-medium text-[#1F1F1F]">
              No calculations yet
            </p>
            <p className="text-[13px] text-[#5F6368] mt-1 max-w-[220px]">
              Your completed expressions will appear here for quick recall.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F0F2F6]">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="w-full text-right px-3 py-3.5 rounded-2xl hover:bg-[#F3F5F8] active:bg-[#E8EDF5] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-[11px] font-normal text-[#80868B] tabular-nums">
                      {formatTime(item.timestamp)}
                    </span>
                    <span className="text-[14px] font-normal text-[#5F6368] tabular-nums truncate">
                      {item.expression} =
                    </span>
                  </div>
                  <div className="text-[22px] font-medium text-[#1F1F1F] group-hover:text-[#0B57D0] transition-colors tabular-nums truncate">
                    {formatDisplayText(item.result)}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer download button */}
      <div className="p-3 border-t border-[#E3E7EE]/80 shrink-0 bg-[#F9FAFC]">
        <a
          href="/material-calculator.zip"
          download="material-calculator.zip"
          className="w-full min-h-[42px] px-4 rounded-xl flex items-center justify-center gap-2 text-[13px] font-medium text-[#041E49] bg-[#D3E3FD] hover:bg-[#C2D8FB] active:scale-[0.98] transition-all cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#0B57D0]" strokeWidth={2.2} />
          <span>Download Project Code (.zip)</span>
        </a>
      </div>
    </div>
  );
}

interface MobileHistorySheetProps extends Omit<HistoryListProps, 'variant'> {
  open: boolean;
}

export function MobileHistorySheet({ open, onClose, ...rest }: MobileHistorySheetProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#0F172A]/35 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* Bottom sheet */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Calculation history"
        className="relative z-10 bg-white rounded-t-[28px] max-h-[78dvh] flex flex-col shadow-[0_-12px_40px_rgba(0,0,0,0.12)] animate-sheet-up pb-safe-pad"
      >
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 bg-[#D0D7DE] rounded-full" aria-hidden="true" />
        </div>
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <HistoryContent {...rest} onClose={onClose} variant="sheet" />
        </div>
      </div>
    </div>
  );
}
