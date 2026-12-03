import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  HelpCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import { ItemEntryPengambilan, PengambilanFormData } from '../types';
import { ItemSearchDropdown } from './ItemSearchDropdown';
import { UnitSelectDropdown } from './UnitSelectDropdown';
import { DAFTAR_BARANG, ItemBarang } from '../code/daftar-barang';
import { DAFTAR_SATUAN, SatuanUnit } from '../code/daftar-satuan';
import { PanduanPengisianModal } from './PanduanPengisianModal';
import {
  ensureElementInVisualViewport,
  useVisualViewportKeyboard,
} from '../hooks/useVisualViewportKeyboard';

interface PengambilanPageProps {
  onBack?: () => void;
  onSubmit: (
    formData: PengambilanFormData
  ) => Promise<{ success: boolean; synced: boolean; message: string }>;
}

interface ItemFieldError {
  barang?: string;
  qty?: string;
  unit?: string;
  keterangan?: string;
}

interface FormErrors {
  tanggal?: string;
  mesin?: string;
  namaPengambil?: string;
  items: Record<string, ItemFieldError>;
}

const DRAFT_STORAGE_KEY = 'kmi_pengambilan_draft_v1';

function getLocalTodayString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createEmptyItem(defaultUnit: string): ItemEntryPengambilan {
  return {
    id: `item-entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    barang: '',
    qty: '',
    unit: defaultUnit,
    keterangan: '',
  };
}

export const PengambilanPage: React.FC<PengambilanPageProps> = ({
  onBack,
  onSubmit,
}) => {
  const defaultUnitCode = DAFTAR_SATUAN[0]?.code || 'PCS';

  const loadInitialDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const validItems =
            Array.isArray(parsed.itemList) && parsed.itemList.length > 0
              ? parsed.itemList.map((it: Partial<ItemEntryPengambilan>, idx: number) => ({
                  id: it.id || `item-entry-${Date.now()}-${idx}`,
                  barang: typeof it.barang === 'string' ? it.barang : '',
                  qty: it.qty !== undefined && it.qty !== null ? String(it.qty) : '',
                  unit: typeof it.unit === 'string' && it.unit ? it.unit : defaultUnitCode,
                  keterangan: typeof it.keterangan === 'string' ? it.keterangan : '',
                }))
              : [createEmptyItem(defaultUnitCode)];

          return {
            tanggal:
              typeof parsed.tanggal === 'string' && parsed.tanggal
                ? parsed.tanggal
                : getLocalTodayString(),
            mesin: typeof parsed.mesin === 'string' ? parsed.mesin : '',
            namaPengambil:
              typeof parsed.namaPengambil === 'string' ? parsed.namaPengambil : '',
            itemList: validItems,
          };
        }
      }
    } catch {
      // Ignore malformed draft
    }

    return {
      tanggal: getLocalTodayString(),
      mesin: '',
      namaPengambil: '',
      itemList: [createEmptyItem(defaultUnitCode)],
    };
  };

  const initialDraft = useRef(loadInitialDraft());

  const [tanggal, setTanggal] = useState<string>(initialDraft.current.tanggal);
  const [mesin, setMesin] = useState<string>(initialDraft.current.mesin);
  const [namaPengambil, setNamaPengambil] = useState<string>(
    initialDraft.current.namaPengambil
  );

  const [itemsList, setItemsList] = useState<ItemBarang[]>(DAFTAR_BARANG);
  const [unitsList, setUnitsList] = useState<SatuanUnit[]>(DAFTAR_SATUAN);
  const [itemList, setItemList] = useState<ItemEntryPengambilan[]>(
    initialDraft.current.itemList
  );

  const [errors, setErrors] = useState<FormErrors>({ items: {} });
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitFeedback, setSubmitFeedback] = useState<{
    success: boolean;
    synced: boolean;
    message: string;
  } | null>(null);
  const [isPanduanOpen, setIsPanduanOpen] = useState<boolean>(false);
  const [deletedBanner, setDeletedBanner] = useState<{
    item: ItemEntryPengambilan;
    index: number;
    label: string;
  } | null>(null);

  const pageContainerRef = useRef<HTMLDivElement>(null);
  const itemCardsRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const deleteUndoTimerRef = useRef<number | null>(null);

  const { keyboardInset } = useVisualViewportKeyboard(pageContainerRef);

  useEffect(() => {
    fetch('/api/csv/daftar-barang')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setItemsList(data);
      })
      .catch(() => {});

    fetch('/api/csv/daftar-satuan')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setUnitsList(data);
      })
      .catch(() => {});
  }, []);

  // Persist in-progress form draft to protect against accidental refresh
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ tanggal, mesin, namaPengambil, itemList })
      );
    } catch {
      // Ignore quota errors
    }
  }, [tanggal, mesin, namaPengambil, itemList]);

  useEffect(() => {
    return () => {
      if (deleteUndoTimerRef.current) {
        window.clearTimeout(deleteUndoTimerRef.current);
      }
    };
  }, []);

  const currentDefaultUnit = unitsList[0]?.code || 'PCS';

  const hasFormContent =
    mesin.trim().length > 0 ||
    namaPengambil.trim().length > 0 ||
    itemList.length > 1 ||
    itemList.some(
      (it) =>
        it.barang.trim().length > 0 ||
        String(it.qty).trim().length > 0 ||
        it.keterangan.trim().length > 0
    );

  const clearFieldError = (field: 'tanggal' | 'mesin' | 'namaPengambil') => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const clearItemError = (itemId: string, field: keyof ItemFieldError) => {
    setErrors((prev) => {
      const current = prev.items[itemId];
      if (!current || !current[field]) return prev;
      const updatedItemErr = { ...current };
      delete updatedItemErr[field];
      const nextItems = { ...prev.items };
      if (Object.keys(updatedItemErr).length === 0) {
        delete nextItems[itemId];
      } else {
        nextItems[itemId] = updatedItemErr;
      }
      return { ...prev, items: nextItems };
    });
  };

  const handleAddItem = () => {
    setItemList((prev) => [...prev, createEmptyItem(currentDefaultUnit)]);
    window.requestAnimationFrame(() => {
      const lastCard = itemCardsRef.current?.lastElementChild as HTMLElement | null;
      if (lastCard) {
        ensureElementInVisualViewport(lastCard, {
          topPadding: 16,
          bottomPadding: 24,
          smooth: true,
        });
      }
    });
  };

  const handleRemoveItem = (index: number) => {
    if (itemList.length <= 1) return;
    const removed = itemList[index];
    const hasEnteredData =
      removed.barang.trim() !== '' ||
      String(removed.qty).trim() !== '' ||
      removed.keterangan.trim() !== '';

    setItemList((prev) => prev.filter((_, i) => i !== index));
    setErrors((prev) => {
      if (!prev.items[removed.id]) return prev;
      const nextItems = { ...prev.items };
      delete nextItems[removed.id];
      return { ...prev, items: nextItems };
    });

    if (hasEnteredData) {
      if (deleteUndoTimerRef.current) {
        window.clearTimeout(deleteUndoTimerRef.current);
      }
      setDeletedBanner({
        item: removed,
        index,
        label: removed.barang.trim() || `Barang ${index + 1}`,
      });
      deleteUndoTimerRef.current = window.setTimeout(() => {
        setDeletedBanner(null);
      }, 8000);
    }
  };

  const handleUndoRemove = () => {
    if (!deletedBanner) return;
    if (deleteUndoTimerRef.current) {
      window.clearTimeout(deleteUndoTimerRef.current);
    }
    const { item, index } = deletedBanner;
    setItemList((prev) => {
      const copy = [...prev];
      const insertAt = Math.min(index, copy.length);
      copy.splice(insertAt, 0, item);
      return copy;
    });
    setDeletedBanner(null);
  };

  const handleUpdateItem = (
    index: number,
    field: keyof ItemEntryPengambilan,
    val: string | number,
    itemObj?: ItemBarang
  ) => {
    const targetId = itemList[index]?.id;
    setItemList((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };

      if (field === 'barang' && itemObj?.defaultUnit) {
        copy[index].unit = itemObj.defaultUnit;
        if (targetId) clearItemError(targetId, 'unit');
      }

      return copy;
    });

    if (
      targetId &&
      (field === 'barang' ||
        field === 'qty' ||
        field === 'unit' ||
        field === 'keterangan')
    ) {
      clearItemError(targetId, field);
    }
  };

  const handleResetForm = () => {
    setTanggal(getLocalTodayString());
    setMesin('');
    setNamaPengambil('');
    setItemList([createEmptyItem(currentDefaultUnit)]);
    setErrors({ items: {} });
    setHasAttemptedSubmit(false);
    setDeletedBanner(null);
    setSubmitFeedback(null);
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const validateForm = (): { nextErrors: FormErrors; firstErrorId: string | null } => {
    const nextErrors: FormErrors = { items: {} };
    let firstErrorId: string | null = null;

    const markFirst = (id: string) => {
      if (!firstErrorId) firstErrorId = id;
    };

    if (!tanggal || !tanggal.trim()) {
      nextErrors.tanggal = 'Tanggal wajib dipilih.';
      markFirst('field-tanggal');
    }

    if (!mesin || !mesin.trim()) {
      nextErrors.mesin = 'Kode atau nama mesin wajib diisi.';
      markFirst('field-mesin');
    }

    if (!namaPengambil || !namaPengambil.trim()) {
      nextErrors.namaPengambil = 'Nama pengambil barang wajib diisi.';
      markFirst('field-nama-pengambil');
    }

    itemList.forEach((it) => {
      const itemErr: ItemFieldError = {};

      if (!it.barang || !it.barang.trim()) {
        itemErr.barang = 'Pilih atau ketik nama barang.';
        markFirst(`item-${it.id}-barang`);
      }

      const numericQty = Number(it.qty);
      if (
        it.qty === '' ||
        String(it.qty).trim() === '' ||
        Number.isNaN(numericQty) ||
        numericQty <= 0
      ) {
        itemErr.qty = 'Isi jumlah lebih dari 0.';
        markFirst(`item-${it.id}-qty`);
      }

      if (!it.unit || !it.unit.trim()) {
        itemErr.unit = 'Pilih satuan.';
        markFirst(`item-${it.id}-unit`);
      }

      if (!it.keterangan || !it.keterangan.trim()) {
        itemErr.keterangan = 'Keterangan pemakaian wajib diisi.';
        markFirst(`item-${it.id}-keterangan`);
      }

      if (Object.keys(itemErr).length > 0) {
        nextErrors.items[it.id] = itemErr;
      }
    });

    return { nextErrors, firstErrorId };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHasAttemptedSubmit(true);

    const { nextErrors, firstErrorId } = validateForm();
    const hasTopErrors = Boolean(
      nextErrors.tanggal || nextErrors.mesin || nextErrors.namaPengambil
    );
    const hasItemErrors = Object.keys(nextErrors.items).length > 0;

    if (hasTopErrors || hasItemErrors) {
      setErrors(nextErrors);
      setSubmitFeedback(null);

      if (firstErrorId) {
        window.requestAnimationFrame(() => {
          const el = document.getElementById(firstErrorId);
          if (el) {
            el.focus({ preventScroll: true });
            ensureElementInVisualViewport(el, {
              topPadding: 32,
              bottomPadding: 36,
              smooth: true,
            });
          }
        });
      }
      return;
    }

    setErrors({ items: {} });
    setIsSubmitting(true);
    setSubmitFeedback(null);

    const formData: PengambilanFormData = {
      type: 'pengambilan',
      tanggal,
      mesin: mesin.trim(),
      namaPengambil: namaPengambil.trim(),
      items: itemList.map((it) => ({
        ...it,
        barang: it.barang.trim(),
        keterangan: it.keterangan.trim(),
      })),
    };

    try {
      const res = await onSubmit(formData);
      setSubmitFeedback(res);

      if (res.success) {
        setItemList([createEmptyItem(currentDefaultUnit)]);
        setMesin('');
        setNamaPengambil('');
        setHasAttemptedSubmit(false);
        setDeletedBanner(null);
        try {
          localStorage.removeItem(DRAFT_STORAGE_KEY);
        } catch {
          // ignore
        }
      }

      window.requestAnimationFrame(() => {
        feedbackRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Error tidak diketahui';
      setSubmitFeedback({
        success: false,
        synced: false,
        message: `Gagal menyimpan: ${errMsg}`,
      });
      window.requestAnimationFrame(() => {
        feedbackRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalErrorCount =
    (errors.tanggal ? 1 : 0) +
    (errors.mesin ? 1 : 0) +
    (errors.namaPengambil ? 1 : 0) +
    Object.values(errors.items).reduce(
      (sum, itemErr) => sum + Object.keys(itemErr).length,
      0
    );

  return (
    <div
      ref={pageContainerRef}
      style={keyboardInset > 0 ? { paddingBottom: `${keyboardInset + 24}px` } : undefined}
      className="w-full min-h-dvh bg-[#fffaf3] flex flex-col items-center justify-start px-3 pt-2 pb-6 sm:px-6 sm:pt-3 sm:pb-8 transition-[padding] duration-150"
    >
      {onBack && (
        <div className="w-full max-w-2xl mb-2 flex justify-start">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-stone-700 bg-white border border-stone-800 rounded-lg hover:bg-stone-100 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
            title="Kembali"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit}
        className="w-full max-w-2xl sm:border sm:border-stone-400/35 sm:rounded-2xl sm:shadow-2xs p-1 sm:px-7 sm:pb-7 sm:pt-4 relative space-y-4 sm:space-y-5"
      >
        {/* Top bar: Company name & Help trigger + Site code */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold">
          <span className="text-stone-700 font-semibold tracking-wide truncate">
            PT KMI Wire and Cable Tbk
          </span>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsPanduanOpen(true)}
              className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-50 active:bg-stone-100 text-stone-800 border border-stone-800 rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
              title="Buka Petunjuk Isi"
            >
              <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Petunjuk Isi</span>
            </button>

            <span className="text-stone-900 font-bold tracking-wider text-xs sm:text-sm whitespace-nowrap">
              KMI1
            </span>
          </div>
        </div>

        {/* Form Title */}
        <div className="text-center py-1 space-y-0.5">
          <p className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-wider uppercase">
            Form
          </p>
          <h1 className="text-base sm:text-xl font-extrabold text-stone-900 tracking-wide uppercase leading-snug text-balance px-1">
            Pengambilan dan Pemakaian Barang
          </h1>
        </div>

        {/* Submit Feedback Banner */}
        {submitFeedback && (
          <div
            ref={feedbackRef}
            role="status"
            aria-live="polite"
            className={`p-3.5 border text-xs sm:text-sm flex items-start gap-2.5 rounded-xl shadow-2xs ${
              submitFeedback.success
                ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                : 'bg-red-50 border-red-500 text-red-950'
            }`}
          >
            {submitFeedback.success ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 pt-0.5">
              <p className="font-bold leading-snug">{submitFeedback.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setSubmitFeedback(null)}
              className="min-w-[36px] min-h-[36px] -mr-1.5 -mt-1 flex items-center justify-center rounded-lg hover:bg-black/5 text-current/70 hover:text-current transition-colors cursor-pointer shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Primary Form Identity Fields */}
        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="field-tanggal"
              className="block text-sm sm:text-base font-bold text-stone-900 mb-1"
            >
              Tanggal <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="field-tanggal"
              type="date"
              required
              aria-invalid={Boolean(errors.tanggal)}
              aria-describedby={errors.tanggal ? 'err-tanggal' : undefined}
              value={tanggal}
              onChange={(e) => {
                setTanggal(e.target.value);
                clearFieldError('tanggal');
              }}
              className={`w-full min-h-[44px] px-3 py-2 bg-white border rounded-lg text-base sm:text-sm text-stone-900 font-mono tabular-nums focus:outline-none focus:ring-2 transition-colors ${
                errors.tanggal
                  ? 'border-red-600 focus:ring-red-500/30'
                  : 'border-stone-800 focus:ring-blue-500 focus:border-blue-600'
              }`}
            />
            {errors.tanggal && (
              <p id="err-tanggal" className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.tanggal}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="field-mesin"
              className="block text-sm sm:text-base font-bold text-stone-900 mb-1"
            >
              Mesin <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="field-mesin"
              type="text"
              required
              aria-invalid={Boolean(errors.mesin)}
              aria-describedby={errors.mesin ? 'err-mesin' : undefined}
              value={mesin}
              onChange={(e) => {
                setMesin(e.target.value);
                clearFieldError('mesin');
              }}
              enterKeyHint="next"
              autoComplete="off"
              placeholder="Contoh: RBD-01, EXT-02, WORKSHOP"
              className={`w-full min-h-[44px] px-3 py-2 bg-white border rounded-lg text-base sm:text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 transition-colors ${
                errors.mesin
                  ? 'border-red-600 focus:ring-red-500/30'
                  : 'border-stone-800 focus:ring-blue-500 focus:border-blue-600'
              }`}
            />
            {errors.mesin && (
              <p id="err-mesin" className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.mesin}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="field-nama-pengambil"
              className="block text-sm sm:text-base font-bold text-stone-900 mb-1"
            >
              Nama Pengambil <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="field-nama-pengambil"
              type="text"
              required
              aria-invalid={Boolean(errors.namaPengambil)}
              aria-describedby={errors.namaPengambil ? 'err-nama-pengambil' : undefined}
              value={namaPengambil}
              onChange={(e) => {
                setNamaPengambil(e.target.value);
                clearFieldError('namaPengambil');
              }}
              enterKeyHint="next"
              autoComplete="name"
              placeholder="Nama lengkap pengambil barang..."
              className={`w-full min-h-[44px] px-3 py-2 bg-white border rounded-lg text-base sm:text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 transition-colors ${
                errors.namaPengambil
                  ? 'border-red-600 focus:ring-red-500/30'
                  : 'border-stone-800 focus:ring-blue-500 focus:border-blue-600'
              }`}
            />
            {errors.namaPengambil && (
              <p id="err-nama-pengambil" className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.namaPengambil}</span>
              </p>
            )}
          </div>
        </div>

        {/* Undo banner when a populated item card is removed */}
        {deletedBanner && (
          <div
            role="status"
            className="px-3.5 py-2.5 bg-stone-900 text-white rounded-xl flex items-center justify-between gap-3 text-xs sm:text-sm shadow-sm"
          >
            <span className="truncate">
              <strong className="font-semibold">{deletedBanner.label}</strong> dihapus
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleUndoRemove}
                className="min-h-[36px] px-3 py-1 bg-amber-300 hover:bg-amber-200 text-stone-900 font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Urungkan
              </button>
              <button
                type="button"
                onClick={() => setDeletedBanner(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-stone-300 hover:text-white rounded-lg cursor-pointer"
                aria-label="Tutup pemberitahuan hapus"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Item Cards */}
        <div ref={itemCardsRef} className="space-y-4 pt-1">
          {itemList.map((item, index) => {
            const itemErr = errors.items[item.id] || {};
            const isLastCard = index === itemList.length - 1;

            return (
              <div key={item.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 bg-[#f4e2d0] border border-stone-700/60 rounded-md text-sm sm:text-base font-bold text-stone-900">
                    Barang {index + 1}
                  </span>

                  {itemList.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 text-xs text-red-700 hover:text-red-900 font-semibold px-2.5 py-1.5 rounded-lg hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap"
                      title={`Hapus Barang ${index + 1}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>

                <div className="bg-white border-2 border-stone-800 rounded-xl p-3 sm:p-4 space-y-3 shadow-xs">
                  {/* Field: Nama Barang */}
                  <div>
                    <label
                      htmlFor={`item-${item.id}-barang`}
                      className="block text-xs font-bold text-stone-700 mb-1"
                    >
                      Nama Barang <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <ItemSearchDropdown
                      id={`item-${item.id}-barang`}
                      value={item.barang}
                      onChange={(val, itemObj) =>
                        handleUpdateItem(index, 'barang', val, itemObj)
                      }
                      items={itemsList}
                      placeholder="Cari atau ketik nama barang..."
                      required={true}
                      hasError={Boolean(itemErr.barang)}
                      ariaDescribedBy={
                        itemErr.barang ? `err-${item.id}-barang` : undefined
                      }
                    />
                    {itemErr.barang && (
                      <p
                        id={`err-${item.id}-barang`}
                        className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{itemErr.barang}</span>
                      </p>
                    )}
                  </div>

                  {/* Row 2: Qty & Satuan side-by-side even on mobile */}
                  <div className="grid grid-cols-[1fr_120px] sm:grid-cols-2 gap-2.5 sm:gap-3 items-start">
                    <div>
                      <label
                        htmlFor={`item-${item.id}-qty`}
                        className="block text-xs font-bold text-stone-700 mb-1"
                      >
                        Jumlah (Qty) <span className="text-red-600" aria-hidden="true">*</span>
                      </label>
                      <input
                        id={`item-${item.id}-qty`}
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0.001"
                        required
                        aria-invalid={Boolean(itemErr.qty)}
                        aria-describedby={itemErr.qty ? `err-${item.id}-qty` : undefined}
                        value={item.qty}
                        onChange={(e) => handleUpdateItem(index, 'qty', e.target.value)}
                        enterKeyHint="next"
                        placeholder="0"
                        className={`w-full min-h-[44px] px-3 py-2 bg-stone-50 border rounded-lg text-base sm:text-sm text-stone-900 placeholder-stone-400 font-mono tabular-nums focus:outline-none focus:ring-2 transition-colors ${
                          itemErr.qty
                            ? 'border-red-600 focus:ring-red-500/30'
                            : 'border-stone-800 focus:ring-blue-500 focus:border-blue-600'
                        }`}
                      />
                      {itemErr.qty && (
                        <p
                          id={`err-${item.id}-qty`}
                          className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{itemErr.qty}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`item-${item.id}-unit`}
                        className="block text-xs font-bold text-stone-700 mb-1"
                      >
                        Satuan <span className="text-red-600" aria-hidden="true">*</span>
                      </label>
                      <UnitSelectDropdown
                        id={`item-${item.id}-unit`}
                        value={item.unit}
                        onChange={(unitCode) => handleUpdateItem(index, 'unit', unitCode)}
                        units={unitsList}
                        hasError={Boolean(itemErr.unit)}
                      />
                      {itemErr.unit && (
                        <p className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{itemErr.unit}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row 3: Keterangan pemakaian */}
                  <div>
                    <label
                      htmlFor={`item-${item.id}-keterangan`}
                      className="block text-xs font-bold text-stone-700 mb-1"
                    >
                      Keterangan Pemakaian <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`item-${item.id}-keterangan`}
                      type="text"
                      required
                      aria-invalid={Boolean(itemErr.keterangan)}
                      aria-describedby={
                        itemErr.keterangan ? `err-${item.id}-keterangan` : undefined
                      }
                      value={item.keterangan}
                      onChange={(e) =>
                        handleUpdateItem(index, 'keterangan', e.target.value)
                      }
                      enterKeyHint={isLastCard ? 'done' : 'next'}
                      placeholder="Contoh: Pemakaian shift 1 / Penggantian sparepart"
                      className={`w-full min-h-[44px] px-3 py-2 bg-stone-50 border rounded-lg text-base sm:text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 transition-colors ${
                        itemErr.keterangan
                          ? 'border-red-600 focus:ring-red-500/30'
                          : 'border-stone-800 focus:ring-blue-500 focus:border-blue-600'
                      }`}
                    />
                    {itemErr.keterangan && (
                      <p
                        id={`err-${item.id}-keterangan`}
                        className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{itemErr.keterangan}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Panel */}
        <div className="bg-[#f2decb] border border-stone-800/60 rounded-xl p-3 sm:p-4 shadow-2xs space-y-3">
          {hasAttemptedSubmit && totalErrorCount > 0 && (
            <div
              role="alert"
              className="px-3 py-2 bg-red-50 border border-red-400 rounded-lg text-xs font-semibold text-red-900 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                Masih ada {totalErrorCount} kolom yang perlu dilengkapi sebelum menyimpan.
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <button
              type="button"
              onClick={handleAddItem}
              className="w-full sm:w-auto min-h-[44px] py-2.5 px-5 bg-[#a5d6a7] hover:bg-[#92cb94] active:scale-[0.99] text-stone-900 font-extrabold text-sm sm:text-base border border-stone-900 rounded-lg shadow-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Tambah barang</span>
            </button>

            {hasFormContent && (
              <button
                type="button"
                onClick={handleResetForm}
                disabled={isSubmitting}
                className="w-full sm:w-auto min-h-[44px] py-2 px-4 bg-white/80 hover:bg-white active:scale-[0.99] disabled:opacity-50 text-stone-800 font-bold text-xs sm:text-sm border border-stone-700/70 rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                title="Kosongkan isi formulir"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset isi form</span>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="w-full min-h-[48px] py-3 sm:py-3.5 px-4 bg-[#90caf9] hover:bg-[#80bdff] active:scale-[0.99] disabled:opacity-60 text-stone-900 font-extrabold text-base sm:text-lg tracking-wider uppercase border border-stone-900 rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>MENYIMPAN...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4 stroke-[2.5]" />
                <span>
                  {itemList.length > 1 ? `SIMPAN (${itemList.length} BARANG)` : 'SIMPAN'}
                </span>
              </>
            )}
          </button>
        </div>
      </form>

      <PanduanPengisianModal
        isOpen={isPanduanOpen}
        onClose={() => setIsPanduanOpen(false)}
      />
    </div>
  );
};
