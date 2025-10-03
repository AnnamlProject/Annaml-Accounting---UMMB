import React, { useEffect, useMemo, useState } from 'react';
import Header from '../../layout/Header';
import Button from '../../ui/Button';
import Input from '../../ui/Input';
import Select from '../../ui/Select';
import Textarea from '../../ui/Textarea';
import { useData } from '../../../hooks/useData';

/**
 * SALES → SALES INVOICE (Mockup)
 * Parity Sage50 + RCA Rules (compact, no-scroll, live journal, PSAK guardrails).
 */

// ===== Types =====
interface InvLine {
  id: number;
  itemId: string;
  description: string;
  qty: number;
  unit: string;
  basePrice: number; // price before discount
  discountPct: number; // %
  price: number; // calculated: basePrice * (1 - discountPct/100)
  taxCodeId: string;
  revenueAccountId: string;
  projectId?: string;
}

interface TaxCode { id: string; name: string; rate: number; accountId: string }
interface JournalRow { accName: string; dc: 'D'|'C'; amount: number; memo?: string }

const SalesInvoiceModule: React.FC = () => {
  const {
    customers = [],
    items = [],
    chartOfAccounts = [],
    paymentMethods = [],
    warehouses = [],
    salespersons = [],
    projects = [],
  } = (useData() as any) || {};

  // ===== Helpers =====
  const fmt = (v: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);
  const todayISO = useMemo(() => new Date().toISOString().split('T')[0], []);

  // PSAK filters
  const filters = {
    isAR: (a: any) => a?.tipeAkun === 'Aset' && (a?.klasifikasiAkun === 'Piutang' || /piutang|receivable|a\/r|ar/i.test(a?.namaAkun||'')),
    isRevenue: (a: any) => a?.tipeAkun === 'Pendapatan' || a?.klasifikasiAkun === 'Revenue',
    isFreightRevenue: (a: any) => (a?.tipeAkun === 'Pendapatan' || a?.klasifikasiAkun === 'Revenue') && /ongkir|freight|shipping|delivery/i.test(a?.namaAkun||''),
    isTaxPayable: (a: any) => a?.tipeAkun === 'Liabilitas' && /ppn|vat|tax|keluaran/i.test(a?.namaAkun||''),
    isCashBank: (a: any) => (a?.klasifikasiAkun === 'Cash' || a?.klasifikasiAkun === 'Bank') && a?.tipeAkun === 'Aset',
  };

  const arAccounts = useMemo(() => chartOfAccounts.filter(filters.isAR), [chartOfAccounts]);
  const revenueAccounts = useMemo(() => chartOfAccounts.filter(filters.isRevenue), [chartOfAccounts]);
  const freightAccounts = useMemo(() => chartOfAccounts.filter(filters.isFreightRevenue), [chartOfAccounts]);
  const taxPayableAccounts = useMemo(() => chartOfAccounts.filter(filters.isTaxPayable), [chartOfAccounts]);
  const cashBankAccounts = useMemo(() => chartOfAccounts.filter(filters.isCashBank), [chartOfAccounts]);

  const defaultRevenueId = revenueAccounts[0]?.id || '';
  const defaultFreightId = freightAccounts[0]?.id || '';
  const defaultARId = arAccounts[0]?.id || '';
  const defaultTaxAccountId = taxPayableAccounts[0]?.id || '';
  const defaultCashBankId = cashBankAccounts[0]?.id || '';

  // Tax codes (mock). Sambungkan ke master pajak bila tersedia.
  const taxCodes: TaxCode[] = [
    { id: 'NON', name: 'Non PPN', rate: 0, accountId: '' },
    { id: 'PPN', name: 'PPN 11%', rate: 0.11, accountId: defaultTaxAccountId },
  ];

  // ===== Header State =====
  const [paymentMode, setPaymentMode] = useState<'Pay Later' | 'Pay Now'>('Pay Later');
  const [paymentMethodId, setPaymentMethodId] = useState('');

  const [customerId, setCustomerId] = useState('');
  const [shipTo, setShipTo] = useState('');

  const [invoiceNo, setInvoiceNo] = useState<string>(() => `INV-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-0001`);
  const [date, setDate] = useState(todayISO);
  const [orderNo, setOrderNo] = useState('');
  const [shipDate, setShipDate] = useState('');
  const [salespersonId, setSalespersonId] = useState('');
  const [shipFrom, setShipFrom] = useState('');
  const [project, setProject] = useState('');

  // Terms & message
  const [earlyDiscPct, setEarlyDiscPct] = useState('');
  const [earlyDiscDays, setEarlyDiscDays] = useState('');
  const [netDays, setNetDays] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => setShipFrom(warehouses[0]?.id || 'primary'), [warehouses]);

  // ===== Lines =====
  const [lines, setLines] = useState<InvLine[]>([{
    id: Date.now(), itemId: '', description: '', qty: 0, unit: '', basePrice: 0, discountPct: 0, price: 0,
    taxCodeId: 'PPN', revenueAccountId: defaultRevenueId, projectId: '',
  }]);

  const pickItem = (id: number, itemId: string) => {
    const it = items.find((x: any) => x.id === itemId) || ({} as any);
    setLines(prev => prev.map(l => l.id === id ? {
      ...l, itemId, unit: it.unit || '', description: it.name || l.description, basePrice: it.price || 0,
      price: +(it.price || 0) * (1 - (l.discountPct || 0)/100)
    } : l));
  };

  const changeLine = (id: number, field: keyof InvLine, value: any) => {
    setLines(prev => prev.map(l => l.id === id ? {
      ...l,
      [field]: ['qty','basePrice','discountPct'].includes(field as string) ? Number(value) : value,
      price: (field === 'basePrice' || field === 'discountPct') ? +((field==='basePrice'? Number(value): l.basePrice) * (1 - (field==='discountPct'? Number(value): l.discountPct)/100)) : l.price
    } : l));
  };

  const addLine = () => setLines(prev => [...prev, { id: Date.now(), itemId: '', description: '', qty: 0, unit: '', basePrice: 0, discountPct: 0, price: 0, taxCodeId: 'PPN', revenueAccountId: defaultRevenueId, projectId: '' }]);
  const removeLine = (id: number) => setLines(prev => prev.length > 1 ? prev.filter(l => l.id !== id) : prev);

  // Freight
  const [freightAmount, setFreightAmount] = useState<number>(0);
  const [freightAccountId, setFreightAccountId] = useState<string>(defaultFreightId);

  // ===== Totals =====
  const totals = useMemo(() => {
    const linesNet = lines.reduce((s, l) => s + l.qty * l.price, 0);
    const taxLines = lines.reduce((s, l) => {
      const t = taxCodes.find(tc => tc.id === l.taxCodeId) || taxCodes[0];
      return s + (l.qty * l.price * (t.rate || 0));
    }, 0);
    const freightTax = freightAmount > 0 ? freightAmount * (taxCodes.find(t => t.id==='PPN')?.rate || 0) : 0;
    const subtotal = linesNet + freightAmount;
    const tax = taxLines + freightTax;
    const grand = subtotal + tax;
    return { linesNet, subtotal, tax, grand };
  }, [lines, freightAmount]);

  // ===== Live Journal =====
  const [activeTab, setActiveTab] = useState<'entry'|'journal'>('entry');

  // Payment connectivity: choose cash/bank from method if Pay Now
  const paymentBankName = useMemo(() => {
    if (paymentMode === 'Pay Later') return '';
    const pm = paymentMethods.find((m: any) => m.id === paymentMethodId);
    const bankAccName = pm?.accounts?.[0]?.accountId
      ? `${(chartOfAccounts.find((a: any) => a.id === pm.accounts[0].accountId) || {}).namaAkun || 'Bank/Cash'}`
      : (cashBankAccounts[0]?.namaAkun || 'Bank/Cash');
    return bankAccName;
  }, [paymentMode, paymentMethodId, paymentMethods, chartOfAccounts, cashBankAccounts]);

  const journal: JournalRow[] = useMemo(() => {
    // Combine by nature (simple preview). In real posting, split per account.
    const rows: JournalRow[] = [];
    if (paymentMode === 'Pay Later') {
      rows.push({ accName: (arAccounts[0]?.namaAkun || 'Accounts Receivable'), dc: 'D', amount: totals.grand, memo: invoiceNo });
    } else {
      rows.push({ accName: paymentBankName || 'Bank/Cash', dc: 'D', amount: totals.grand, memo: `Pay Now ${invoiceNo}` });
    }

    // Revenue (lines + freight)
    const revenueTotal = totals.subtotal - freightAmount; // linesNet
    if (revenueTotal > 0) rows.push({ accName: 'Revenue', dc: 'C', amount: revenueTotal, memo: 'Sales Revenue' });
    if (freightAmount > 0) rows.push({ accName: 'Freight Revenue', dc: 'C', amount: freightAmount, memo: 'Freight' });

    if (totals.tax > 0) rows.push({ accName: 'Tax Payable (PPN Keluaran)', dc: 'C', amount: totals.tax, memo: 'PPN' });
    return rows;
  }, [paymentMode, totals.grand, totals.subtotal, totals.tax, freightAmount, invoiceNo, arAccounts, paymentBankName]);

  const journalBalanced = useMemo(() => {
    const d = journal.filter(j => j.dc==='D').reduce((s,l)=>s+l.amount,0);
    const c = journal.filter(j => j.dc==='C').reduce((s,l)=>s+l.amount,0);
    return Math.abs(d-c) < 0.005;
  }, [journal]);

  // ===== Process (mock) =====
  const process = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) return alert('Pilih Customer.');
    if (!journalBalanced) return alert('Journal belum balance.');
    alert('Sales Invoice diposting (mock).');
  };

  // ===== UI =====
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      <Header title="Sales Invoice" subtitle="Invoice penjualan dengan Live Journal ala Sage 50." />

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-12 gap-3 items-center">
        <div className="col-span-4">
          <Select label="Payment Method" value={`${paymentMode}:${paymentMethodId}`} onChange={(e) => { const [mode, mid] = e.target.value.split(':'); setPaymentMode(mode as any); setPaymentMethodId(mid||''); }}>
            <option value={`Pay Later:`}>Pay Later</option>
            <optgroup label="Pay Now">
              {paymentMethods.map((m: any) => (<option key={m.id} value={`Pay Now:${m.id}`}>{`Pay Now — ${m.name}`}</option>))}
            </optgroup>
          </Select>
        </div>
        <div className="col-span-8 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setActiveTab('entry')}>Entry</Button>
          <Button variant="secondary" onClick={() => setActiveTab('journal')}>Display Journal</Button>
          <Button onClick={process}>Process</Button>
        </div>
      </div>

      {/* Tabs */}
      {activeTab === 'entry' ? (
        <form onSubmit={process} className="bg-white rounded-lg border border-slate-200 p-3">
          {/* Header compact */}
          <div className="grid grid-cols-12 gap-3">
            {/* Left */}
            <div className="col-span-7 grid grid-cols-12 gap-3">
              <div className="col-span-8">
                <Select label="Customer *" value={customerId} onChange={(e)=>setCustomerId(e.target.value)}>
                  <option value="" disabled>— Pilih Customer —</option>
                  {customers.map((c: any)=> <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div className="col-span-4 flex items-end"><a className="text-xs text-blue-600 underline">Add</a></div>
              <div className="col-span-12"><Textarea label="Shipping Address" rows={2} value={shipTo} onChange={(e)=>setShipTo(e.target.value)}/></div>
            </div>

            {/* Right */}
            <div className="col-span-5 grid grid-cols-12 gap-3">
              <div className="col-span-6"><Input label="Invoice No." value={invoiceNo} onChange={(e)=>setInvoiceNo(e.target.value)}/></div>
              <div className="col-span-6"><Input label="Date" type="date" value={date} onChange={(e)=>setDate(e.target.value)}/></div>
              <div className="col-span-6"><Input label="Order/Quote No." value={orderNo} onChange={(e)=>setOrderNo(e.target.value)}/></div>
              <div className="col-span-6"><Input label="Shipping Date" type="date" value={shipDate} onChange={(e)=>setShipDate(e.target.value)}/></div>
              <div className="col-span-6">
                <Select label="Salesperson" value={salespersonId} onChange={(e)=>setSalespersonId(e.target.value)}>
                  <option value="">— Pilih —</option>
                  {salespersons.map((s:any)=>(<option key={s.id} value={s.id}>{s.name}</option>))}
                </Select>
              </div>
              <div className="col-span-6">
                <Select label="Ship from" value={shipFrom} onChange={(e)=>setShipFrom(e.target.value)}>
                  <option value="primary">Primary location</option>
                  {warehouses.map((w:any)=>(<option key={w.id} value={w.id}>{w.name}</option>))}
                </Select>
              </div>
              <div className="col-span-12"><Input label="Project" value={project} onChange={(e)=>setProject(e.target.value)}/></div>
            </div>
          </div>

          {/* Lines table */}
          <div className="mt-3 border rounded-md">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-2 py-2 w-[14%]">Item</th>
                  <th className="px-2 py-2 w-[7%] text-right">Qty</th>
                  <th className="px-2 py-2 w-[8%]">Unit</th>
                  <th className="px-2 py-2">Item Description</th>
                  <th className="px-2 py-2 w-[10%] text-right">Base Price</th>
                  <th className="px-2 py-2 w-[8%] text-right">Disc %</th>
                  <th className="px-2 py-2 w-[10%] text-right">Price</th>
                  <th className="px-2 py-2 w-[10%] text-right">Amount</th>
                  <th className="px-2 py-2 w-[9%]">Tax</th>
                  <th className="px-2 py-2 w-[12%]">Account</th>
                  <th className="px-2 py-2 w-[10%]">Project</th>
                  <th className="px-2 py-2 w-[6%]">Aksi</th>
                </tr>
              </thead>
            </table>
            <div className="max-h-48 overflow-auto">
              <table className="w-full text-sm">
                <tbody>
                  {lines.map(l => {
                    const amt = l.qty * l.price;
                    return (
                      <tr key={l.id} className="border-t align-top">
                        <td className="px-2 py-1 w-[14%]">
                          <Select value={l.itemId} onChange={(e)=>pickItem(l.id, e.target.value)}>
                            <option value="">— Pilih —</option>
                            {items.map((it:any)=>(<option key={it.id} value={it.id}>{it.code ? `${it.code} — ${it.name}` : it.name}</option>))}
                          </Select>
                        </td>
                        <td className="px-2 py-1 w-[7%]"><Input label="" type="number" className="text-right" value={l.qty} onChange={(e)=>changeLine(l.id,'qty',e.target.value)}/></td>
                        <td className="px-2 py-1 w-[8%]"><Input label="" value={l.unit} onChange={(e)=>changeLine(l.id,'unit',e.target.value)}/></td>
                        <td className="px-2 py-1"><Input label="" value={l.description} onChange={(e)=>changeLine(l.id,'description',e.target.value)}/></td>
                        <td className="px-2 py-1 w-[10%]"><Input label="" type="number" className="text-right" value={l.basePrice} onChange={(e)=>changeLine(l.id,'basePrice',e.target.value)}/></td>
                        <td className="px-2 py-1 w-[8%]"><Input label="" type="number" className="text-right" value={l.discountPct} onChange={(e)=>changeLine(l.id,'discountPct',e.target.value)}/></td>
                        <td className="px-2 py-1 w-[10%] text-right">{fmt(l.price)}</td>
                        <td className="px-2 py-1 w-[10%] text-right">{fmt(amt)}</td>
                        <td className="px-2 py-1 w-[9%]">
                          <Select value={l.taxCodeId} onChange={(e)=>changeLine(l.id,'taxCodeId',e.target.value)}>
                            {taxCodes.map(t => (<option key={t.id} value={t.id}>{t.name}</option>))}
                          </Select>
                        </td>
                        <td className="px-2 py-1 w-[12%]">
                          <Select value={l.revenueAccountId} onChange={(e)=>changeLine(l.id,'revenueAccountId',e.target.value)}>
                            {revenueAccounts.map((a:any)=>(<option key={a.id} value={a.id}>{a.kodeAkun} — {a.namaAkun}</option>))}
                          </Select>
                        </td>
                        <td className="px-2 py-1 w-[10%]">
                          <Select value={l.projectId||''} onChange={(e)=>changeLine(l.id,'projectId',e.target.value)}>
                            <option value="">—</option>
                            {projects.map((p:any)=>(<option key={p.id} value={p.id}>{p.name}</option>))}
                          </Select>
                        </td>
                        <td className="px-2 py-1 w-[6%]"><Button type="button" className="!py-1" variant="secondary" onClick={()=>removeLine(l.id)}>Hapus</Button></td>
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
                <div className="col-span-12">
                  <label className="text-xs font-medium text-slate-600">Early Payment Terms</label>
                  <div className="flex items-center gap-2 mt-1">
                    <Input label="" type="number" className="w-24" value={earlyDiscPct} onChange={(e)=>setEarlyDiscPct(e.target.value)}/>
                    <span className="text-xs text-slate-600">%</span>
                    <Input label="" type="number" className="w-24" value={earlyDiscDays} onChange={(e)=>setEarlyDiscDays(e.target.value)}/>
                    <span className="text-xs text-slate-600">Days, Net</span>
                    <Input label="" type="number" className="w-24" value={netDays} onChange={(e)=>setNetDays(e.target.value)}/>
                    <span className="text-xs text-slate-600">Days</span>
                  </div>
                </div>

                <div className="col-span-12"><Textarea label="Message" rows={2} value={message} onChange={(e)=>setMessage(e.target.value)}/></div>
              </div>
            </div>

            <div className="col-span-5">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-600">Subtotal:</span><span className="font-semibold">{fmt(totals.subtotal - freightAmount)}</span></div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-600">Freight:</span>
                  <div className="flex items-center gap-2">
                    <Input label="" type="number" className="w-32 text-right" value={freightAmount} onChange={(e)=>setFreightAmount(Number(e.target.value||0))}/>
                    <Select value={freightAccountId} onChange={(e)=>setFreightAccountId(e.target.value)}>
                      <option value="">Akun…</option>
                      {freightAccounts.map((a:any)=>(<option key={a.id} value={a.id}>{a.kodeAkun} — {a.namaAkun}</option>))}
                    </Select>
                  </div>
                </div>
                <div className="flex justify-between"><span className="text-slate-600">Tax:</span><span className="font-semibold">{fmt(totals.tax)}</span></div>
                <div className="flex justify-between pt-1 border-t"><span className="font-semibold">Total:</span><span className="font-bold">{fmt(totals.grand)}</span></div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="secondary" onClick={()=>setActiveTab('journal')}>Display Journal</Button>
            <Button type="submit">Process</Button>
          </div>
        </form>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-800">Display Journal Transaction Detail (Live)</h3>
            <Button variant="secondary" onClick={()=>setActiveTab('entry')}>Back to Entry</Button>
          </div>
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
                {journal.map((j,i)=> (
                  <tr key={i} className="border-b">
                    <td className="px-3 py-2">{j.accName}</td>
                    <td className="px-3 py-2">{j.dc}</td>
                    <td className="px-3 py-2 text-right">{fmt(j.amount)}</td>
                    <td className="px-3 py-2">{j.memo||''}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 font-semibold">
                  <td className="px-3 py-2 text-right" colSpan={2}>Balanced:</td>
                  <td className="px-3 py-2">{journalBalanced ? 'Yes' : 'No'}</td>
                  <td></td>
                </tr>
                <tr>
                  <td className="px-3 py-2 text-sm text-slate-500" colSpan={4}>
                    {paymentMode==='Pay Now' ? `Pembayaran tunai: Dr Bank/Cash (${paymentBankName})` : 'Penjualan kredit: Dr Accounts Receivable'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesInvoiceModule;
