'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ShoppingCart, Trash2, CheckCircle2, Info } from 'lucide-react';
import { walletEcoApi, formatInrMinor, newIdempotencyKey } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function StudentMarketplacePage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [products, setProducts] = React.useState<any[]>([]);
  const [categories, setCategories] = React.useState<any[]>([]);
  const [wallet, setWallet] = React.useState<any>(null);
  const [filterCat, setFilterCat] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [cart, setCart] = React.useState<Array<{ product: any; quantity: number }>>([]);
  const [eligibilityNote, setEligibilityNote] = React.useState<any>(null);
  const [paymentMethod, setPaymentMethod] = React.useState<'WALLET' | 'DIRECT_PAYMENT'>('WALLET');
  const [paymentChannel, setPaymentChannel] = React.useState<'UPI' | 'BANK_TRANSFER' | 'CASH'>('UPI');
  const [paymentRef, setPaymentRef] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const [c, p, w] = await Promise.all([
        walletEcoApi.listCategories(),
        walletEcoApi.listProducts({ category: filterCat || undefined, search: search || undefined }),
        walletEcoApi.getMyWallet(),
      ]);
      setCategories(c || []);
      setProducts(p || []);
      setWallet(w);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }, [filterCat, search, showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const checkEligibility = async (productId: string) => {
    try {
      const res = await walletEcoApi.getEligibleBalance(productId);
      setEligibilityNote({ productId, ...res });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const addToCart = (product: any) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (product.productType === 'COURSE') return prev;
        return prev.map((i) => (i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`Added "${product.name}" to cart.`, 'success');
  };

  const cartTotalMinor = cart.reduce((acc, i) => acc + BigInt(i.product.priceMinor || 0) * BigInt(i.quantity), BigInt(0));
  const walletAvailableMinor = BigInt(wallet?.availableBalanceMinor || 0);
  const walletShortfallMinor = cartTotalMinor > walletAvailableMinor ? cartTotalMinor - walletAvailableMinor : BigInt(0);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setBusy(true);
    try {
      const key = newIdempotencyKey('checkout');
      const res = await walletEcoApi.checkout(
        cart.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        key,
        paymentMethod === 'DIRECT_PAYMENT'
          ? { paymentMethod: 'DIRECT_PAYMENT', paymentChannel, paymentReference: paymentRef.trim() || undefined }
          : { paymentMethod: 'WALLET' },
      );
      showToast(
        paymentMethod === 'DIRECT_PAYMENT'
          ? `Order ${res.order?.orderNumber} submitted! Finance will verify your ${paymentChannel} payment & unlock enrollment.`
          : `Order ${res.order?.orderNumber} ${res.order?.status}!`,
        'success',
      );
      setCart([]);
      setPaymentRef('');
      await load();
      router.push('/student/orders');
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <ShoppingBag className="h-5 w-5 text-[#ff006e]" /> ScholarB Learning Marketplace
          </h1>
          <p className="text-xs text-slate-500">Purchase skill courses, books, digital guides &amp; training kits using your eligible sponsored credits.</p>
        </div>
        {wallet && (
          <div className="rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-4 py-2 text-xs font-bold text-[#323f44]">
            Available Wallet: <span className="text-[#ff006e]">{formatInrMinor(wallet.availableBalanceMinor, wallet.currency)}</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          placeholder="Search courses, books, kits..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] max-w-md rounded-full border border-slate-200 bg-white px-4 py-2 text-xs"
        />
        <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.code}>{c.name}</option>)}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
          {products.map((p) => {
            const availStock = p.trackInventory ? p.stockQuantity - (p.reservedQuantity || 0) : null;
            const outOfStock = availStock !== null && availStock <= 0;
            const note = eligibilityNote?.productId === p.id ? eligibilityNote : null;
            return (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold text-[#ff006e]">{p.category?.name || p.productType}</span>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">{p.productType.replace(/_/g, ' ')}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#323f44]">{p.name}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2">{p.description}</p>
                  {p.course && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                      {p.course.deliveryMode && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[#323f44]">{p.course.deliveryMode}</span>
                      )}
                      {p.course.duration && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5">{p.course.duration}</span>
                      )}
                      {Array.isArray(p.course.skillTags) && p.course.skillTags.slice(0, 2).map((sk: string) => (
                        <span key={sk} className="rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-2 py-0.5 text-[#ff006e]">{sk}</span>
                      ))}
                    </div>
                  )}
                  {availStock !== null && (
                    <div className="text-[11px] text-slate-400">Stock available: {availStock}</div>
                  )}
                  {note && (
                    <div className={`rounded-xl p-2 text-[11px] flex items-start gap-1.5 ${note.canAfford ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                      <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>
                        Eligible for this item: <strong>{formatInrMinor(note.eligibleAmountMinor)}</strong>
                        {!note.canAfford ? ' (some credits may be sponsor-restricted to other categories)' : ' — Ready to buy!'}
                      </span>
                    </div>
                  )}
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-[#323f44]">{formatInrMinor(p.priceMinor, p.currency)}</span>
                  <div className="flex gap-1.5">
                    <button onClick={() => checkEligibility(p.id)} className="rounded-full border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600">
                      Check Credit
                    </button>
                    <button
                      disabled={outOfStock}
                      onClick={() => addToCart(p)}
                      className="rounded-full bg-[#ff006e] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#e50063] disabled:opacity-40"
                    >
                      {outOfStock ? 'Out of Stock' : 'Add'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#323f44]">
              <ShoppingCart className="h-4 w-4 text-[#ff006e]" /> Your Cart ({cart.length})
            </h2>
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400">Select a course, kit, or book to purchase using your ScholarB Wallet.</p>
            ) : (
              <>
                <div className="space-y-2">
                  {cart.map((i) => (
                    <div key={i.product.id} className="flex items-center justify-between gap-2 text-xs border-b border-slate-100 pb-2">
                      <div>
                        <div className="font-semibold text-[#323f44]">{i.product.name}</div>
                        <div className="text-[11px] text-slate-400">Qty: {i.quantity} × {formatInrMinor(i.product.priceMinor)}</div>
                      </div>
                      <button onClick={() => setCart((p) => p.filter((x) => x.product.id !== i.product.id))} className="text-slate-400 hover:text-red-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-sm font-bold text-[#323f44]">
                  <span>Total</span>
                  <span>{formatInrMinor(cartTotalMinor)}</span>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Payment Method</span>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('WALLET')}
                    className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                      paymentMethod === 'WALLET'
                        ? 'border-[#ff006e] bg-[#fff0f6] text-[#323f44]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <div className="font-bold">ScholarB Sponsored Wallet</div>
                    <div className="text-[11px] text-slate-500">
                      Available: {formatInrMinor(walletAvailableMinor)}
                      {walletShortfallMinor > BigInt(0) && (
                        <span className="text-amber-700 font-semibold"> · Short by {formatInrMinor(walletShortfallMinor)}</span>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('DIRECT_PAYMENT')}
                    className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                      paymentMethod === 'DIRECT_PAYMENT'
                        ? 'border-[#ff006e] bg-[#fff0f6] text-[#323f44]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <div className="font-bold">Pay with Own Money (Self-Pay)</div>
                    <div className="text-[11px] text-slate-500">UPI / Bank Transfer / Cash — verified by Finance</div>
                  </button>

                  {paymentMethod === 'DIRECT_PAYMENT' && (
                    <div className="space-y-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <select
                        value={paymentChannel}
                        onChange={(e) => setPaymentChannel(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#323f44]"
                      >
                        <option value="UPI">UPI Transfer</option>
                        <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS)</option>
                        <option value="CASH">Offline / Cash at Academy</option>
                      </select>
                      <input
                        placeholder="UPI UTR / Transaction Ref (optional)"
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  )}

                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-[10px] text-slate-500">
                    Online Card / Razorpay Gateway: <strong>Configuration Required</strong>
                  </div>
                </div>

                {paymentMethod === 'WALLET' && walletShortfallMinor > BigInt(0) && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-800">
                    Insufficient wallet credits ({formatInrMinor(walletShortfallMinor)} short). Switch to <strong>Pay with Own Money</strong> to buy directly!
                  </div>
                )}

                <button
                  disabled={busy}
                  onClick={handleCheckout}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#ff006e] py-2.5 text-xs font-bold text-white hover:bg-[#e50063] disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {busy
                    ? 'Processing Order...'
                    : paymentMethod === 'DIRECT_PAYMENT'
                    ? `Submit Self-Pay Order (${paymentChannel})`
                    : 'Pay with ScholarB Wallet'}
                </button>
                <p className="text-[10px] text-slate-400 text-center">
                  {paymentMethod === 'DIRECT_PAYMENT'
                    ? 'No wallet credits are deducted. Course unlocks after Finance verifies your payment.'
                    : 'Backend verifies authoritative prices, spending policies & idempotency atomically.'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
