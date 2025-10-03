import React, { useMemo, useState } from 'react';
import Header from '../../layout/Header';
import Button from '../../ui/Button';
import Input from '../../ui/Input';
import Select from '../../ui/Select';
import Textarea from '../../ui/Textarea';
import { useData } from '../../../hooks/useData';

/**
 * SALES → RECEIPTS & DEPOSIT (Mockup)
 * Mengikuti Add‑on Rules (compact, no‑scroll, live journal, PSAK guardrails, payment method connectivity).
 * Meniru layar Sage50: Paid By, Deposit To, From (Customer), tabel Invoice/Deposit, kolom Discount, Amount Received,
 * Deposit Amount (prepayment), Total, dan tombol Process + Live Journal.
 */

// ==== Types (local mock) ====
interface ARInvoice {
  id: string;
  customerId: string;
  invoiceNo: string;
  date: string;
  originalAmount: number;
  amountOwing: number;
  discountAvail?: number; // opsional (early payment)
}

interface AllocationRow {
  invoiceId: string;
  amountReceived: number; // uang yang diterima untuk invoice ini
  discountTaken: number;  // diskon yang diambil
}

const SalesReceiptsDeposit: React.FC = () => {
  const { chartOfAccounts = [], customers = [], paymentMethods = [] } = (useData() as any) || {};

  // ====== PSAK filters ======
  const filters = {
    isCashBank: (a: any) => (a?.klasifikasiAkun === 'Cash' || a?.klasifikasiAkun === 'Bank') && a?.tipeAkun === 'Aset',
    isAR: (a: any) => a?.tipeAkun === 'Aset' && (a?.klasifikasiAkun === 'Piutang' || /piutang|receivable|a\/r|ar/i.test(a?.namaAkun || '')),
    isCustomerDeposit: (a: any) => a?.tipeAkun === 'Liabilitas' && (a?.klasifikasiAkun === 'Pendapatan Dimuka' || /deposit|prepaid|unearned|uang muka/i.test(a?.namaAkun || '')),
    isSalesDiscount: (a: any) => a?.klasifikasiAkun === 'Contra Revenue' || (a?.tipeAkun === 'Pendapatan' && /diskon|discount/i.test(a?.namaAkun || '')),
  };

  const bankAccounts = useMemo(() => chartOfAccounts.filter(filters.isCashBank), [chartOfAccounts]);
  const arAccount = useMemo(() => chartOfAccounts.find(filters.isAR), [chartOfAccounts]);
  const depositAccount = useMemo(() => chartOfAccounts.find(filters.isCustomerDeposit), [chartOfAccounts]);
  const discountAccount = useMemo(() => chartOfAccounts.find(filters.isSalesDiscount), [chartOfAccounts]);

  const fmt = (v: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);

  // ====== Form header ======
  const [paidBy, setPaidBy] = useState<'Pay Now'|'Other'>('Pay Now'); // label visual; di Sage ada ikon Paid By
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [depositToId, setDepositToId] = useState<string>(bankAccounts[0]?.id || '');

  const [customerId, setCustomerId] = useState('');
  const [receiptNo, setReceiptNo] = useState(() => `RCPT-${new Date().getFullYear()}${String(new Date().getMonth()+1).padStart(2,'0')}-0001`);
  const [date, setDate] = useState(today);
  const [comment, setComment] = useState('');

  // ====== Mock daftar invoice AR outstanding ======
  const [arInvoices] = useState<ARInvoice[]>([
    { id: 'siv-1', customerId: 'cust1', invoiceNo: 'INV-1001', date: '2024-07-15', originalAmount: 1200000, amountOwing: 1200000, discountAvail: 0 },
    { id: 'siv-2', customerId: 'cust1', invoiceNo: 'INV-1007', date: '2024-07-20', originalAmount: 550000, amountOwing: 300000, discountAvail: 0 },
    { id: 'siv-3', customerId: 'cus2', invoiceNo: 'INV-1012', date: '2024-08-02', originalAmount: 2100000, amountOwing: 2100000, discountAvail: 0 },
  ]);

  // Alokasi hanya untuk invoice milik customer terpilih
  const customerInvoices = useMemo(() => arInvoices.filter(i => !customerId || i.customerId === customerId), [arInvoices, customerId]);

  // Allocation inputs per invoice
  const [allocs, setAllocs] = useState<Record<string, AllocationRow>>({});
  const setAlloc = (invId: string, patch: Partial<AllocationRow>) => {
    setAllocs(prev => ({ ...prev, [invId]: { invoiceId: invId, amountReceived: 0, discountTaken: 0, ...(prev[invId]||{}), ...patch } }));
  };

  // Deposit amount (prepayment) jika ada kelebihan atau tanpa invoice
  const [depositRef, setDepositRef] = useState('');
  const [depositAmount, setDepositAmount] = useState<number>(0);

  // ====== Totals & validation ======
  // FIX: Explicitly type the 'r' parameter in the reduce function to 'AllocationRow' to resolve type error.
  const totalReceivedForInvoices = useMemo(() => Object.values(allocs).reduce((s, r: AllocationRow) => s + (r.amountReceived||0), 0), [allocs]);
  // FIX: Explicitly type the 'r' parameter in the reduce function to 'AllocationRow' to resolve type error.
  const totalDiscountTaken = useMemo(() => Object.values(allocs).reduce((s, r: AllocationRow) => s + (r.discountTaken||0), 0), [allocs]);
  const bankDebit = useMemo(() => totalReceivedForInvoices + (depositAmount||0), [totalReceivedForInvoices, depositAmount]);
  // FIX: Explicitly type the 'r' parameter in the reduce function to 'AllocationRow' to resolve type error.
  const arCredit = useMemo(() => Object.values(allocs).reduce((s, r: AllocationRow) => s + ((r.amountReceived || 0) + (r.discountTaken || 0)), 0), [allocs]);
  const depoCredit = useMemo(() => (depositAmount||0), [depositAmount]);

  const journalRows = useMemo(() => {
    const rows: { acc: string; dc: 'D'|'C'; amt: number; note?: string }[] = [];
    if (bankDebit > 0) rows.push({ acc: (chartOfAccounts.find(a=>a.id===depositToId)?.namaAkun || 'Bank/Cash'), dc: 'D', amt: bankDebit, note: receiptNo });
    if (totalDiscountTaken > 0) rows.push({ acc: discountAccount?.namaAkun || 'Sales Discount (Contra Revenue)', dc: 'D', amt: totalDiscountTaken, note: 'Early payment discount' });
    if (arCredit > 0) rows.push({ acc: arAccount?.namaAkun || 'Accounts Receivable', dc: 'C', amt: arCredit, note: 'Apply to AR' });
    if (depoCredit > 0) rows.push({ acc: depositAccount?.namaAkun || 'Customer Deposits', dc: 'C', amt: depoCredit, note: depositRef || 'Customer deposit' });
    return rows;
  }, [bankDebit, totalDiscountTaken, arCredit, depoCredit, discountAccount, arAccount, depositAccount, chartOfAccounts, depositToId, receiptNo, depositRef]);

  const balanced = useMemo(() => {
    const d = journalRows.filter(j=>j.dc==='D').reduce((s,j)=>s+j.amt,0);
    const c = journalRows.filter(j=>j.dc==='C').reduce((s,j)=>s+j.amt,0);
    return Math.abs(d-c) < 0.005;
  }, [journalRows]);

  const totalFooter = useMemo(() => bankDebit, [bankDebit]);

  // ====== Actions ======
  const process = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) return alert('Pilih Customer terlebih dahulu.');
    if (!depositToId) return alert('Pilih akun Bank/Kas (Deposit To).');
    // Validasi per baris tidak melebihi outstanding
    for (const inv of customerInvoices) {
      const r = allocs[inv.id];
      if (!r) continue;
      const applied = (r.amountReceived||0) + (r.discountTaken||0);
      if (applied > inv.amountOwing + 0.0001) return alert(`Alokasi ke ${inv.invoiceNo} melebihi saldo hutang.`);
    }
    if (!balanced) return alert('Journal belum balance. Periksa angka Amount Received / Discount / Deposit.');
    alert('Receipt/Deposit diproses (mock). Jurnal sudah balance.');
  };

  // ====== UI ======
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      <Header title="Receipts / Deposit" subtitle="Terima pembayaran pelanggan atau catat deposit (prepayment)." />

      {/* Toolbar atas */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-12 gap-3 items-center">
        <div className="col-span-4">
          <Select label="Paid By" value={`${paidBy}:${paymentMethodId}`} onChange={(e)=>{ const [mode, mid] = e.target.value.split(':'); setPaidBy(mode as any); setPaymentMethodId(mid||''); }}>
            <option value={`Other:`}>Cash/Other</option>
            <optgroup label="Pay Now by Method">
              {paymentMethods.map((m:any)=>(<option key={m.id} value={`Pay Now:${m.id}`}>{`Pay Now — ${m.name}`}</option>))}
            </optgroup>
          </Select>
        </div>
        <div className="col-span-4">
          <Select label="Deposit To (Kas/Bank) *" value={depositToId} onChange={(e)=>setDepositToId(e.target.value)}>
            {bankAccounts.length===0 && <option value="">(Tidak ada akun Kas/Bank)</option>}
            {bankAccounts.map((a:any)=>(<option key={a.id} value={a.id}>{a.kodeAkun} — {a.namaAkun}</option>))}
          </Select>
        </div>
        <div className="col-span-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={process}>Process</Button>
        </div>
      </div>

      {/* Header blok biru ala Sage */}
      <div className="bg-blue-50 rounded-lg border border-blue-100 p-3">
        <div className="grid grid-cols-12 gap-3 items-end">
          <div className="col-span-7 grid grid-cols-12 gap-3">
            <div className="col-span-12"><label className="text-xs text-slate-600">Rec'd</label><div className="text-sm font-semibold">RCA • PESONA</div></div>
            <div className="col-span-8">
              <Select label="From (Customer) *" value={customerId} onChange={(e)=>setCustomerId(e.target.value)}>
                <option value="" disabled>— Pilih Customer —</option>
                {customers.map((c:any)=>(<option key={c.id} value={c.id}>{c.name}</option>))}
              </Select>
            </div>
            <div className="col-span-4"><Input label="Date" type="date" value={date} onChange={(e)=>setDate(e.target.value)} /></div>
          </div>
          <div className="col-span-5 grid grid-cols-12 gap-3">
            <div className="col-span-8"><Input label="Receipt No." value={receiptNo} onChange={(e)=>setReceiptNo(e.target.value)} /></div>
            <div className="col-span-4"><Input label="Amount (info)" value={fmt(totalFooter)} readOnly /></div>
          </div>
        </div>
      </div>

      {/* Table invoices */}
      <div className="bg-white rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th className="px-2 py-2 w-[10%]">Invoice Date</th>
              <th className="px-2 py-2 w-[20%]">Invoice or Deposit</th>
              <th className="px-2 py-2 w-[12%] text-right">Original Amount</th>
              <th className="px-2 py-2 w-[12%] text-right">Amount Owing</th>
              <th className="px-2 py-2 w-[12%] text-right">Discount Available</th>
              <th className="px-2 py-2 w-[12%] text-right">Discount Taken</th>
              <th className="px-2 py-2 w-[12%] text-right">Amount Received</th>
            </tr>
          </thead>
        </table>
        <div className="max-h-48 overflow-auto">
          <table className="w-full text-sm">
            <tbody>
              {customerInvoices.length === 0 ? (
                <tr><td className="px-2 py-3 text-center text-slate-500" colSpan={7}>Tidak ada invoice untuk customer ini.</td></tr>
              ) : (
                customerInvoices.map(inv => {
                  const row = allocs[inv.id] || { invoiceId: inv.id, amountReceived: 0, discountTaken: 0 };
                  const applied = (row.amountReceived||0) + (row.discountTaken||0);
                  const exceeded = applied > inv.amountOwing + 0.0001;
                  return (
                    <tr key={inv.id} className={`border-t ${exceeded ? 'bg-red-50' : ''}`}>
                      <td className="px-2 py-1 w-[10%]">{inv.date}</td>
                      <td className="px-2 py-1 w-[20%] font-medium">{inv.invoiceNo}</td>
                      <td className="px-2 py-1 w-[12%] text-right">{fmt(inv.originalAmount)}</td>
                      <td className="px-2 py-1 w-[12%] text-right">{fmt(inv.amountOwing)}</td>
                      <td className="px-2 py-1 w-[12%] text-right">{fmt(inv.discountAvail||0)}</td>
                      <td className="px-2 py-1 w-[12%]"><Input label="" type="number" step="0.01" className="text-right" value={row.discountTaken} onChange={(e)=>setAlloc(inv.id,{ discountTaken: Number(e.target.value||0) })}/></td>
                      <td className="px-2 py-1 w-[12%]"><Input label="" type="number" step="0.01" className="text-right" value={row.amountReceived} onChange={(e)=>setAlloc(inv.id,{ amountReceived: Number(e.target.value||0) })}/></td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer like Sage: deposit + total + process */}
        <div className="p-3 grid grid-cols-12 gap-3 items-center">
          <div className="col-span-8">
            <div className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-4"><Input label="Deposit Reference No." value={depositRef} onChange={(e)=>setDepositRef(e.target.value)} /></div>
              <div className="col-span-4"><Textarea label="Comment" rows={1} value={comment} onChange={(e)=>setComment(e.target.value)} /></div>
            </div>
          </div>
          <div className="col-span-4 grid grid-cols-12 gap-2 items-center">
            <div className="col-span-7 flex items-center justify-between"><span className="text-sm text-slate-600">Deposit Amount</span></div>
            <div className="col-span-5"><Input label="" type="number" step="0.01" className="text-right" value={depositAmount} onChange={(e)=>setDepositAmount(Number(e.target.value||0))} /></div>
            <div className="col-span-7 flex items-center justify-between font-semibold mt-1"><span>Total</span></div>
            <div className="col-span-5 font-bold text-right mt-1">{fmt(totalFooter)}</div>
          </div>
        </div>
      </div>

      {/* Live Journal */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800">Display Journal Transaction Detail (Live)</h3>
          <div className="text-xs text-slate-600">Balanced: <span className={`font-semibold ${balanced? 'text-green-600' : 'text-red-600'}`}>{balanced? 'Yes' : 'No'}</span></div>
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
              {journalRows.map((j,i)=> (
                <tr key={i} className="border-b">
                  <td className="px-3 py-2">{j.acc}</td>
                  <td className="px-3 py-2">{j.dc}</td>
                  <td className="px-3 py-2 text-right">{fmt(j.amt)}</td>
                  <td className="px-3 py-2">{j.note||''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-slate-500 mt-2">Formula: Dr Bank + Dr Sales Discount = Cr Accounts Receivable + Cr Customer Deposits.</p>
        </div>
        <div className="pt-3 flex justify-end border-t mt-3"><Button onClick={process}>Process</Button></div>
      </div>
    </div>
  );
};

export default SalesReceiptsDeposit;