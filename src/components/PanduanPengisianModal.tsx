import React, { useEffect } from 'react';
import {
  X,
  BookOpen,
  CheckCircle2,
  Calendar,
  Wrench,
  User,
  Package,
  Layers,
  Send,
  Plus,
} from 'lucide-react';

interface PanduanPengisianModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PanduanPengisianModal: React.FC<PanduanPengisianModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="panduan-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div className="bg-white w-full max-w-2xl max-h-[90dvh] flex flex-col border border-stone-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3 bg-stone-900 text-white flex items-center justify-between gap-3 border-b border-stone-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 bg-blue-600 rounded-md text-white shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="panduan-modal-title" className="text-sm sm:text-base font-bold tracking-tight truncate">
                Petunjuk Pengisian Form
              </h2>
              <p className="text-xs text-stone-300 truncate">
                PT KMI Wire and Cable Tbk · Pengambilan & Pemakaian Barang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-stone-300 hover:text-white hover:bg-stone-800 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Tutup petunjuk pengisian"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 bg-stone-50 space-y-4 text-xs sm:text-sm text-stone-800">
          <div className="bg-blue-50 border border-blue-200 p-3.5 rounded-xl text-blue-900 space-y-1">
            <p className="font-bold flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              Ringkasan Penggunaan
            </p>
            <p className="text-xs sm:text-sm text-blue-800 leading-relaxed">
              Gunakan formulir ini untuk mencatat pengambilan material atau sparepart dari gudang. Pastikan setiap kolom bertanda wajib sudah terisi sebelum menekan Simpan.
            </p>
          </div>

          <div className="bg-white p-4 border border-stone-300 rounded-xl space-y-3">
            <div className="pb-2 border-b border-stone-200">
              <h3 className="font-bold text-stone-900 text-sm">
                1. Informasi Utama Formulir
              </h3>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-stone-700">
              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-900">Tanggal</strong>
                  <p className="text-stone-600 mt-0.5">
                    Otomatis terisi tanggal hari ini. Ubah jika Anda mencatat pengambilan dari hari sebelumnya.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Wrench className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-900">Mesin</strong>
                  <p className="text-stone-600 mt-0.5">
                    Isi kode atau nama mesin tujuan pemakaian (contoh: <code className="font-mono bg-stone-100 px-1 rounded">RBD-01</code>, <code className="font-mono bg-stone-100 px-1 rounded">EXT-02</code>, atau <code className="font-mono bg-stone-100 px-1 rounded">WORKSHOP</code>).
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-900">Nama Pengambil</strong>
                  <p className="text-stone-600 mt-0.5">
                    Isi nama lengkap operator atau teknisi yang mengambil barang.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 border border-stone-300 rounded-xl space-y-3">
            <div className="pb-2 border-b border-stone-200">
              <h3 className="font-bold text-stone-900 text-sm">
                2. Rincian Barang yang Diambil
              </h3>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-stone-700">
              <div className="flex items-start gap-2.5">
                <Package className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-900">Nama Barang</strong>
                  <p className="text-stone-600 mt-0.5">
                    Ketik nama atau kode barang untuk mencari dari daftar master, atau ketik langsung nama barang secara manual jika belum terdaftar.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Layers className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-900">Jumlah (Qty) & Satuan</strong>
                  <p className="text-stone-600 mt-0.5">
                    Masukkan jumlah barang dalam angka (misal <code className="font-mono bg-stone-100 px-1 rounded">250</code> atau <code className="font-mono bg-stone-100 px-1 rounded">12.5</code>), lalu pilih satuan seperti <code className="font-mono bg-stone-100 px-1 rounded">KG</code>, <code className="font-mono bg-stone-100 px-1 rounded">ROLL</code>, <code className="font-mono bg-stone-100 px-1 rounded">MTR</code>, atau <code className="font-mono bg-stone-100 px-1 rounded">PCS</code>.
                  </p>
                </div>
              </div>

              <div className="pl-6">
                <strong className="text-stone-900">Keterangan Pemakaian</strong>
                <p className="text-stone-600 mt-0.5">
                  Tuliskan keperluan pemakaian (contoh: <em>Pemakaian shift 1</em>, <em>Penggantian dies aus</em>, atau <em>Trial order kabel baru</em>).
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 border border-stone-300 rounded-xl space-y-3">
            <div className="pb-2 border-b border-stone-200">
              <h3 className="font-bold text-stone-900 text-sm">
                3. Tambah Baris & Simpan Data
              </h3>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-stone-700">
              <div className="flex items-start gap-2.5">
                <div className="p-1.5 bg-[#a5d6a7] text-stone-900 rounded shrink-0 mt-0.5">
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                </div>
                <div>
                  <strong className="text-stone-900">Tambah barang</strong>
                  <p className="text-stone-600 mt-0.5">
                    Tambahkan baris barang baru bila Anda mengambil lebih dari satu jenis barang dalam satu transaksi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="p-1.5 bg-[#90caf9] text-stone-900 rounded shrink-0 mt-0.5">
                  <Send className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <div>
                  <strong className="text-stone-900">Simpan</strong>
                  <p className="text-stone-600 mt-0.5">
                    Data akan divalidasi terlebih dahulu sebelum dikirim ke sistem dan Google Spreadsheet secara otomatis.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 bg-stone-100 border-t border-stone-300 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm rounded-lg transition-colors cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
};
