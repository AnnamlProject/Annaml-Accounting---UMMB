import React, { useMemo, useState } from 'react';
import Header from '../../layout/Header';
import Button from '../../ui/Button';
import Input from '../../ui/Input';
import Select from '../../ui/Select';
import { useData } from '../../../hooks/useData';

/**
 * SALES → PAYMENT METHOD (Mockup)
 * Aturan UI: Form compact 1 layar (tanpa scroll) – grid 12 kolom, gap rapat.
 * Konektivitas: method mengikat ke akun Kas/Bank (PSAK), siap dipakai modul Sales/Purchases/Receipt.
 */

// ===== Types =====
interface LinkedAccountRow {
  id: number;
  accountId: string; // hanya Cash/Bank
  description: string;
}

interface PaymentMethod {
  id: number;
  code: string;
  name: string;
  active: boolean;
  accounts: LinkedAccountRow[]; // daftar akun kas/bank yang terkait
}

type View = 'list' | 'create' | 'edit';

const PaymentMethodModule: React.FC = () => {
  const { chartOfAccounts } = useData();

  const cashBankAccounts = useMemo(
    () => chartOfAccounts.filter((a: any) => (a.klasifikasiAkun === 'Cash' || a.klasifikasiAkun === 'Bank') && a.tipeAkun === 'Aset'),
    [chartOfAccounts]
  );

  // ===== State =====
  const [view, setView] = useState<View>('list');
  const [methods, setMethods] = useState<PaymentMethod[]>([
    { id: 1, code: 'CASH', name: 'CASH', active: true, accounts: [] },
  ]);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);

  // ===== Create/Edit Form (compact) =====
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [active, setActive] = useState<'Ya' | 'Tidak'>('Ya');
  const [rows, setRows] = useState<LinkedAccountRow[]>([{ id: Date.now(), accountId: '', description: '' }]);

  const resetForm = () => {
    setCode('');
    setName('');
    setActive('Ya');
    setRows([{ id: Date.now(), accountId: '', description: '' }]);
  };

  const startCreate = () => {
    resetForm();
    setEditing(null);
    setView('create');
  };

  const startEdit = (m: PaymentMethod) => {
    setEditing(m);
    setCode(m.code);
    setName(m.name);
    setActive(m.active ? 'Ya' : 'Tidak');
    setRows(m.accounts.length ? m.accounts : [{ id: Date.now(), accountId: '', description: '' }]);
    setView('edit');
  };

  const addRow = () => setRows(prev => [...prev, { id: Date.now(), accountId: '', description: '' }]);
  const removeRow = (id: number) => setRows(prev => prev.length > 1 ? prev.filter(r => r.id !== id) : prev);
  const updateRow = (id: number, field: keyof LinkedAccountRow, value: string) => setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));

  // ===== Helpers =====
  const getAcc = (id: string) => chartOfAccounts.find((a: any) => a.id === id);
  const labelAcc = (id: string) => {
    const a = getAcc(id); return a ? `${a.kodeAkun} — ${a.namaAkun}` : '-';
  };

  // ===== Validate & Save =====
  const validate = (): string | null => {
    if (!code.trim()) return 'Kode Method wajib diisi.';
    if (!name.trim()) return 'Nama Method wajib diisi.';
    // minimal 1 akun kas/bank agar terhubung ke modul lain
    const filled = rows.filter(r => r.accountId);
    if (filled.length === 0) return 'Tambahkan minimal 1 Akun Kas/Bank pada Akun Terkait.';
    return null;
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { alert(err); return; }

    const payload: PaymentMethod = {
      id: editing?.id ?? Date.now(),
      code: code.trim().toUpperCase(),
      name: name.trim(),
      active: active === 'Ya',
      accounts: rows.map(r => ({ ...r })),
    };

    setMethods(prev => {
      const exists = prev.some(p => p.id === payload.id);
      return exists ? prev.map(p => p.id === payload.id ? payload : p) : [payload, ...prev];
    });

    // Integration point: expose ke global store/API bila ada
    const maybe = useData() as any;
    if (typeof maybe.addOrUpdatePaymentMethod === 'function') {
      try { maybe.addOrUpdatePaymentMethod(payload); } catch { /* no-op mock */ }
    }

    setView('list');
    resetForm();
  };

  // ===== Views =====
  const ListView = () => (
    <>
      <div className="rounded-t-lg p-4 flex items-center justify-between" style={{ background: '#e8c47a' }}>
        <h2 className="text-lg font-semibold text-slate-900">Payment Method List</h2>
        <Button variant="secondary" onClick={startCreate} className="bg-white text-slate-800 hover:bg-white">+ Add Payment Method</Button>
      </div>
      <div className="bg-white p-6 rounded-b-lg shadow-sm border border-t-0 border-slate-200">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-800 uppercase bg-slate-50">
              <tr>
                {['#', 'KODE METHOD', 'NAMA METHOD', 'STATUS', 'AKSI'].map(h => <th key={h} className="px-4 py-3">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {methods.map((m, i) => (
                <tr key={m.id} className="border-b hover:bg-slate-50">
                  <td className="px-4 py-3">{i + 1}</td>
                  <td className="px-4 py-3 font-medium">{m.code}</td>
                  <td className="px-4 py-3">{m.name}</td>
                  <td className="px-4 py-3">{m.active ? 'Aktif' : 'Nonaktif'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 text-xs">
                      <button onClick={() => startEdit(m)} className="text-blue-600 hover:underline">Edit</button>
                      <span className="text-slate-300">•</span>
                      <button onClick={() => setMethods(prev => prev.filter(x => x.id !== m.id))} className="text-rose-600 hover:underline">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  const CompactForm = () => (
    <>
      <Header title={editing ? 'Edit Payment Method' : 'Create Payment Method'} />
      <form onSubmit={save} className="bg-white rounded-lg shadow-sm border border-slate-200 p-4">
        {/* Grid compact: 12 kolom, gap rapat agar muat 1 layar */}
        <div className="grid grid-cols-12 gap-3">
          {/* Row 1 */}
          <div className="col-span-3"><Input label="Kode Method" value={code} onChange={e => setCode(e.target.value)} placeholder="CASH / TRF / QR" required/></div>
          <div className="col-span-6"><Input label="Nama Method" value={name} onChange={e => setName(e.target.value)} required/></div>
          <div className="col-span-3">
            <Select label="Status Method" value={active} onChange={e => setActive(e.target.value as 'Ya' | 'Tidak')}>
              <option>Ya</option>
              <option>Tidak</option>
            </Select>
          </div>

          {/* Row 2: Akun Terkait */}
          <div className="col-span-12 mt-1">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold text-slate-800">Akun Terkait</h4>
              <Button type="button" variant="secondary" onClick={addRow}>+ Tambah Account</Button>
            </div>
            <div className="border rounded-md">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="px-3 py-2 text-left w-[45%]">Account (Kas/Bank)</th>
                    <th className="px-3 py-2 text-left">Deskripsi</th>
                    <th className="px-3 py-2 text-left w-[10%]">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id} className="border-t">
                      <td className="px-3 py-2">
                        <Select value={r.accountId} onChange={e => updateRow(r.id, 'accountId', e.target.value)}>
                          <option value="">-- Pilih Akun --</option>
                          {cashBankAccounts.map((a: any) => (
                            <option key={a.id} value={a.id}>{a.kodeAkun} — {a.namaAkun}</option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-3 py-2">
                        <Input label="" value={r.description} onChange={e => updateRow(r.id, 'description', e.target.value)} placeholder="contoh: Bank Mandiri QR, Kas Kecil"/>
                      </td>
                      <td className="px-3 py-2">
                        <Button type="button" className="!py-1" variant="secondary" onClick={() => removeRow(r.id)}>Hapus</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 mt-2">Catatan: Hanya akun Kas/Bank (Aset Lancar) yang dapat dipilih agar konsisten PSAK dan terhubung ke modul penerimaan/pembayaran.</p>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => setView('list')}>Kembali</Button>
          <Button type="submit">Simpan</Button>
        </div>
      </form>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {view === 'list' ? <ListView/> : <CompactForm/>}
    </div>
  );
};

export default PaymentMethodModule;