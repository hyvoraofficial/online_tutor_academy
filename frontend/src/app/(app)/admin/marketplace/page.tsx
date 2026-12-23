'use client';

import * as React from 'react';
import { ShoppingBag, Plus, PackageCheck, CheckCircle2, XCircle } from 'lucide-react';
import { walletEcoApi, formatInrMinor, rupeesToPaise } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminMarketplacePage() {
  const { showToast } = useToast();
  const [tab, setTab] = React.useState<'products' | 'orders'>('products');
  const [categories, setCategories] = React.useState<any[]>([]);
  const [products, setProducts] = React.useState<any[]>([]);
  const [orders, setOrders] = React.useState<any[]>([]);
  const [showProd, setShowProd] = React.useState(false);
  const [prodForm, setProdForm] = React.useState({
    name: '',
    sku: '',
    productType: 'PHYSICAL_PRODUCT',
    categoryId: '',
    priceInr: '',
    trackInventory: true,
    stockQuantity: '10',
    description: '',
  });

  const load = React.useCallback(async () => {
    try {
      const [c, p, o] = await Promise.all([
        walletEcoApi.listCategories(),
        walletEcoApi.listProducts(),
        walletEcoApi.listAllOrders(),
      ]);
      setCategories(c || []);
      setProducts(p || []);
      setOrders(o || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const act = async (fn: () => Promise<any>, msg: string) => {
    try {
      await fn();
      showToast(msg, 'success');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <ShoppingBag className="h-5 w-5 text-[#ff006e]" /> Marketplace, Inventory &amp; Orders
          </h1>
          <p className="text-xs text-slate-500">Manage ScholarB courses, physical training kits, books, inventory stock, hold captures, and refunds.</p>
        </div>
        <button onClick={() => setShowProd(true)} className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]">
          <Plus className="h-3.5 w-3.5" /> Add Product
        </button>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {(['products', 'orders'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-xs font-semibold capitalize border-b-2 ${tab === t ? 'border-[#ff006e] text-[#ff006e]' : 'border-transparent text-slate-500'}`}>
            {t === 'products' ? `Catalogue (${products.length})` : `Orders & Refunds (${orders.length})`}
          </button>
        ))}
      </div>

      {tab === 'products' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3 text-right">Inventory</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold text-[#323f44]">
                    {p.name}
                    <div className="text-[10px] font-mono text-slate-400">{p.sku}</div>
                  </td>
                  <td className="px-4 py-3 text-[11px]">{p.productType}</td>
                  <td className="px-4 py-3">{p.category?.name || '—'}</td>
                  <td className="px-4 py-3 font-bold">{formatInrMinor(p.priceMinor, p.currency)}</td>
                  <td className="px-4 py-3">{p.trackInventory ? `${p.stockQuantity - (p.reservedQuantity || 0)} avail (${p.reservedQuantity || 0} res)` : 'Unlimited'}</td>
                  <td className="px-4 py-3 text-right">
                    {p.trackInventory && (
                      <button
                        onClick={() => act(() => walletEcoApi.adjustStock(p.id, 10, 'Admin restock +10'), 'Added +10 units.')}
                        className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-[#323f44] hover:border-[#ff006e]"
                      >
                        +10 Stock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[#323f44]">{o.orderNumber}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {o.student?.user ? `${o.student.user.firstName} ${o.student.user.lastName}` : o.studentId}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#323f44]">
                    {o.paymentMethod === 'DIRECT_PAYMENT' ? 'SELF-PAY' : 'WALLET'}
                  </span>
                  <span className="text-sm font-bold text-[#323f44]">{formatInrMinor(o.totalMinor, o.currency)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    o.status === 'PENDING_PAYMENT'
                      ? 'bg-amber-50 border border-amber-200 text-amber-800'
                      : o.status === 'RESERVED'
                      ? 'bg-amber-50 text-amber-700'
                      : o.status === 'REFUNDED'
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}>
                    {o.status}
                  </span>
                  {o.status === 'PENDING_PAYMENT' && o.paymentMethod === 'DIRECT_PAYMENT' && (
                    <button
                      onClick={() => act(() => walletEcoApi.verifyDirectPayment(o.id), 'Direct payment verified & course enrollment activated!')}
                      className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Verify Payment &amp; Enroll
                    </button>
                  )}
                  {o.status === 'RESERVED' && (
                    <button
                      onClick={() => act(() => walletEcoApi.fulfillOrder(o.id), 'Order fulfilled & hold captured.')}
                      className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      <PackageCheck className="h-3 w-3" /> Fulfill &amp; Capture
                    </button>
                  )}
                </div>
              </div>
              {o.notes && <div className="text-[11px] text-slate-500">{o.notes}</div>}
              <div className="text-[11px] text-slate-500">
                {(o.items || []).map((i: any) => `${i.quantity}× ${i.productName}`).join(', ')}
              </div>
              {(o.refunds || []).map((r: any) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
                  <span>Refund {r.refundNumber}: <strong>{formatInrMinor(r.amountMinor)}</strong> — {r.reason} ({r.status})</span>
                  {r.status === 'REQUESTED' && (
                    <div className="flex gap-1.5">
                      <button onClick={() => act(() => walletEcoApi.approveRefund(r.id), 'Refund approved & original funding lots restored.')} className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-white">
                        <CheckCircle2 className="h-3 w-3" /> Approve
                      </button>
                      <button onClick={() => act(() => walletEcoApi.rejectRefund(r.id, 'Not eligible'), 'Refund rejected.')} className="inline-flex items-center gap-1 rounded-full border border-red-200 px-2.5 py-1 text-red-600">
                        <XCircle className="h-3 w-3" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {showProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Add Marketplace Product</h3>
            <input placeholder="Product name" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input placeholder="SKU" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <select value={prodForm.productType} onChange={(e) => setProdForm({ ...prodForm, productType: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="PHYSICAL_PRODUCT">Physical Product / Kit / Book</option>
              <option value="DIGITAL_PRODUCT">Digital Product / eBook</option>
              <option value="WORKSHOP">Workshop</option>
              <option value="TRAINING_PROGRAM">Training Program</option>
              <option value="COURSE">Course</option>
            </select>
            <select value={prodForm.categoryId} onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="">Select Category...</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input placeholder="Price (INR)" type="number" value={prodForm.priceInr} onChange={(e) => setProdForm({ ...prodForm, priceInr: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input placeholder="Initial Stock" type="number" value={prodForm.stockQuantity} onChange={(e) => setProdForm({ ...prodForm, stockQuantity: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowProd(false)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button onClick={async () => {
                await act(() => walletEcoApi.createProduct({
                  name: prodForm.name,
                  sku: prodForm.sku || undefined,
                  productType: prodForm.productType,
                  categoryId: prodForm.categoryId || undefined,
                  priceMinor: rupeesToPaise(prodForm.priceInr),
                  trackInventory: prodForm.productType === 'PHYSICAL_PRODUCT',
                  stockQuantity: Number(prodForm.stockQuantity) || 0,
                  description: prodForm.description,
                }), 'Product added.');
                setShowProd(false);
              }} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
