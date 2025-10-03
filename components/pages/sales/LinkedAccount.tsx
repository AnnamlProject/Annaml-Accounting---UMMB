import React, { useEffect, useMemo, useState } from 'react';
import Header from '../../layout/Header';
import Button from '../../ui/Button';
import Select from '../../ui/Select';
import { useData } from '../../../hooks/useData';

/**
 * SALES → LINKED ACCOUNTS (Mockup)
 * Mengikuti koridor PSAK untuk opsi dropdown:
 * - Principal Bank Account    → hanya akun dengan klasifikasiAkun 'Cash' atau 'Bank' (aset lancar)
 * - Accounts Receivable       → hanya akun tipeAkun 'Aset' yang merupakan Piutang Usaha
 * - Default Revenue           → hanya akun tipeAkun 'Pendapatan'
 * - Freight Revenue           → subset dari Pendapatan yang match nama 'Freight/Ongkir/Shipping'
 * - Early Payment Sales Discount → akun kontra-pendapatan khusus diskon penjualan
 * - Deposits & Prepaid Orders → akun tipeAkun 'Liabilitas' (pendapatan diterima dimuka / uang muka pelanggan)
 */

// Bentuk konfigurasi yang akan disimpan
interface SalesLinkedSettings {
  principalBankAccountId: string;
  accountsReceivableId: string;
  defaultRevenueId: string;
  freightRevenueId: string;
  earlyPaymentSalesDiscountId: string;
  depositsAndPrepaidOrdersId: string;
}

const SalesLinkedAccounts: React.FC = () => {
  const { chartOfAccounts } = useData();

  // Helper akses nama/kode akun
  const getAcc = (id: string) => chartOfAccounts.find((a: any) => a.id === id);
  const label = (id: string) => {
    const a = getAcc(id);
    return a ? `${a.kodeAkun} — ${a.namaAkun}` : '-';
  };

  // =================== FILTERS (PSAK GUARDRAILS) ===================
  const cashBank = useMemo(
    () =>
      chartOfAccounts.filter(
        (a: any) => (a.klasifikasiAkun === 'Cash' || a.klasifikasiAkun === 'Bank') && a.tipeAkun === 'Aset'
      ),
    [chartOfAccounts]
  );

  const accountsReceivable = useMemo(
    () =>
      chartOfAccounts.filter((a: any) => {
        const name = String(a.namaAkun || '').toLowerCase();
        return (
          a.tipeAkun === 'Aset' && // aset
          (a.klasifikasiAkun === 'Piutang' || /piutang|receivable|a\/r|ar/.test(name))
        );
      }),
    [chartOfAccounts]
  );

  const revenue = useMemo(
    () => chartOfAccounts.filter((a: any) => a.tipeAkun === 'Pendapatan' || a.klasifikasiAkun === 'Revenue'),
    [chartOfAccounts]
  );

  const freightRevenue = useMemo(
    () =>
      revenue.filter((a: any) =>
        /ongkir|freight|shipping|delivery/i.test(String(a.namaAkun || ''))
      ),
    [revenue]
  );

  const earlyPaymentSalesDiscount = useMemo(
    () =>
      chartOfAccounts.filter((a: any) => {
        const name = String(a.namaAkun || '');
        // kontra pendapatan: bisa disimpan sebagai klasifikasi "Contra Revenue" atau nama akun mengandung keyword
        return (
          a.klasifikasiAkun === 'Contra Revenue' ||
          (a.tipeAkun === 'Pendapatan' && /diskon.*penjualan|sales.*discount|early.*payment/i.test(name))
        );
      }),
    [chartOfAccounts]
  );

  const customerDeposits = useMemo(
    () =>
      chartOfAccounts.filter((a: any) => {
        const name = String(a.namaAkun || '').toLowerCase();
        return (
          a.tipeAkun === 'Liabilitas' &&
          (a.klasifikasiAkun === 'Pendapatan Dimuka' ||
            /uang muka pelanggan|customer deposit|deposit|prepaid order|unearned|diterima dimuka/.test(name))
        );
      }),
    [chartOfAccounts]
  );

  // =================== STATE ===================
  const [settings, setSettings] = useState<SalesLinkedSettings>({
    principalBankAccountId: '',
    accountsReceivableId: '',
    defaultRevenueId: '',
    freightRevenueId: '',
    earlyPaymentSalesDiscountId: '',
    depositsAndPrepaidOrdersId: '',
  });

  // Auto-default ke opsi pertama jika kosong
  useEffect(() => {
    setSettings((prev) => ({
      principalBankAccountId: prev.principalBankAccountId || cashBank[0]?.id || '',
      accountsReceivableId: prev.accountsReceivableId || accountsReceivable[0]?.id || '',
      defaultRevenueId: prev.defaultRevenueId || revenue[0]?.id || '',
      freightRevenueId: prev.freightRevenueId || freightRevenue[0]?.id || '',
      earlyPaymentSalesDiscountId: prev.earlyPaymentSalesDiscountId || earlyPaymentSalesDiscount[0]?.id || '',
      depositsAndPrepaidOrdersId: prev.depositsAndPrepaidOrdersId || customerDeposits[0]?.id || '',
    }));
  }, [cashBank, accountsReceivable, revenue, freightRevenue, earlyPaymentSalesDiscount, customerDeposits]);

  // Validasi PSAK sebelum simpan
  const validate = (): string | null => {
    if (!settings.principalBankAccountId) return 'Principal Bank Account wajib diisi (Kas/Bank).';
    if (!settings.accountsReceivableId) return 'Accounts Receivable wajib diisi (Piutang Usaha).';
    if (!settings.defaultRevenueId) return 'Default Revenue wajib diisi (Pendapatan).';
    if (!settings.earlyPaymentSalesDiscountId) return 'Early Payment Sales Discount wajib diisi (Contra Revenue).';
    if (!settings.depositsAndPrepaidOrdersId) return 'Deposits & Prepaid Orders wajib diisi (Pendapatan diterima dimuka / Liabilitas).';
    return null;
  };

  const handleSave = () => {
    const err = validate();
    if (err) {
      alert(err);
      return;
    }
    // TODO: Integrasikan ke persistence (context/API). Untuk mockup, cukup tampilkan ringkasan.
    console.table({
      PrincipalBank: label(settings.principalBankAccountId),
      AccountsReceivable: label(settings.accountsReceivableId),
      DefaultRevenue: label(settings.defaultRevenueId),
      FreightRevenue: settings.freightRevenueId ? label(settings.freightRevenueId) : '(optional)',
      EarlyPaySalesDiscount: label(settings.earlyPaymentSalesDiscountId),
      DepositsPrepaidOrders: label(settings.depositsAndPrepaidOrdersId),
    });
    alert('Sales → Linked Accounts tersimpan.');
  };

  const handleReset = () => {
    setSettings({
      principalBankAccountId: '',
      accountsReceivableId: '',
      defaultRevenueId: '',
      freightRevenueId: '',
      earlyPaymentSalesDiscountId: '',
      depositsAndPrepaidOrdersId: '',
    });
  };

  // =================== UI ===================
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <Header title="Sales • Linked Accounts" subtitle="Tetapkan akun default untuk modul Customers & Sales (koridor PSAK)" />

      <div className="grid grid-cols-1 gap-6">
        {/* Fake tree nav kiri (mock Sage) */}
        

        {/* Panel kanan (form) */}
        <section className="bg-white rounded-lg border border-slate-200 p-6 space-y-6">
          <p className="text-sm text-slate-600">Ketika memproses <em>sales/invoices/receipts</em>, sistem akan memakai akun-akun default berikut.</p>

          <div className="grid md:grid-cols-2 gap-6">
            <Select
              label="Principal Bank Account *"
              value={settings.principalBankAccountId}
              onChange={(e) => setSettings((s) => ({ ...s, principalBankAccountId: e.target.value }))}
              required
            >
              {cashBank.length === 0 && <option value="">(Tidak ada akun Kas/Bank)</option>}
              {cashBank.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.kodeAkun} — {a.namaAkun}
                </option>
              ))}
            </Select>

            <Select
              label="Accounts Receivable *"
              value={settings.accountsReceivableId}
              onChange={(e) => setSettings((s) => ({ ...s, accountsReceivableId: e.target.value }))}
              required
            >
              {accountsReceivable.length === 0 && <option value="">(Tidak ada akun Piutang Usaha)</option>}
              {accountsReceivable.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.kodeAkun} — {a.namaAkun}
                </option>
              ))}
            </Select>

            <Select
              label="Default Revenue *"
              value={settings.defaultRevenueId}
              onChange={(e) => setSettings((s) => ({ ...s, defaultRevenueId: e.target.value }))}
              required
            >
              {revenue.length === 0 && <option value="">(Tidak ada akun Pendapatan)</option>}
              {revenue.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.kodeAkun} — {a.namaAkun}
                </option>
              ))}
            </Select>

            <Select
              label="Freight Revenue (optional)"
              value={settings.freightRevenueId}
              onChange={(e) => setSettings((s) => ({ ...s, freightRevenueId: e.target.value }))}
            >
              <option value="">— Pilih jika ada —</option>
              {freightRevenue.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.kodeAkun} — {a.namaAkun}
                </option>
              ))}
            </Select>

            <Select
              label="Early Payment Sales Discount * (Contra Revenue)"
              value={settings.earlyPaymentSalesDiscountId}
              onChange={(e) => setSettings((s) => ({ ...s, earlyPaymentSalesDiscountId: e.target.value }))}
              required
            >
              {earlyPaymentSalesDiscount.length === 0 && <option value="">(Tidak ada akun Diskon Penjualan)</option>}
              {earlyPaymentSalesDiscount.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.kodeAkun} — {a.namaAkun}
                </option>
              ))}
            </Select>

            <Select
              label="Deposits & Prepaid Orders * (Unearned Revenue / Liability)"
              value={settings.depositsAndPrepaidOrdersId}
              onChange={(e) => setSettings((s) => ({ ...s, depositsAndPrepaidOrdersId: e.target.value }))}
              required
            >
              {customerDeposits.length === 0 && <option value="">(Tidak ada akun Liabilitas terkait deposit)</option>}
              {customerDeposits.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.kodeAkun} — {a.namaAkun}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t">
            <Button variant="secondary" onClick={handleReset}>Reset</Button>
            <Button onClick={handleSave}>Save</Button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SalesLinkedAccounts;
