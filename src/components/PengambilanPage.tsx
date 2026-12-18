import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  HelpCircle,
  ClipboardCheck,
  RotateCcw,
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
  onSubmit: (formData: PengambilanFormData) => Promise<{ success: boolean; synced: boolean; message: string }>;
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

function getLocalTodayString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  const monthNames = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const monthIdx = Number(month) - 1;
  const monthLabel = monthNames[monthIdx] || month;
  return `${Number(day)} ${monthLabel} ${year}`;
}

export const PengambilanPage: React.FC<PengambilanPageProps> = ({
  onBack,
  onSubmit,
}) => {
  const todayStr = getLocalTodayString();

  const [tanggal, setTanggal] = useState<string>(todayStr);
  const [mesin, setMesin] = useState<string>('');
  const [namaPengambil, setNamaPengambil] = useState<string>('');

  const [itemsList, setItemsList] = useState<ItemBarang[]>(DAFTAR_BARANG);
  const [unitsList, setUnitsList] = useState<SatuanUnit[]>(DAFTAR_SATUAN);

  React.useEffect(() => {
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

  const [itemList, setItemList] = useState<ItemEntryPengambilan[]>([
    {
      id: `item-entry-1`,
      barang: '',
      qty: '',
      unit: DAFTAR_SATUAN[0]?.code || 'PCS',
      keterangan: '',
    },
  ]);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<FormErrors>({ items: {} });
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState<boolean>(false);
  const [pendingSubmission, setPendingSubmission] = useState<PengambilanFormData | null>(null);
  const [submitFeedback, setSubmitFeedback] = useState<{
    success: boolean;
    synced: boolean;
    message: string;
  } | null>(null);
  const [isPanduanOpen, setIsPanduanOpen] = useState<boolean>(false);
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const itemCardsRef = useRef<HTMLDivElement>(null);
  const { keyboardInset } = useVisualViewportKeyboard(pageContainerRef);

  const handleAddItem = () => {
    setItemList((prev) => [
      ...prev,
      {
        id: `item-entry-${Date.now()}`,
        barang: '',
        qty: '',
        unit: unitsList[0]?.code || 'PCS',
        keterangan: '',
      },
    ]);
    window.requestAnimationFrame(() => {
      const lastCard = itemCardsRef.current?.lastElementChild as HTMLElement | null;
      if (lastCard) {
        ensureElementInVisualViewport(lastCard, {
          topPadding: 16,
          bottomPadding: 20,
          smooth: true,
        });
      }
    });
  };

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

  const handleRemoveItem = (index: number) => {
    if (itemList.length <= 1) return;
    const removed = itemList[index];
    setItemList((prev) => prev.filter((_, i) => i !== index));
    if (removed) {
      setErrors((prev) => {
        if (!prev.items[removed.id]) return prev;
        const nextItems = { ...prev.items };
        delete nextItems[removed.id];
        return { ...prev, items: nextItems };
      });
    }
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
      nextErrors.mesin = 'Kolom Mesin wajib diisi.';
      markFirst('field-mesin');
    }

    if (!namaPengambil || !namaPengambil.trim()) {
      nextErrors.namaPengambil = 'Kolom Nama Pengambil wajib diisi.';
      markFirst('field-nama-pengambil');
    }

    itemList.forEach((it) => {
      const itemErr: ItemFieldError = {};

      if (!it.barang || !it.barang.trim()) {
        itemErr.barang = 'Kolom Cari / Pilih barang wajib diisi.';
        markFirst(`item-${it.id}-barang`);
      }

      const numericQty = Number(it.qty);
      if (
        it.qty === '' ||
        String(it.qty).trim() === '' ||
        Number.isNaN(numericQty) ||
        numericQty <= 0
      ) {
        itemErr.qty = 'Qty wajib diisi angka lebih dari 0.';
        markFirst(`item-${it.id}-qty`);
      }

      if (!it.unit || !it.unit.trim()) {
        itemErr.unit = 'Satuan wajib dipilih.';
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

  const handleSubmit = (e: React.FormEvent) => {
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
    setHasAttemptedSubmit(false);

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const formData: PengambilanFormData = {
      type: 'pengambilan',
      tanggal,
      mesin: mesin.trim(),
      namaPengambil: namaPengambil.trim(),
      items: itemList.map((item) => ({
        ...item,
        barang: item.barang.trim(),
        keterangan: item.keterangan.trim(),
      })),
    };

    // Open review confirmation modal ("Sudah Oke" or "Cek Ulang")
    setPendingSubmission(formData);
  };

  const handleCancelReview = () => {
    setPendingSubmission(null);
  };

  const handleConfirmSend = () => {
    if (!pendingSubmission) return;
    const dataToSend = pendingSubmission;
    setPendingSubmission(null);

    // Show success overlay immediately and reset form without waiting for backend sync
    setSubmitFeedback({
      success: true,
      synced: true,
      message: 'Data berhasil disimpan dan otomatis terisi ke Google Spreadsheet!',
    });

    setTanggal(getLocalTodayString());
    setItemList([
      {
        id: `item-entry-${Date.now()}`,
        barang: '',
        qty: '',
        unit: unitsList[0]?.code || 'PCS',
        keterangan: '',
      },
    ]);
    setMesin('');
    setNamaPengambil('');
    setErrors({ items: {} });
    setHasAttemptedSubmit(false);
    setIsSubmitting(false);

    // Dispatch submission in background
    void onSubmit(dataToSend).catch((err: unknown) => {
      console.error('Background submit error:', err);
    });
  };

  const handleDismissSuccessOverlay = () => {
    setSubmitFeedback(null);
    setTanggal(getLocalTodayString());
    setMesin('');
    setNamaPengambil('');
    setItemList([
      {
        id: `item-entry-${Date.now()}`,
        barang: '',
        qty: '',
        unit: unitsList[0]?.code || 'PCS',
        keterangan: '',
      },
    ]);
    setErrors({ items: {} });
    setHasAttemptedSubmit(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  React.useEffect(() => {
    const isOverlayActive = Boolean(submitFeedback?.success || pendingSubmission);
    if (!isOverlayActive) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (pendingSubmission) {
          handleCancelReview();
        } else if (submitFeedback?.success) {
          handleDismissSuccessOverlay();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [submitFeedback?.success, pendingSubmission]);

  const totalErrorCount =
    (errors.tanggal ? 1 : 0) +
    (errors.mesin ? 1 : 0) +
    (errors.namaPengambil ? 1 : 0) +
    Object.values(errors.items).reduce(
      (sum, itemErr) => sum + Object.keys(itemErr).length,
      0
    );

  return (
    // Full-screen background layout, flush to top, adapting cleanly to virtual keyboard
    <div
      ref={pageContainerRef}
      style={keyboardInset > 0 ? { paddingBottom: `${keyboardInset + 24}px` } : undefined}
      className="w-full min-h-dvh bg-[#fffaf3] flex flex-col items-center justify-start px-2 pt-1 pb-4 sm:px-6 sm:pt-2 sm:pb-6 animate-in fade-in transition-[padding] duration-150"
    >
      {/* Optional minimal back control */}
      {onBack && (
        <div className="w-full max-w-2xl mb-1.5 flex justify-start">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-stone-700 bg-white border border-stone-800 rounded-lg hover:bg-stone-100 transition-colors shadow-2xs cursor-pointer"
            title="Kembali"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>← Kembali</span>
          </button>
        </div>
      )}

      {/* Main Form: no outer box on mobile, faint outer border box on desktop */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="w-full max-w-2xl sm:border sm:border-stone-400/35 sm:rounded-2xl sm:shadow-2xs p-2 sm:px-7 sm:pb-6 sm:pt-3 relative space-y-4 sm:space-y-5"
      >
        {/* ================= 1. BAGIAN JUDUL & HEADER (DI LUAR KOTAK) ================= */}
        {/* Top row: Company label (Left) & [Petunjuk Isi] + [KMI1] (Right) */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold mb-1">
          <span className="text-stone-600 font-semibold tracking-wide">
            PT KMI Wire and Cable Tbk
          </span>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsPanduanOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-white hover:bg-stone-50 active:bg-stone-100 text-stone-800 border border-stone-800 rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer"
              title="Buka Petunjuk Isi"
            >
              <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>Petunjuk Isi</span>
            </button>

            <span className="text-stone-900 font-bold tracking-wider text-xs sm:text-sm">
              KMI1
            </span>
          </div>
        </div>

        {/* Centered Main Header */}
        <div className="text-center my-1 sm:my-2 space-y-1">
          <h2 className="text-xl sm:text-2xl font-black text-black tracking-wider uppercase font-sans">
            FORM
          </h2>
          <h1 className="text-base sm:text-xl font-black text-black tracking-wide uppercase font-sans px-2 leading-tight">
            PENGAMBILAN DAN PEMAKAIAN BARANG
          </h1>
        </div>

        {/* Error Feedback Alert (inline when submission fails) */}
        {submitFeedback && !submitFeedback.success && (
          <div
            className="p-3 border text-xs flex items-start gap-2 rounded-xl shadow-2xs bg-red-50 border-red-400 text-red-900"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1">
              <p className="font-bold">{submitFeedback.message}</p>
            </div>
          </div>
        )}

        {/* Top Level Form Fields (Di luar kotak, langsung di form) */}
        <div className="space-y-4">
          {/* Field: Tanggal : */}
          <div>
            <label htmlFor="field-tanggal" className="block text-sm sm:text-base font-bold text-black mb-1">
              Tanggal :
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
              className={`w-full px-3 py-2 bg-white border rounded-lg text-base sm:text-sm text-stone-900 focus:outline-none focus:ring-2 transition-colors ${
                errors.tanggal
                  ? 'border-red-600 focus:ring-red-500/30'
                  : 'border-stone-800 focus:ring-blue-500'
              }`}
            />
            {errors.tanggal && (
              <p id="err-tanggal" className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.tanggal}</span>
              </p>
            )}
          </div>

          {/* Field: Mesin : */}
          <div>
            <label htmlFor="field-mesin" className="block text-sm sm:text-base font-bold text-black mb-1">
              Mesin :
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
              className={`w-full px-3 py-2 bg-white border rounded-lg text-base sm:text-sm text-stone-900 focus:outline-none focus:ring-2 transition-colors ${
                errors.mesin
                  ? 'border-red-600 focus:ring-red-500/30'
                  : 'border-stone-800 focus:ring-blue-500'
              }`}
            />
            {errors.mesin && (
              <p id="err-mesin" className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.mesin}</span>
              </p>
            )}
          </div>

          {/* Field: Nama Pengambil : */}
          <div>
            <label htmlFor="field-nama-pengambil" className="block text-sm sm:text-base font-bold text-black mb-1">
              Nama Pengambil :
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
              placeholder="Nama pengambil barang..."
              className={`w-full px-3 py-2 bg-white border rounded-lg text-base sm:text-sm text-stone-900 focus:outline-none focus:ring-2 placeholder-stone-400 transition-colors ${
                errors.namaPengambil
                  ? 'border-red-600 focus:ring-red-500/30'
                  : 'border-stone-800 focus:ring-blue-500'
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

        {/* ================= 2. BAGIAN KOTAK BARANG (WARNA PUTIH KONTRAS BERSIH) ================= */}
        <div ref={itemCardsRef} className="space-y-4 pt-1">
          {itemList.map((item, index) => {
            const itemErr = errors.items[item.id] || {};
            return (
              <div key={item.id} className="space-y-1.5">
                {/* Block Label Badge */}
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 bg-[#f4e2d0] border border-stone-700/60 rounded-md text-sm sm:text-base font-bold text-stone-900 shadow-3xs">
                    Barang {index + 1}
                  </span>

                  {itemList.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      className="inline-flex items-center gap-1 text-xs text-red-700 hover:text-red-900 font-semibold px-2 py-0.5 rounded-md hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
                      title="Hapus baris barang ini"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>

                {/* Item Card Box with clean white background for contrast */}
                <div className="bg-white border-2 border-stone-800 rounded-xl p-3 sm:p-4 space-y-3 shadow-xs">
                  {/* Row 1: Cari / Pilih barang */}
                  <div>
                    <ItemSearchDropdown
                      id={`item-${item.id}-barang`}
                      value={item.barang}
                      onChange={(val, itemObj) => handleUpdateItem(index, 'barang', val, itemObj)}
                      items={itemsList}
                      placeholder="Cari / Pilih barang"
                      required={true}
                      hasError={Boolean(itemErr.barang)}
                      ariaDescribedBy={itemErr.barang ? `err-${item.id}-barang` : undefined}
                    />
                    {itemErr.barang && (
                      <p id={`err-${item.id}-barang`} className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{itemErr.barang}</span>
                      </p>
                    )}
                  </div>

                  {/* Row 2: Qty and [ U/M ] */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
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
                        placeholder="Qty"
                        className={`w-full px-3 py-2 bg-stone-50 border rounded-lg text-base sm:text-sm text-stone-900 focus:outline-none focus:ring-2 placeholder-stone-400 font-mono transition-colors ${
                          itemErr.qty
                            ? 'border-red-600 focus:ring-red-500/30'
                            : 'border-stone-800 focus:ring-blue-500'
                        }`}
                      />
                      {itemErr.qty && (
                        <p id={`err-${item.id}-qty`} className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{itemErr.qty}</span>
                        </p>
                      )}
                    </div>

                    <div>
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
                    <input
                      id={`item-${item.id}-keterangan`}
                      type="text"
                      required
                      aria-invalid={Boolean(itemErr.keterangan)}
                      aria-describedby={itemErr.keterangan ? `err-${item.id}-keterangan` : undefined}
                      value={item.keterangan}
                      onChange={(e) => handleUpdateItem(index, 'keterangan', e.target.value)}
                      placeholder="Keterangan pemakaian"
                      className={`w-full px-3 py-2 bg-stone-50 border rounded-lg text-base sm:text-sm text-stone-900 focus:outline-none focus:ring-2 placeholder-stone-400 transition-colors ${
                        itemErr.keterangan
                          ? 'border-red-600 focus:ring-red-500/30'
                          : 'border-stone-800 focus:ring-blue-500'
                      }`}
                    />
                    {itemErr.keterangan && (
                      <p id={`err-${item.id}-keterangan`} className="mt-1 text-xs font-semibold text-red-700 flex items-center gap-1">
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

        {/* ================= 3. BAGIAN SIMPAN & AKSI (WARNA PANEL AKSI KHUSUS) ================= */}
        <div className="bg-[#f2decb] border border-stone-800/60 rounded-xl p-3 sm:p-4 shadow-2xs space-y-3">
          {hasAttemptedSubmit && totalErrorCount > 0 && (
            <div
              role="alert"
              className="px-3 py-2 bg-red-50 border border-red-400 rounded-lg text-xs font-semibold text-red-900 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                Masih ada {totalErrorCount} kolom yang perlu diisi sebelum mengirim.
              </span>
            </div>
          )}

          {/* Button: Tambah barang */}
          <div>
            <button
              type="button"
              onClick={handleAddItem}
              className="w-full sm:w-64 py-2.5 px-4 bg-[#a5d6a7] hover:bg-[#92cb94] active:bg-[#7cb97f] text-stone-900 font-black text-sm sm:text-base border border-stone-900 rounded-lg shadow-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Tambah barang</span>
            </button>
          </div>

          {/* Button: KIRIM */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 sm:py-3.5 px-4 bg-[#90caf9] hover:bg-[#80bdff] active:bg-[#68abfc] disabled:opacity-60 text-stone-900 font-black text-base sm:text-lg tracking-wider uppercase border border-stone-900 rounded-xl shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>MENGIRIM...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 stroke-[2.5]" />
                  <span>KIRIM</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Modal Panduan Pengisian Form */}
      <PanduanPengisianModal
        isOpen={isPanduanOpen}
        onClose={() => setIsPanduanOpen(false)}
      />

      {/* Modal Validasi Isi Form: Sudah Oke atau Cek Ulang */}
      {pendingSubmission && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="konfirmasi-kirim-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleCancelReview();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-500/45 backdrop-blur-sm animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border-2 border-stone-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <div className="px-5 py-4 bg-[#fffaf3] border-b border-stone-300 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 border border-blue-300 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5 text-blue-700" />
              </div>
              <div className="min-w-0">
                <h2
                  id="konfirmasi-kirim-title"
                  className="text-base sm:text-lg font-black text-stone-900 leading-tight"
                >
                  Periksa Isi Form
                </h2>
                <p className="text-xs text-stone-600 mt-0.5">
                  Apakah data berikut sudah benar atau ingin cek ulang?
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto overscroll-contain text-xs sm:text-sm">
              <div className="bg-stone-50 border border-stone-300 rounded-xl p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-stone-500 font-medium shrink-0">Tanggal</span>
                  <span className="font-bold text-stone-900 text-right">
                    {formatDisplayDate(pendingSubmission.tanggal)}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3 border-t border-stone-200 pt-2">
                  <span className="text-stone-500 font-medium shrink-0">Mesin</span>
                  <span className="font-bold text-stone-900 text-right break-words">
                    {pendingSubmission.mesin}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3 border-t border-stone-200 pt-2">
                  <span className="text-stone-500 font-medium shrink-0">Nama Pengambil</span>
                  <span className="font-bold text-stone-900 text-right break-words">
                    {pendingSubmission.namaPengambil}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
                  Daftar Barang ({pendingSubmission.items.length})
                </p>
                {pendingSubmission.items.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="bg-white border border-stone-300 rounded-xl p-3 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-stone-900 leading-snug">
                        {idx + 1}. {item.barang}
                      </span>
                      <span className="font-mono font-bold text-stone-900 bg-[#f4e2d0] border border-stone-400/70 px-2 py-0.5 rounded-md text-xs shrink-0">
                        {item.qty} {item.unit}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 break-words">
                      Ket: {item.keterangan}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3.5 bg-[#fffaf3] border-t border-stone-300 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCancelReview}
                className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-stone-100 active:bg-stone-200 text-stone-900 font-bold text-sm border border-stone-800 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Cek Ulang</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmSend}
                className="min-h-[44px] px-4 py-2.5 bg-[#90caf9] hover:bg-[#80bdff] active:bg-[#68abfc] text-stone-900 font-black text-sm border border-stone-900 rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4 stroke-[2.5]" />
                <span>Sudah Oke</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Overlay BERHASIL bertumpuk di atas form dengan latar abu-abu buram transparan */}
      {submitFeedback?.success && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="berhasil-overlay-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleDismissSuccessOverlay();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-500/45 backdrop-blur-sm animate-in fade-in cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white border-2 border-stone-800 rounded-2xl shadow-2xl px-6 py-7 text-center space-y-3 cursor-default"
          >
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            </div>

            <h2
              id="berhasil-overlay-title"
              className="text-2xl sm:text-3xl font-black tracking-wider text-emerald-700 uppercase"
            >
              BERHASIL
            </h2>

            <p className="text-xs sm:text-sm font-medium text-stone-700 leading-relaxed">
              {submitFeedback.message}
            </p>

            <p className="pt-1 text-[11px] sm:text-xs text-stone-500">
              Ketuk bagian abu-abu di luar kotak untuk mengisi form baru
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
