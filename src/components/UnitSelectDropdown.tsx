import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { SatuanUnit } from '../code/daftar-satuan';
import { getVisualViewportMetrics } from '../hooks/useVisualViewportKeyboard';

interface UnitSelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  units: SatuanUnit[];
}

export const UnitSelectDropdown: React.FC<UnitSelectDropdownProps> = ({
  value,
  onChange,
  units,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<{ openUpward: boolean; maxHeight: number }>({
    openUpward: false,
    maxHeight: 240,
  });
  const containerRef = useRef<HTMLDivElement>(null);

  const updateDropdownPlacement = useCallback(() => {
    if (!containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const { visibleTop, visibleBottom } = getVisualViewportMetrics();

    const spaceBelow = Math.max(0, visibleBottom - rect.bottom - 10);
    const spaceAbove = Math.max(0, rect.top - visibleTop - 10);

    const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(112, Math.min(240, Math.floor(availableSpace)));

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
  }, [isOpen, updateDropdownPlacement]);

  const handleSelect = (unitCode: string) => {
    onChange(unitCode);
    setIsOpen(false);
  };

  const displayText = value ? value : 'U/M';

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger styled with rounded corners without brackets */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between px-3 py-2 bg-white border border-stone-800 rounded-lg hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm font-bold tracking-wider text-stone-800 text-center transition-colors select-none"
        title="Pilih satuan U/M"
      >
        <span className="w-full text-center">{displayText}</span>
        <ChevronDown className={`w-3.5 h-3.5 ml-1 text-stone-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu positioned cleanly above or below within visualViewport */}
      {isOpen && (
        <div
          style={{ maxHeight: `${placement.maxHeight}px` }}
          className={`absolute right-0 ${
            placement.openUpward ? 'bottom-full mb-1' : 'top-full mt-1'
          } w-56 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain bg-white border border-stone-400 shadow-xl rounded-lg z-50`}
        >
          <div className="divide-y divide-stone-100">
            {units.map((unit) => {
              const isSelected = unit.code === value;
              return (
                <button
                  key={unit.code}
                  type="button"
                  onClick={() => handleSelect(unit.code)}
                  className={`w-full text-left px-3 py-2 hover:bg-stone-100 flex items-center justify-between transition-colors ${
                    isSelected ? 'bg-blue-50 font-semibold' : ''
                  }`}
                >
                  <div>
                    <span className="font-mono font-bold text-xs bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                      {unit.code}
                    </span>
                    <span className="ml-2 text-xs text-stone-600">
                      {unit.name}
                    </span>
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
