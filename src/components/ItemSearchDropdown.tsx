import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { ItemBarang } from '../code/daftar-barang';
import {
  ensureElementInVisualViewport,
  getVisualViewportMetrics,
} from '../hooks/useVisualViewportKeyboard';

interface ItemSearchDropdownProps {
  value: string;
  onChange: (value: string, itemObj?: ItemBarang) => void;
  items: ItemBarang[];
  placeholder?: string;
  required?: boolean;
}

export const ItemSearchDropdown: React.FC<ItemSearchDropdownProps> = ({
  value,
  onChange,
  items,
  placeholder = 'Cari / Pilih barang',
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(value);
  const [placement, setPlacement] = useState<{ openUpward: boolean; maxHeight: number }>({
    openUpward: false,
    maxHeight: 256,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSearchTerm(value);
  }, [value]);

  const updateDropdownPlacement = useCallback(() => {
    if (!containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const { visibleTop, visibleBottom } = getVisualViewportMetrics();

    const spaceBelow = Math.max(0, visibleBottom - rect.bottom - 10);
    const spaceAbove = Math.max(0, rect.top - visibleTop - 10);

    const openUpward = spaceBelow < 165 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(112, Math.min(256, Math.floor(availableSpace)));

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
    const timer = window.setTimeout(updateDropdownPlacement, 220);

    const vv = window.visualViewport;
    window.addEventListener('scroll', updateDropdownPlacement, { passive: true });
    window.addEventListener('resize', updateDropdownPlacement);
    vv?.addEventListener('resize', updateDropdownPlacement);
    vv?.addEventListener('scroll', updateDropdownPlacement);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', updateDropdownPlacement);
      window.removeEventListener('resize', updateDropdownPlacement);
      vv?.removeEventListener('resize', updateDropdownPlacement);
      vv?.removeEventListener('scroll', updateDropdownPlacement);
    };
  }, [isOpen, searchTerm, updateDropdownPlacement]);

  const filteredItems = items.filter((item) => {
    const q = (searchTerm || '').toLowerCase().trim();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.code && item.code.toLowerCase().includes(q)) ||
      (item.category && item.category.toLowerCase().includes(q))
    );
  });

  const handleSelect = (item: ItemBarang) => {
    onChange(item.name, item);
    setSearchTerm(item.name);
    setIsOpen(false);
  };

  const handleInputFocus = () => {
    setIsOpen(true);
    window.requestAnimationFrame(() => {
      ensureElementInVisualViewport(inputRef.current, {
        topPadding: 20,
        bottomPadding: 28,
        smooth: true,
      });
      updateDropdownPlacement();
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setSearchTerm(text);
    onChange(text);
    if (!isOpen) setIsOpen(true);
    window.requestAnimationFrame(() => {
      ensureElementInVisualViewport(inputRef.current, {
        topPadding: 20,
        bottomPadding: 28,
        smooth: true,
      });
      updateDropdownPlacement();
    });
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Input box with rounded corners (melengkung) */}
      <div className="flex items-center w-full bg-white border border-stone-800 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all">
        <input
          ref={inputRef}
          type="text"
          required={required}
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          placeholder={placeholder}
          className="w-full px-3 py-2 text-base sm:text-sm text-stone-900 bg-transparent placeholder-stone-400 focus:outline-none"
        />

        {/* Dropdown Arrow Button */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setIsOpen((prev) => !prev)}
          className="px-3 py-2 flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-stone-100 border-l border-stone-300 transition-colors select-none"
          title="Buka daftar barang"
        >
          <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Dropdown Menu positioned cleanly above or below without covering the active input */}
      {isOpen && (
        <div
          style={{ maxHeight: `${placement.maxHeight}px` }}
          className={`absolute left-0 right-0 ${
            placement.openUpward ? 'bottom-full mb-1' : 'top-full mt-1'
          } overflow-y-auto overscroll-contain bg-white border border-stone-400 shadow-xl rounded-lg z-50`}
        >
          <div className="divide-y divide-stone-100">
            {filteredItems.length > 0 ? (
              filteredItems.map((item, idx) => {
                const isSelected = item.name.toLowerCase() === value.toLowerCase();
                return (
                  <button
                    key={`${item.name}-${idx}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelect(item)}
                    className={`w-full text-left px-3 py-2 hover:bg-stone-100 transition-colors flex items-center justify-between gap-2 ${
                      isSelected ? 'bg-blue-50 font-semibold' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-stone-900 truncate">{item.name}</p>
                      {(item.code || item.category || item.defaultUnit) && (
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-stone-500">
                          {item.code && (
                            <span className="font-mono text-[11px] bg-stone-100 px-1 py-0.2 rounded text-stone-600">
                              {item.code}
                            </span>
                          )}
                          {item.category && <span>• {item.category}</span>}
                          {item.defaultUnit && (
                            <span className="text-emerald-700 font-medium">
                              • Satuan: {item.defaultUnit}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                  </button>
                );
              })
            ) : (
              <div className="p-3 text-center text-xs text-stone-500">
                Tidak ada barang yang cocok dengan "{searchTerm}".
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
