import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';
import { ItemBarang } from '../code/daftar-barang';
import {
  ensureElementInVisualViewport,
  getVisualViewportMetrics,
} from '../hooks/useVisualViewportKeyboard';

interface ItemSearchDropdownProps {
  id?: string;
  value: string;
  onChange: (value: string, itemObj?: ItemBarang) => void;
  items: ItemBarang[];
  placeholder?: string;
  required?: boolean;
  hasError?: boolean;
  ariaDescribedBy?: string;
}

export const ItemSearchDropdown: React.FC<ItemSearchDropdownProps> = ({
  id,
  value,
  onChange,
  items,
  placeholder = 'Cari atau ketik nama barang...',
  required = false,
  hasError = false,
  ariaDescribedBy,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(value);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [placement, setPlacement] = useState<{ openUpward: boolean; maxHeight: number }>({
    openUpward: false,
    maxHeight: 256,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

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
    const maxHeight = Math.max(116, Math.min(256, Math.floor(availableSpace)));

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

  const filteredItems = useMemo(() => {
    const q = (searchTerm || '').toLowerCase().trim();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.code && item.code.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q))
    );
  }, [items, searchTerm]);

  useEffect(() => {
    setHighlightedIndex(filteredItems.length > 0 && isOpen ? 0 : -1);
  }, [filteredItems.length, isOpen, searchTerm]);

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

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !listRef.current) return;
    const activeOption = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
    activeOption?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex, isOpen]);

  const handleSelect = (item: ItemBarang) => {
    onChange(item.name, item);
    setSearchTerm(item.name);
    setIsOpen(false);
  };

  const handleClear = () => {
    setSearchTerm('');
    onChange('');
    setIsOpen(true);
    inputRef.current?.focus();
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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
      if (filteredItems.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % filteredItems.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (filteredItems.length > 0) {
        setHighlightedIndex((prev) => (prev <= 0 ? filteredItems.length - 1 : prev - 1));
      }
      return;
    }

    if (e.key === 'Enter' && isOpen) {
      e.preventDefault();
      if (highlightedIndex >= 0 && filteredItems[highlightedIndex]) {
        handleSelect(filteredItems[highlightedIndex]);
      } else {
        setIsOpen(false);
      }
    }
  };

  const handleToggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        inputRef.current?.focus();
      }
      return next;
    });
  };

  const listboxId = id ? `${id}-listbox` : undefined;

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        className={`flex items-center w-full bg-white border rounded-lg overflow-hidden transition-colors focus-within:ring-2 ${
          hasError
            ? 'border-red-600 focus-within:ring-red-500/30 focus-within:border-red-600'
            : 'border-stone-800 focus-within:ring-blue-500 focus-within:border-blue-600'
        }`}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-invalid={hasError}
          aria-describedby={ariaDescribedBy}
          required={required}
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          enterKeyHint="next"
          autoComplete="off"
          placeholder={placeholder}
          className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm text-stone-900 bg-transparent placeholder-stone-400 focus:outline-none"
        />

        {searchTerm.length > 0 && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            className="min-w-[40px] min-h-[44px] flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
            aria-label="Hapus pencarian barang"
            title="Hapus teks"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleToggleOpen}
          className="min-w-[44px] min-h-[44px] px-3 flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-stone-100 border-l border-stone-300 transition-colors select-none cursor-pointer"
          aria-label={isOpen ? 'Tutup daftar barang' : 'Buka daftar barang'}
          title={isOpen ? 'Tutup daftar barang' : 'Buka daftar barang'}
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          style={{ maxHeight: `${placement.maxHeight}px` }}
          className={`absolute left-0 right-0 ${
            placement.openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } overflow-y-auto overscroll-contain bg-white border border-stone-400 shadow-xl rounded-xl z-50`}
        >
          <div ref={listRef} className="divide-y divide-stone-100">
            {filteredItems.length > 0 ? (
              filteredItems.map((item, idx) => {
                const isSelected = item.name.toLowerCase() === value.trim().toLowerCase();
                const isHighlighted = idx === highlightedIndex;
                const metadata = [
                  item.code,
                  item.category,
                  item.defaultUnit ? `Satuan ${item.defaultUnit}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <button
                    key={`${item.name}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(item)}
                    className={`w-full min-h-[44px] text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 font-semibold'
                        : isHighlighted
                        ? 'bg-stone-100'
                        : 'hover:bg-stone-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-stone-900 truncate">{item.name}</p>
                      {metadata && (
                        <p className="mt-0.5 text-xs text-stone-500 truncate">{metadata}</p>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                  </button>
                );
              })
            ) : (
              <div className="p-3 text-center space-y-2">
                <p className="text-xs text-stone-500">
                  Tidak ada barang di daftar yang cocok dengan &ldquo;{searchTerm.trim()}&rdquo;.
                </p>
                {searchTerm.trim() && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setIsOpen(false)}
                    className="w-full min-h-[40px] px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Gunakan &ldquo;{searchTerm.trim()}&rdquo;
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
