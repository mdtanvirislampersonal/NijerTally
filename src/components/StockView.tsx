import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Pencil, Trash2, Package, X, AlertTriangle } from 'lucide-react';
import { Product, ProductUnit, StockMovement } from '../types/ledger';
import { formatBDT } from '../accounting/ledgerEngine';

interface StockViewProps {
  products: Product[];
  stockMovements: StockMovement[];
  decimalEnabled: boolean;
  isGuest?: boolean;
  autoOpenAddNonce?: number;
  onAutoOpenConsumed?: () => void;
  onRequireLogin?: () => void;
  onAddProduct: (data: {
    productName: string;
    unit: ProductUnit;
    purchasePriceTaka: number;
    sellingPriceTaka: number;
    currentStock: number;
    minimumStock: number;
  }) => void;
  onUpdateProduct: (
    productId: string,
    data: { productName: string; unit: ProductUnit; purchasePriceTaka: number; sellingPriceTaka: number; minimumStock: number }
  ) => void;
  onArchiveProduct: (productId: string) => void;
  onAdjustStock: (productId: string, movementType: 'stock_in' | 'stock_out' | 'adjustment', quantity: number, note: string) => void;
}

const UNITS: ProductUnit[] = ['Piece', 'KG', 'Gram', 'Liter', 'Milliliter', 'Dozen', 'Box', 'Packet', 'Meter'];

const UNIT_BN: Record<ProductUnit, string> = {
  Piece: 'পিস',
  KG: 'কেজি',
  Gram: 'গ্রাম',
  Liter: 'লিটার',
  Milliliter: 'মিলি',
  Dozen: 'ডজন',
  Box: 'বক্স',
  Packet: 'প্যাকেট',
  Meter: 'মিটার',
};

export function StockView({
  products,
  stockMovements,
  decimalEnabled,
  isGuest,
  autoOpenAddNonce,
  onAutoOpenConsumed,
  onRequireLogin,
  onAddProduct,
  onUpdateProduct,
  onArchiveProduct,
  onAdjustStock,
}: StockViewProps) {
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);

  // Add/Edit form state
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<ProductUnit>('KG');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [formError, setFormError] = useState('');

  // Adjust stock form
  const [adjType, setAdjType] = useState<'stock_in' | 'stock_out' | 'adjustment'>('stock_in');
  const [adjQty, setAdjQty] = useState('');
  const [adjNote, setAdjNote] = useState('');

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) => p.isActive && p.productName.toLowerCase().includes(q)
    );
  }, [products, search]);

  const openAdd = () => {
    if (isGuest) {
      onRequireLogin?.();
      return;
    }
    setEditingProduct(null);
    setName('');
    setUnit('KG');
    setPurchasePrice('');
    setSellingPrice('');
    setStockQty('');
    setMinStock('5');
    setFormError('');
    setShowModal(true);
  };

  useEffect(() => {
    if (autoOpenAddNonce && autoOpenAddNonce > 0) {
      openAdd();
      onAutoOpenConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAddNonce]);

  const openEdit = (p: Product) => {
    if (isGuest) {
      onRequireLogin?.();
      return;
    }
    setEditingProduct(p);
    setName(p.productName);
    setUnit(p.unit);
    setPurchasePrice(String(p.purchasePricePaisa / 100));
    setSellingPrice(String(p.sellingPricePaisa / 100));
    setStockQty(String(p.currentStock));
    setMinStock(String(p.minimumStock));
    setFormError('');
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('পণ্যের নাম দিন');
      return;
    }
    const buy = Number(purchasePrice || 0);
    const sell = Number(sellingPrice || 0);
    const qty = Number(stockQty || 0);
    const min = Number(minStock || 0);
    if (buy < 0 || sell < 0 || qty < 0 || min < 0) {
      setFormError('মূল্য বা স্টক ঋণাত্মক হতে পারবে না');
      return;
    }
    if (editingProduct) {
      onUpdateProduct(editingProduct.productId, {
        productName: name.trim(),
        unit,
        purchasePriceTaka: buy,
        sellingPriceTaka: sell,
        minimumStock: min,
      });
    } else {
      onAddProduct({
        productName: name.trim(),
        unit,
        purchasePriceTaka: buy,
        sellingPriceTaka: sell,
        currentStock: qty,
        minimumStock: min,
      });
    }
    setShowModal(false);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct) return;
    const qty = Number(adjQty);
    if (!Number.isFinite(qty) || qty < 0) return;
    onAdjustStock(adjustingProduct.productId, adjType, qty, adjNote.trim() || 'স্টক সমন্বয়');
    setAdjQty('');
    setAdjNote('');
    setAdjustingProduct(null);
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="পণ্য খুঁজুন..."
          aria-label="পণ্য খুঁজুন"
          className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-slate-200 text-sm text-[#0B2545] placeholder:text-slate-400 focus:outline-none focus:border-[#0E8A44]"
        />
      </div>

      {/* Add Product Button */}
      <button
        type="button"
        onClick={openAdd}
        className="w-full py-3.5 px-5 rounded-full bg-gradient-to-r from-[#0B6E3D] to-[#12A150] hover:opacity-95 text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2"
      >
        <Plus className="w-5 h-5" />
        <span>পণ্য যোগ করুন</span>
      </button>

      {/* Product Cards List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {visibleProducts.map((product) => {
          const isLow = product.currentStock <= product.minimumStock;
          const displayValuePaisa =
            product.stockValuePaisa || Math.round(product.currentStock * product.purchasePricePaisa);
          return (
            <div
              key={product.productId}
              className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs flex items-center gap-3.5"
            >
              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onRequireLogin?.();
                    return;
                  }
                  setAdjustingProduct(product);
                  setAdjType('stock_in');
                  setAdjQty('');
                }}
                className="w-14 h-14 rounded-2xl bg-[#F4FBF7] border border-emerald-100 overflow-hidden flex items-center justify-center shrink-0"
                aria-label={`${product.productName} স্টক সমন্বয়`}
              >
                {product.imageURL ? (
                  <img
                    src={product.imageURL}
                    alt={product.productName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-6 h-6 text-[#0E8A44]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onRequireLogin?.();
                    return;
                  }
                  setAdjustingProduct(product);
                  setAdjType('stock_in');
                  setAdjQty('');
                }}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-1.5">
                  <p className="text-sm sm:text-base font-bold text-[#0B2545] truncate">
                    {product.productName}
                  </p>
                  {isLow && (
                    <AlertTriangle
                      className="w-4 h-4 text-amber-500 shrink-0"
                      aria-label="কম স্টক সতর্কতা"
                    />
                  )}
                </div>
                <p className="text-xs text-slate-600 tabular-nums">
                  স্টক: {product.currentStock} {UNIT_BN[product.unit] || product.unit}
                </p>
                <p className="text-xs font-bold text-[#0B2545] tabular-nums">
                  মূল্য: {formatBDT(displayValuePaisa, decimalEnabled)}
                </p>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      onRequireLogin?.();
                      return;
                    }
                    setAdjustingProduct(product);
                    setAdjType('stock_in');
                    setAdjQty('');
                  }}
                  aria-label={`${product.productName} স্টক যোগ`}
                  className="px-2.5 h-9 rounded-xl bg-emerald-50 text-[#0E8A44] hover:bg-emerald-100 text-xs font-bold flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>স্টক</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(product)}
                  aria-label={`${product.productName} সম্পাদনা`}
                  className="w-9 h-9 rounded-xl bg-sky-50 text-[#1565C0] hover:bg-sky-100 flex items-center justify-center transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      onRequireLogin?.();
                      return;
                    }
                    onArchiveProduct(product.productId);
                  }}
                  aria-label={`${product.productName} আর্কাইভ`}
                  className="w-9 h-9 rounded-xl bg-rose-50 text-[#DC2626] hover:bg-rose-100 flex items-center justify-center transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {visibleProducts.length === 0 && (
        <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 space-y-2">
          <p className="text-sm font-semibold text-slate-500">এখনো কোনো পণ্য যোগ করা হয়নি</p>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0E8A44] text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>প্রথম পণ্য যোগ করুন</span>
          </button>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#0B2545]">
                {editingProduct ? 'পণ্য সম্পাদনা করুন' : 'নতুন পণ্য যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="বন্ধ করুন"
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">পণ্যের নাম *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: মিনিকেট চাল"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">একক</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as ProductUnit)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_BN[u]} ({u})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">মিনিমাম স্টক</label>
                  <input
                    type="number"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">ক্রয় মূল্য (৳)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">বিক্রয় মূল্য (৳)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              {!editingProduct && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">প্রাথমিক স্টক</label>
                  <input
                    type="number"
                    step="0.01"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}
              {formError && <p className="text-xs text-rose-600">{formError}</p>}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0E8A44] text-white font-bold text-sm hover:bg-[#0B7338]"
              >
                সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustingProduct && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">
                স্টক সমন্বয় — {adjustingProduct.productName}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustingProduct(null)}
                aria-label="বন্ধ করুন"
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              বর্তমান স্টক: <strong>{adjustingProduct.currentStock}</strong> {UNIT_BN[adjustingProduct.unit]}
            </p>
            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjType('stock_in')}
                  className={`py-2 rounded-xl text-xs font-bold ${
                    adjType === 'stock_in' ? 'bg-[#0E8A44] text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  স্টক ইন (+)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjType('stock_out')}
                  className={`py-2 rounded-xl text-xs font-bold ${
                    adjType === 'stock_out' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  স্টক আউট (-)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjType('adjustment')}
                  className={`py-2 rounded-xl text-xs font-bold ${
                    adjType === 'adjustment' ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  সরাসরি সেট
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                placeholder="পরিমাণ লিখুন"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={adjNote}
                onChange={(e) => setAdjNote(e.target.value)}
                placeholder="নোট (যেমন: নতুন চালান)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-sm"
              >
                আপডেট করুন
              </button>
            </form>

            <div>
              <h4 className="text-xs font-bold text-slate-500 mb-1.5">স্টক হিস্ট্রি</h4>
              <div className="max-h-32 overflow-y-auto space-y-1.5">
                {stockMovements
                  .filter((m) => m.productId === adjustingProduct.productId)
                  .slice(0, 5)
                  .map((m) => (
                    <div key={m.movementId} className="text-xs flex justify-between bg-slate-50 p-2 rounded-lg">
                      <span>{m.note || m.movementType}</span>
                      <span className="font-bold tabular-nums">
                        {m.previousStock} → {m.newStock}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
