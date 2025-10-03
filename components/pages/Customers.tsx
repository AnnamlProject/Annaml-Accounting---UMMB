import React, { useMemo, useState } from 'react';
import Header from '../layout/Header';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';

/**
 * SALES → CUSTOMERS (Mockup)
 * Target UI: Compact, satu halaman tanpa scroll (1366×768) dengan grid rapat.
 * Fitur: List, Create (compact form), File Modal (Download template, Export, Import Excel).
 */

interface Customer {
  id: number;
  code: string;
  name: string;
  contact: string;
  address: string;
  phone: string;
  email: string;
  creditLimit: number;
  paymentTerms: string;
}

type View = 'list' | 'create';

const CustomersModule: React.FC = () => {
  const [view, setView] = useState<View>('list');
  const [showFileModal, setShowFileModal] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([
    { id: 1, code: 'CUS-0001', name: 'Customer', contact: '', address: '', phone: '', email: '', creditLimit: 0, paymentTerms: 'Net 30' },
  ]);

  // ====== Create Form State (Compact) ======
  const [autoCode, setAutoCode] = useState(true);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('Net 30');

  // Generate next code
  const nextCode = useMemo(() => {
    const nums = customers
      .map((c) => parseInt(c.code.replace(/[^0-9]/g, ''), 10))
      .filter((n) => !Number.isNaN(n));
    const max = nums.length ? Math.max(...nums) : 0;
    return `CUS-${String(max + 1).padStart(4, '0')}`;
  }, [customers]);

  // Sync auto-code
  React.useEffect(() => {
    if (autoCode) setCode(nextCode);
  }, [autoCode, nextCode]);

  const resetForm = () => {
    setAutoCode(true);
    setName('');
    setContact('');
    setAddress('');
    setPhone('');
    setEmail('');
    setCreditLimit('');
    setPaymentTerms('Net 30');
  };

  const formatCurrency = (v: number) => new Intl.NumberFormat('id-ID').format(v);

  const paymentTermOptions = ['COD', 'Net 7', 'Net 14', 'Net 30', '2/10 Net 30', 'EOM'];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name) {
      alert('Kode dan Nama Customers wajib diisi.');
      return;
    }
    const newC: Customer = {
      id: Date.now(),
      code,
      name,
      contact,
      address,
      phone,
      email,
      creditLimit: Number(creditLimit || 0),
      paymentTerms,
    };
    setCustomers((prev) => [newC, ...prev]);
    setView('list');
    resetForm();
  };

  // ====== LIST VIEW ======
  const ListView = () => (
    <>
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-t-lg p-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Customers</h2>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setShowFileModal(true)} className="bg-white/90 text-blue-700 hover:bg-white">File</Button>
          <Button variant="secondary" onClick={() => setView('create')} className="bg-white/90 text-blue-700 hover:bg-white">+ Add Customers</Button>
        </div>
      </div>
      <div className="bg-white p-6 rounded-b-lg shadow-sm border border-t-0 border-slate-200">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-800 uppercase bg-slate-50">
              <tr>
                {['#', 'KODE CUSTOMERS', 'NAMA CUSTOMERS', 'CONTACT PERSON', 'ALAMAT', 'TELEPON', 'EMAIL', 'LIMIT KREDIT', 'PAYMENT TERMS', 'AKSI'].map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {customers.map((c, idx) => (
                <tr key={c.id} className="border-b hover:bg-slate-50">
                  <td className="px-4 py-3">{idx + 1}</td>
                  <td className="px-4 py-3 font-medium text-blue-700">{c.code}</td>
                  <td className="px-4 py-3">{c.name}</td>
                  <td className="px-4 py-3">{c.contact || '-'}</td>
                  <td className="px-4 py-3 truncate max-w-[240px]" title={c.address}>{c.address || '-'}</td>
                  <td className="px-4 py-3">{c.phone || '-'}</td>
                  <td className="px-4 py-3">{c.email || '-'}</td>
                  <td className="px-4 py-3">{formatCurrency(c.creditLimit)}</td>
                  <td className="px-4 py-3">{c.paymentTerms}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 text-xs">
                      <button className="text-blue-600 hover:underline">View</button>
                      <span className="text-slate-300">•</span>
                      <button className="text-amber-600 hover:underline">Edit</button>
                      <span className="text-slate-300">•</span>
                      <button className="text-rose-600 hover:underline">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* FILE MODAL */}
      {showFileModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white w-[420px] rounded-lg shadow-xl p-5 space-y-4">
            <h4 className="text-sm font-semibold">File Aksi</h4>
            <div className="space-y-2 text-sm">
              <Button variant="secondary" className="w-full justify-start">Download Template Excel</Button>
              <Button variant="secondary" className="w-full justify-start">Export</Button>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Import File Excel:</p>
              <input type="file" className="block w-full border rounded-md px-2 py-1 text-sm" />
              <Button className="w-full">Import</Button>
            </div>
            <div className="pt-1 text-right">
              <Button variant="secondary" onClick={() => setShowFileModal(false)}>Tutup</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // ====== COMPACT CREATE VIEW (No Scroll) ======
  const CreateView = () => (
    <>
      <Header title="Create Customers" />

      <form onSubmit={handleCreate} className="bg-white rounded-lg shadow-sm border border-slate-200 p-4">
        {/* Grid compact: 12 kolom, gap rapat → muat 1 layar */}
        <div className="grid grid-cols-12 gap-3">
          {/* Row 1 */}
          <div className="col-span-5">
            <Input label="Kode Customers" value={code} onChange={(e) => setCode(e.target.value)} disabled={autoCode} placeholder="CUS-0001" />
            <label className="mt-1 flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={autoCode} onChange={(e) => setAutoCode(e.target.checked)} />
              Generate kode customers secara otomatis
            </label>
          </div>
          <div className="col-span-7">
            <Input label="Nama Customers" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>

          {/* Row 2 */}
          <div className="col-span-6">
            <Input label="Contact Person" value={contact} onChange={(e) => setContact(e.target.value)} />
          </div>
          <div className="col-span-3">
            <Input label="Telepon" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="col-span-3">
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          {/* Row 3 */}
          <div className="col-span-7">
            <Textarea label="Alamat" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="col-span-2">
            <Input label="Limit Kredit" type="number" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
          </div>
          <div className="col-span-3">
            <Select label="Payment Terms" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)}>
              {paymentTermOptions.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => setView('list')}>Cancel</Button>
          <Button type="submit">Create Customers</Button>
        </div>
      </form>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {view === 'list' ? <ListView /> : <CreateView />}
    </div>
  );
};

export default CustomersModule;