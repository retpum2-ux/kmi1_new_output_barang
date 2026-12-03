import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { SatuanUnit } from '../code/daftar-satuan';
import { getVisualViewportMetrics } from '../hooks/useVisualViewportKeyboard';

interface UnitSelectDropdownProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  units: SatuanUnit[];
  hasError?: boolean;
}

export const UnitSelectDropdown: React.FC<UnitSelectDropdownProps> = ({
  id,
  value,
  onChange,
  units,
  hasError = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [placement, setPlacement] = useState<{ openUpward: boolean; maxHeight: number }>({
    openUpward: false,
    maxHeight: 240,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const updateDropdownPlacement = useCallback(() => {
    if (!containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const { visibleTop, visibleBottom } = getVisualViewportMetrics();

    const spaceBelow = Math.max(0, visibleBottom - rect.bottom - 10);
    const spaceAbove = Math.max(0, rect.top - visibleTop - 10);

    const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(116, Math.min(240, Math.floor(availableSpace)));

    setPlacement({ openUpward, maxHeight });
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const currentIdx = units.findIndex((u) => u.code === value);
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);

    updateDropdownPlacement();
    const vv = window.visualViewport;
    window.addEventListener('scroll', updateDropdownPlacement, { passive: true });
    window.addEventListener('resize', updateDropdownPlacement);
    vv?.addEventListener('resize', updateDropdownPlacement);
    vv?.addEventListener('scroll', updateDropdownPlacement);

    return () => {
      window.removeEventListener('scroll', updateDropdownPlacement);
      window.removeEventListener('resize', updateDropdownPlacement);
      vv?.removeEventListener('resize', updateDropdownPlacement);
      vv?.removeEventListener('scroll', updateDropdownPlacement);
    };
  }, [isOpen, units, value, updateDropdownPlacement]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !listRef.current) return;
    const activeOption = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
    activeOption?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex, isOpen]);

  const handleSelect = (unitCode: string) => {
    onChange(unitCode);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (units.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % units.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (units.length > 0) {
        setHighlightedIndex((prev) => (prev <= 0 ? units.length - 1 : prev - 1));
      }
      return;
    }

    if ((e.key === 'Enter' || e.key === ' ') && isOpen && highlightedIndex >= 0 && units[highlightedIndex]) {
      e.preventDefault();
      handleSelect(units[highlightedIndex].code);
    }
  };

  const displayText = value ? value : 'U/M';
  const listboxId = id ? `${id}-listbox` : undefined;

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-invalid={hasError}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 bg-white border rounded-lg hover:bg-stone-50 focus:outline-none focus:ring-2 font-mono text-sm font-bold tracking-wider text-stone-800 transition-colors select-none cursor-pointer ${
          hasError
            ? 'border-red-600 focus:ring-red-500/30'
            : 'border-stone-800 focus:ring-blue-500 focus:border-blue-600'
        }`}
        title="Pilih satuan"
      >
        <span className="flex-1 text-center truncate">{displayText}</span>
        <ChevronDown
          className={`w-4 h-4 ml-1 text-stone-600 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          style={{ maxHeight: `${placement.maxHeight}px` }}
          className={`absolute right-0 ${
            placement.openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } min-w-full w-60 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain bg-white border border-stone-400 shadow-xl rounded-xl z-50`}
        >
          <div ref={listRef} className="divide-y divide-stone-100">
            {units.map((unit, idx) => {
              const isSelected = unit.code === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={unit.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelect(unit.code)}
                  className={`w-full min-h-[44px] text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 font-semibold'
                      : isHighlighted
                      ? 'bg-stone-100'
                      : 'hover:bg-stone-50'
                  }`}
                >
                  <div className="min-w-0 flex items-baseline gap-2">
                    <span className="font-mono font-bold text-xs text-stone-900 shrink-0">
                      {unit.code}
                    </span>
                    <span className="text-xs text-stone-600 truncate">{unit.name}</span>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
