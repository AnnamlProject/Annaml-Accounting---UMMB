import React, { useEffect, useMemo, useState } from 'react';
import Header from '../../layout/Header';
import Button from '../../ui/Button';
import Input from '../../ui/Input';
import Select from '../../ui/Select';
import Textarea from '../../ui/Textarea';
import { useData } from '../../../hooks/useData';

/**
 * SALES → SALES ORDER (Mockup)
 * Parity Sage50 + aturan RCA (compact, no-scroll, live journal).
 * Catatan: Sales Order **non-posting**. Jurnal hanya ditampilkan saat **preview Invoice**.
 */

// ==== Types ====
interface SOItemLine {
  id: number;
  itemId: string;
  description: string;
  qty: number;
  unit: string;
  basePrice: number; // harga dasar per unit
  discountPct: number; // %
  price: number; // after discount
  taxCodeId: string; // pajak keluaran
  revenueAccountId: string; // akun pendapatan
}

interface TaxCode { id: string; name: string; rate: number; accountId: string }

// ==== Component ====
const SalesOrderModule: React.FC = () => {
  const {
    customers = [],
    items = [],
    chartOfAccounts = [],
    paymentMethods = [],
    warehouses = [],
    salespersons = [],
  } = (useData() as any) || {};

  // ===== Helpers =====
  const fmt = (v: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);
  const todayISO = useMemo(() => new Date().toISOString().split('T')[0], []);

  const filters = {
    isRevenue: (a: any) => a?.tipeAkun === 'Pendapatan' || a?.klasifikasiAkun === 'Revenue',
    isFreightRevenue: (a: any) => (a?.tipeAkun === 'Pendapatan' || a?.klasifikasiAkun === 'Revenue') && /ongkir|freight|shipping|delivery/i.test(a?.namaAkun || ''),
    isTaxPayable: (a: any) => a?.tipeAkun === 'Liabilitas' && /ppn|vat|tax/i.test(a?.namaAkun || ''),
  };

  const revenueAccounts = useMemo(() => chartOfAccounts.filter(filters.isRevenue), [chartOfAccounts]);
  const freightAccounts = useMemo(() => chartOfAccounts.filter(filters.isFreightRevenue), [chartOfAccounts]);
  const taxPayableAccounts = useMemo(() => chartOfAccounts.filter(filters.isTaxPayable), [chartOfAccounts]);

  const defaultRevenueId = revenueAccounts[0]?.id || '';
  const defaultFreightId = freightAccounts[0]?.id || '';
  const defaultTaxAccountId = taxPayableAccounts[0]?.id || '';

  // Mock Tax Codes (bisa diambil dari useData bila ada)
  const taxCodes: TaxCode[] = [
    { id: 'NON', name: 'Non PPN', rate: 0, accountId: '' },
    { id: 'PPN', name: 'PPN 11%', rate: 0.11, accountId: defaultTaxAccountId },
  ];

  // ======= SO Header State (compact) =======
  const [trxType, setTrxType] = useState<'Order' | 'Quote'>('Order');
  const [paymentMode, setPaymentMode] = useState<'Pay Later' | 'Pay Now'>('Pay Later');
  const [paymentMethodId, setPaymentMethodId] = useState('');

  const [customerId, setCustomerId] = useState('');
  const [shipTo, setShipTo] = useState('');

  const [orderNo, setOrderNo] = useState<string>(() => `SO-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-0001`);
  const [date, setDate] = useState(todayISO);
  const [shipDate, setShipDate] = useState('');
  const [salespersonId, setSalespersonId] = useState('');
  const [shipFrom, setShipFrom] = useState('');
  const [project, setProject] = useState('');

  // Terms
  const [earlyDiscPct, setEarlyDiscPct] = useState('');
  const [earlyDiscDays, setEarlyDiscDays] = useState('');
  const [netDays, setNetDays] = useState('');

  const [message, setMessage] = useState('');

  // Lines
  const [lines, setLines] = useState<SOItemLine[]>([
    {
      id: Date.now(),
      itemId: '',
      description: '',
      qty: 0,
      unit: '',
      basePrice: 0,
      discountPct: 0,
      price: 0,
      taxCodeId: 'PPN',
      revenueAccountId: defaultRevenueId,
    },
  ]);

  const [freightAmount, setFreightAmount] = useState<number>(0);
  const [freightAccountId, setFreightAccountId] = useState<string>(defaultFreightId);

  useEffect(() => {
    // Default ship from (primary)
    setShipFrom(warehouses[0]?.id || 'primary');
  }, [warehouses]);

  const pickItem = (id: number, itemId: string) => {
    const item = items.find((it: any) => it.id === itemId) || ({} as any);
    setLines((prev) =>
      prev.map((ln) =>
        ln.id === id
          ? { ...ln, itemId, unit: item.unit || '', description: item.name || ln.description, basePrice: item.price || 0, price: +(item.price || 0) * (1 - (ln.discountPct || 0) / 100) }
          : ln
      )
    );
  };

  const lineChange = (id: number, field: keyof SOItemLine, value: any) => {
    setLines((prev) =>
      prev.map((ln) =>
        ln.id === id
          ? {
              ...ln,
              [field]: field === 'qty' || field === 'basePrice' || field === 'discountPct' ? Number(value) : value,
              price:
                field === 'basePrice' || field === 'discountPct'
                  ? +(field === 'basePrice' ? Number(value) : ln.basePrice) * (1 - +(field === 'discountPct' ? Number(value) : ln.discountPct) / 100)
                  : ln.price,
            }
          : ln
      )
    );
  };

  const addLine = () =>
    setLines((prev) => [
      ...prev,
      {
        id: Date.now(),
        itemId: '',
        description: '',
        qty: 0,
        unit: '',
        basePrice: 0,
        discountPct: 0,
        price: 0,
        taxCodeId: 'PPN',
        revenueAccountId: defaultRevenueId,
      },
    ]);

  const removeLine = (id: number) => setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));

  // ======= Totals =======
  const totals = useMemo(() => {
    const lineSubtotal = lines.reduce((s, ln) => s + ln.qty * ln.price, 0);
    const tax = lines.reduce((s, ln) => {
      const code = taxCodes.find((t) => t.id === ln.taxCodeId) || taxCodes[0];
      return s + ln.qty * ln.price * (code.rate || 0);
    }, 0);
    const subtotal = lineSubtotal + (freightAmount || 0);
    const taxTotal = tax + (freightAmount > 0 ? freightAmount * (taxCodes.find((t) => t.id === 'PPN')?.rate || 0) : 0);
    return { lineSubtotal, subtotal, taxTotal, grand: subtotal + taxTotal };
  }, [lines, freightAmount]);

  // ======= Live Journal (Preview as Invoice) =======
  const [previewAsInvoice, setPreviewAsInvoice] = useState(true);
  const journalLines = useMemo(() => {
    if (!previewAsInvoice) return [] as Array<{ acc: string; dc: 'D' | 'C'; amt: number; memo?: string }>;

    // Preview untuk INVOICE (bukan order). Sederhana: Revenue + Tax Payable vs AR.
    const rev = lines.reduce((s, ln) => s + ln.qty * ln.price, 0) + (freightAmount || 0);
    const tax = totals.taxTotal;
    const ar = rev + tax;

    const jl: Array<{ acc: string; dc: 'D' | 'C'; amt: number; memo?: string }> = [];
    jl.push({ acc: 'Accounts Receivable', dc: 'D', amt: ar, memo: orderNo });

    // Combine revenue ke satu akun default untuk preview; implementasi riil dapat per-barang.
    jl.push({ acc: 'Revenue', dc: 'C', amt: rev, memo: 'Sales Revenue' });
    if (tax > 0) jl.push({ acc: 'Tax Payable (PPN Keluaran)', dc: 'C', amt: tax, memo: 'PPN 11%' });
    return jl;
  }, [previewAsInvoice, lines, totals.taxTotal, freightAmount, orderNo]);

  const journalBalanced = useMemo(() => {
    const d = journalLines.filter((x) => x.dc === 'D').reduce((s, l) => s + l.amt, 0);
    const c = journalLines.filter((x) => x.dc === 'C').reduce((s, l) => s + l.amt, 0);
    return Math.abs(d - c) < 0.005;
  }, [journalLines]);

  // ======= Save/Convert Handlers (mock) =======
  const saveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) return alert('Pilih Customer.');
    alert('Sales Order disimpan (mock).');
  };

  // ======= UI =======
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      <Header title="Sales Order" subtitle="Entry pesanan penjualan — non-posting; jurnal akan terjadi pada saat invoicing." />

      {/* Toolbar atas: Transaction & Payment Method */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-12 gap-3 items-center">
        <div className="col-span-3">
          <Select label="Transaction" value={trxType} onChange={(e) => setTrxType(e.target.value as any)}>
            <option value="Order">Order</option>
            <option value="Quote">Quote</option>
          </Select>
        </div>
        <div className="col-span-3">
          <Select label="Payment Method" value={`${paymentMode}:${paymentMethodId}`} onChange={(e) => {
            const [mode, mid] = e.target.value.split(':');
            setPaymentMode(mode as any); setPaymentMethodId(mid || '');
          }}>
            <option value={`Pay Later:`}>Pay Later</option>
            <optgroup label="Pay Now">
              {paymentMethods.map((m: any) => (
                <option key={m.id} value={`Pay Now:${m.id}`}>{`Pay Now — ${m.name}`}</option>
              ))}
            </optgroup>
          </Select>
        </div>
        <div className="col-span-6 flex justify-end gap-2">
          <Button variant="secondary">Convert…</Button>
          <Button onClick={saveOrder}>Save Order</Button>
        </div>
      </div>

      {/* FORM GRID COMPACT (no scroll) */}
      <form onSubmit={saveOrder} className="bg-white rounded-lg border border-slate-200 p-3">
        <div className="grid grid-cols-12 gap-3 items-start">
          {/* Left */}
          <div className="col-span-7 grid grid-cols-12 gap-3">
            <div className="col-span-8">
              <Select label="Customer *" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="" disabled>— Pilih Customer —</option>
                {customers.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div className="col-span-4 flex items-end">
              <a className="text-xs text-blue-600 underline cursor-pointer">Add</a>
            </div>
            <div className="col-span-12">
              <Textarea label="Shipping Address" rows={2} value={shipTo} onChange={(e) => setShipTo(e.target.value)} />
            </div>
          </div>

          {/* Right */}
          <div className="col-span-5 grid grid-cols-12 gap-3">
            <div className="col-span-6"><Input label="Order No." value={orderNo} onChange={(e) => setOrderNo(e.target.value)} /></div>
            <div className="col-span-6"><Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="col-span-6"><Input label="Shipping Date" type="date" value={shipDate} onChange={(e) => setShipDate(e.target.value)} /></div>
            <div className="col-span-6">
              <Select label="Salesperson" value={salespersonId} onChange={(e) => setSalespersonId(e.target.value)}>
                <option value="">— Pilih —</option>
                {salespersons.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
              </Select>
            </div>
            <div className="col-span-6">
              <Select label="Ship from" value={shipFrom} onChange={(e) => setShipFrom(e.target.value)}>
                <option value="primary">Primary location</option>
                {warehouses.map((w: any) => (<option key={w.id} value={w.id}>{w.name}</option>))}
              </Select>
            </div>
            <div className="col-span-6"><Input label="Project" value={project} onChange={(e) => setProject(e.target.value)} /></div>
          </div>
        </div>

        {/* LINES TABLE */}
        <div className="mt-3 border rounded-md">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-2 py-2 w-[14%]">Item</th>
                <th className="px-2 py-2 w-[6%] text-right">Qty</th>
                <th className="px-2 py-2 w-[10%]">Unit</th>
                <th className="px-2 py-2">Item Description</th>
                <th className="px-2 py-2 w-[10%] text-right">Base Price</th>
                <th className="px-2 py-2 w-[8%] text-right">Disc %</th>
                <th className="px-2 py-2 w-[10%] text-right">Price</th>
                <th className="px-2 py-2 w-[10%] text-right">Amount</th>
                <th className="px-2 py-2 w-[10%]">Tax</th>
                <th className="px-2 py-2 w-[12%]">Account</th>
                <th className="px-2 py-2 w-[6%]">Aksi</th>
              </tr>
            </thead>
          </table>
          <div className="max-h-48 overflow-auto">
            <table className="w-full text-sm">
              <tbody>
                {lines.map((ln) => {
                  const amt = ln.qty * ln.price;
                  return (
                    <tr key={ln.id} className="border-t align-top">
                      <td className="px-2 py-1 w-[14%]">
                        <Select value={ln.itemId} onChange={(e) => pickItem(ln.id, e.target.value)}>
                          <option value="">— Pilih —</option>
                          {items.map((it: any) => (
                            <option key={it.id} value={it.id}>{it.code ? `${it.code} — ${it.name}` : it.name}</option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-2 py-1 w-[6%]"><Input label="" type="number" className="text-right" value={ln.qty} onChange={(e) => lineChange(ln.id, 'qty', e.target.value)} /></td>
                      <td className="px-2 py-1 w-[10%]"><Input label="" value={ln.unit} onChange={(e) => lineChange(ln.id, 'unit', e.target.value)} /></td>
                      <td className="px-2 py-1"><Input label="" value={ln.description} onChange={(e) => lineChange(ln.id, 'description', e.target.value)} /></td>
                      <td className="px-2 py-1 w-[10%]"><Input label="" type="number" className="text-right" value={ln.basePrice} onChange={(e) => lineChange(ln.id, 'basePrice', e.target.value)} /></td>
                      <td className="px-2 py-1 w-[8%]"><Input label="" type="number" className="text-right" value={ln.discountPct} onChange={(e) => lineChange(ln.id, 'discountPct', e.target.value)} /></td>
                      <td className="px-2 py-1 w-[10%] text-right">{fmt(ln.price)}</td>
                      <td className="px-2 py-1 w-[10%] text-right">{fmt(amt)}</td>
                      <td className="px-2 py-1 w-[10%]">
                        <Select value={ln.taxCodeId} onChange={(e) => lineChange(ln.id, 'taxCodeId', e.target.value)}>
                          {taxCodes.map((t) => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-2 py-1 w-[12%]">
                        <Select value={ln.revenueAccountId} onChange={(e) => lineChange(ln.id, 'revenueAccountId', e.target.value)}>
                          {revenueAccounts.map((a: any) => (
                            <option key={a.id} value={a.id}>{a.kodeAkun} — {a.namaAkun}</option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-2 py-1 w-[6%]">
                        <Button type="button" className="!py-1" variant="secondary" onClick={() => removeLine(ln.id)}>Hapus</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="p-2"><Button type="button" variant="secondary" onClick={addLine}>+ Add Line</Button></div>
        </div>

        {/* Footer section: totals + terms + message */}
        <div className="grid grid-cols-12 gap-4 mt-2">
          <div className="col-span-7">
            <div className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-12 md:col-span-12">
                <label className="text-xs font-medium text-slate-600">Early Payment Terms</label>
                <div className="flex items-center gap-2 mt-1">
                  <Input label="" type="number" className="w-24" value={earlyDiscPct} onChange={(e) => setEarlyDiscPct(e.target.value)} />
                  <span className="text-xs text-slate-600">%</span>
                  <Input label="" type="number" className="w-24" value={earlyDiscDays} onChange={(e) => setEarlyDiscDays(e.target.value)} />
                  <span className="text-xs text-slate-600">Days, Net</span>
                  <Input label="" type="number" className="w-24" value={netDays} onChange={(e) => setNetDays(e.target.value)} />
                  <span className="text-xs text-slate-600">Days</span>
                </div>
              </div>

              <div className="col-span-12">
                <Textarea label="Message" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="col-span-5">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-600">Subtotal:</span><span className="font-semibold">{fmt(totals.lineSubtotal)}</span></div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-600">Freight:</span>
                <div className="flex items-center gap-2">
                  <Input label="" type="number" className="w-32 text-right" value={freightAmount} onChange={(e) => setFreightAmount(Number(e.target.value || 0))} />
                  <Select value={freightAccountId} onChange={(e) => setFreightAccountId(e.target.value)}>
                    <option value="">Akun…</option>
                    {freightAccounts.map((a: any) => (<option key={a.id} value={a.id}>{a.kodeAkun} — {a.namaAkun}</option>))}
                  </Select>
                </div>
              </div>
              <div className="flex justify-between"><span className="text-slate-600">Tax:</span><span className="font-semibold">{fmt(totals.taxTotal)}</span></div>
              <div className="flex justify-between pt-1 border-t"><span className="font-semibold">Total:</span><span className="font-bold">{fmt(totals.grand)}</span></div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex justify-end gap-2 border-t pt-3">
          <Button type="button" variant="secondary">Record</Button>
          <Button type="submit">Save</Button>
        </div>
      </form>

      {/* LIVE JOURNAL */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800">Display Journal Transaction Detail (Live)</h3>
          <label className="text-xs text-slate-600 flex items-center gap-2">
            <input type="checkbox" checked={previewAsInvoice} onChange={(e) => setPreviewAsInvoice(e.target.checked)} />
            Preview as Invoice (Sales Order non-posting)
          </label>
        </div>
        {journalLines.length === 0 ? (
          <p className="text-sm text-slate-600 mt-3">Sales Order tidak menghasilkan jurnal. Aktifkan <em>Preview as Invoice</em> untuk melihat jurnal yang akan terjadi saat Order dikonversi menjadi Invoice.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3 py-2 text-left">Account</th>
                  <th className="px-3 py-2 text-left">DC</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2 text-left">Note</th>
                </tr>
              </thead>
              <tbody>
                {journalLines.map((j, i) => (
                  <tr key={i} className="border-b">
                    <td className="px-3 py-2">{j.acc}</td>
                    <td className="px-3 py-2">{j.dc}</td>
                    <td className="px-3 py-2 text-right">{fmt(j.amt)}</td>
                    <td className="px-3 py-2">{j.memo || ''}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 font-semibold">
                  <td className="px-3 py-2 text-right" colSpan={2}>Balanced:</td>
                  <td className="px-3 py-2">{journalBalanced ? 'Yes' : 'No'}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SalesOrderModule;