import React, { useState, useRef } from 'react';
import { ButtonVariant } from '../types/calculator';

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

interface CalcButtonProps {
  label: React.ReactNode;
  ariaLabel: string;
  variant: ButtonVariant;
  onClick: () => void;
  disabled?: boolean;
  isActive?: boolean;
  isKeyboardPressed?: boolean;
  className?: string;
}

export function CalcButton({
  label,
  ariaLabel,
  variant,
  onClick,
  disabled = false,
  isActive = false,
  isKeyboardPressed = false,
  className = '',
}: CalcButtonProps) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = nextId.current++;
    setRipples((prev) => [...prev, { id, x, y, size }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 520);
  };

  const variantClasses: Record<ButtonVariant, string> = {
    memory: disabled
      ? 'bg-transparent text-[#9AA0A6] cursor-default'
      : isActive
        ? 'bg-[#D3E3FD] text-[#041E49] hover:bg-[#C2D8FB]'
        : 'bg-[#F0F4F9] text-[#444746] hover:bg-[#E4EBF4]',
    utility:
      'bg-[#E6ECF5] text-[#1F2937] hover:bg-[#DAE3F0]',
    operator: isActive
      ? 'bg-[#0B57D0] text-white hover:bg-[#0847AD]'
      : 'bg-[#D3E3FD] text-[#041E49] hover:bg-[#C2D8FB]',
    digit:
      'bg-[#F3F5F8] text-[#1F1F1F] hover:bg-[#E9EDF3]',
    equals:
      'bg-[#0B57D0] text-white hover:bg-[#0847AD] shadow-[0_6px_18px_-4px_rgba(11,87,208,0.42)]',
  };

  const rippleColor =
    variant === 'equals' || (variant === 'operator' && isActive)
      ? 'bg-white'
      : variant === 'operator'
        ? 'bg-[#0B57D0]'
        : 'bg-[#444746]';

  const shapeClasses =
    variant === 'memory'
      ? 'rounded-full text-[13px] font-semibold tracking-[0.02em] min-h-[44px]'
      : variant === 'equals'
        ? 'rounded-[26px] text-[28px] font-medium min-h-[56px]'
        : variant === 'operator'
          ? 'rounded-[26px] text-[28px] font-normal min-h-[56px]'
          : variant === 'utility'
            ? 'rounded-[26px] text-[20px] font-medium min-h-[56px]'
            : 'rounded-[26px] text-[26px] font-normal min-h-[56px]';

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onClick={onClick}
      className={[
        'relative overflow-hidden flex items-center justify-center w-full h-full select-none',
        'transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B57D0] focus-visible:ring-offset-2 focus-visible:ring-offset-white',
        disabled ? '' : 'active:scale-[0.94] cursor-pointer',
        isKeyboardPressed ? 'scale-[0.94] brightness-[0.95]' : '',
        shapeClasses,
        variantClasses[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="relative z-10 flex items-center justify-center leading-none tabular-nums">
        {label}
      </span>
      {ripples.map((r) => (
        <span
          key={r.id}
          className={`m3-ripple-circle ${rippleColor}`}
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size,
          }}
        />
      ))}
    </button>
  );
}
