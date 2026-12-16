import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, Wallet, User, Calendar, IndianRupee, QrCode, CreditCard, Banknote } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Advance, Customer } from '../types';
import { useTranslation } from '../i18n';
import { useAppDialog } from '../hooks/useAppDialog';

const getLocalDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const isValidLedgerDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
};

const normalizeAdvances = (data: unknown): Advance[] => {
  if (!Array.isArray(data)) return [];

  return data.flatMap((value: unknown, index: number) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      console.warn(`[Advances] Skipping invalid transaction at index ${index}.`);
      return [];
    }

    const record = value as Record<string, unknown>;
    const id = record.id;
    const customerId = record.customer_id;
    const date = record.date;
    const amount =
      typeof record.amount === 'number'
        ? record.amount
        : typeof record.amount === 'string' && record.amount.trim()
          ? Number(record.amount)
          : Number.NaN;

    if (
      (typeof id !== 'string' && typeof id !== 'number') ||
      (typeof customerId !== 'string' && typeof customerId !== 'number') ||
      String(id).trim() === '' ||
      String(customerId).trim() === '' ||
      (typeof id === 'number' && !Number.isFinite(id)) ||
      (typeof customerId === 'number' && !Number.isFinite(customerId)) ||
      typeof date !== 'string' ||
      !isValidLedgerDate(date) ||
      !Number.isFinite(amount) ||
      (record.type !== 'advance' && record.type !== 'deduction')
    ) {
      console.warn(`[Advances] Skipping malformed transaction at index ${index}.`);
      return [];
    }

    return [{
      id: String(id),
      customer_id: String(customerId),
      customer_name: typeof record.customer_name === 'string' ? record.customer_name : '',
      date,
      amount: Math.abs(amount),
      type: record.type,
      created_at: typeof record.created_at === 'string' ? record.created_at : '',
    }];
  });
};

const formatCurrency = (amount: number) =>
  `₹${Math.round(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN')}`;

const toSafeNumber = (value: unknown) => {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

interface AdvancesProps {
  customerId?: string;
  vendorId?: string;
  isAdmin?: boolean;
  isVendor?: boolean;
}

export default function Advances({ customerId, vendorId, isAdmin = true, isVendor = false }: AdvancesProps) {
  const { t, lang } = useTranslation();
  const { showAlert, dialog } = useAppDialog();
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => getLocalDateString().slice(0, 7));
  const currentMonth = getLocalDateString().slice(0, 7);

  const [formData, setFormData] = useState({
    customer_id: customerId ? customerId.toString() : '',
    date: getLocalDateString(),
    amount: '',
    type: 'advance'
  });

  const [customerStats, setCustomerStats] = useState<{
    monthlyRevenue: number;
    monthlyAdvances: number;
    monthlyDeductions: number;
    monthlyFeed: number;
    advanceBalance: number;
    pendingPayments: number;
  } | null>(null);

  const [customerCredits, setCustomerCredits] = useState<any[]>([]);

  useEffect(() => {
    fetchAdvances();
    fetchCustomerCredits();
    if (isAdmin || isVendor) {
      fetchCustomers();
    }
  }, [customerId, vendorId, isAdmin, isVendor]);

  const monthlyLedger = useMemo(
    () => advances.filter(advance => advance.date.slice(0, 7) === selectedMonth),
    [advances, selectedMonth]
  );
  const openingBalance = useMemo(
    () => advances.reduce((balance, advance) => {
      if (advance.date.slice(0, 7) >= selectedMonth) return balance;
      return balance + (advance.type === 'advance' ? advance.amount : -advance.amount);
    }, 0),
    [advances, selectedMonth]
  );
  const newAdvances = useMemo(
    () => monthlyLedger.reduce((total, advance) =>
      total + (advance.type === 'advance' ? advance.amount : 0), 0),
    [monthlyLedger]
  );
  const repaidAmount = useMemo(
    () => monthlyLedger.reduce((total, advance) =>
      total + (advance.type === 'deduction' ? advance.amount : 0), 0),
    [monthlyLedger]
  );
  const grossAdvances = openingBalance + newAdvances;
  const closingBalance = grossAdvances - repaidAmount;
  const selectedMonthLabel = new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const fetchCustomerCredits = () => {
    let url = '/api/customer-credits';
    if (customerId) url = `/api/customer-credits?customerId=${customerId}`;
    const token = localStorage.getItem('dairy_auth_token');
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    fetch(url, { headers })
      .then(res => res.ok ? res.json() : [])
      .then(data => setCustomerCredits(Array.isArray(data) ? data : []))
      .catch(() => setCustomerCredits([]));
  };

  useEffect(() => {
    if ((isAdmin || isVendor) && formData.customer_id) {
      fetch(`/api/stats?customerId=${formData.customer_id}`)
        .then(res => res.json())
        .then((data: unknown) => {
          if (!data || typeof data !== 'object' || Array.isArray(data)) {
            setCustomerStats(null);
            return;
          }
          const stats = data as Record<string, unknown>;
          setCustomerStats({
            monthlyRevenue: toSafeNumber(stats.monthlyRevenue),
            monthlyAdvances: toSafeNumber(stats.monthlyAdvances),
            monthlyDeductions: toSafeNumber(stats.monthlyDeductions),
            monthlyFeed: toSafeNumber(stats.monthlyFeed),
            advanceBalance: toSafeNumber(stats.advanceBalance),
            pendingPayments: toSafeNumber(stats.pendingPayments),
          });
        })
        .catch(() => setCustomerStats(null));
    } else {
      setCustomerStats(null);
    }
  }, [formData.customer_id, isAdmin, isVendor]);

  const fetchAdvances = () => {
    let url = '/api/advances';
    if (customerId) url = `/api/advances?customerId=${customerId}`;
    else if (vendorId) url = `/api/advances?vendorId=${vendorId}`;
    fetch(url)
      .then(res => res.json())
      .then(data => setAdvances(normalizeAdvances(data)))
      .catch(error => {
        console.error('[Advances] Failed to load transaction history:', error);
        setAdvances([]);
      });
  };

  const fetchCustomers = () => {
    const url = vendorId ? `/api/customers?vendorId=${vendorId}` : '/api/customers';
    fetch(url)
      .then(res => res.json())
      .then(data => setCustomers(Array.isArray(data) ? data : []))
      .catch(error => {
        console.error('[Advances] Failed to load customers:', error);
        setCustomers([]);
      });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const response = await fetch('/api/advances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...formData,
        customer_id: formData.customer_id,
        amount: parseFloat(formData.amount)
      })
    });

    if (response.ok) {
      const data = await response.json();
      const customer = customers.find(c => c.id.toString() === formData.customer_id);
      const customerName = customer ? customer.name : '';
      
      const newAdvance: Advance = {
        id: data.id || Date.now().toString(),
        customer_id: formData.customer_id,
        customer_name: customerName,
        date: formData.date,
        amount: parseFloat(formData.amount),
        type: formData.type as 'advance' | 'deduction',
        created_at: new Date().toISOString()
      };

      setAdvances(prev => [newAdvance, ...prev]);
    }

    setIsModalOpen(false);
    setFormData({ ...formData, customer_id: customerId ? customerId.toString() : '', amount: '' });
    fetchAdvances();
  };

  const [showConfirmModal, setShowConfirmModal] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    const previousAdvances = [...advances];
    setAdvances(prev => prev.filter(a => a.id !== id));
    setDeletingId(id);
    setShowConfirmModal(null);
    try {
      const response = await fetch(`/api/advances/${id}`, { 
        method: 'DELETE',
        headers: { 'Accept': 'application/json' }
      });
      const data = await response.json();
      if (response.ok && data.success) {
        fetchAdvances();
      } else {
        setAdvances(previousAdvances);
        showAlert({
          title: t('deleteRecord'),
          message: data.message || 'Could not delete record.',
        });
      }
    } catch (err) {
      setAdvances(previousAdvances);
      showAlert({
        title: t('serverConnectionError'),
        message: 'Error connecting to server.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4 md:space-y-6 relative">
      {/* Delete Confirmation */}
      <AnimatePresence>
        {showConfirmModal !== null && (
          <div className="modal-overlay">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl p-6 max-w-xs w-full text-center"
            >
              <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <Trash2 size={26} />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1.5">Delete Record?</h3>
              <p className="text-slate-500 text-sm mb-5">This action cannot be undone.</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowConfirmModal(null)}
                  className="flex-1 py-3 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 transition-colors text-sm touch-btn"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handleDelete(showConfirmModal)}
                  className="flex-1 py-3 px-4 rounded-xl bg-red-600 font-bold text-white hover:bg-red-700 transition-colors shadow-lg text-sm touch-btn"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-end md:gap-6 md:mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 md:px-3 md:py-1 bg-blue-100 text-blue-700 text-[10px] font-black rounded-full uppercase tracking-[0.15em]">
              {t('financialLedger')}
            </span>
          </div>
          <h2 className="page-title">
            {t('advancesPayouts')}
          </h2>
          <p className="text-slate-500 font-medium max-w-md text-xs md:text-base mt-1">
            {isAdmin ? t('overseeLending') : t('reviewHistory')}
          </p>
        </div>

        <div className="flex flex-col gap-3 w-full md:w-auto md:min-w-[min(100%,36rem)]">
          <label className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('selectedMonth')}</span>
            <span className="flex w-full min-w-0 flex-col gap-2 text-sm font-bold text-slate-800 sm:w-auto sm:flex-row sm:items-center">
              <span className="flex min-w-0 items-center gap-2">
                <Calendar size={16} className="shrink-0 text-blue-600" />
                <span className="truncate">{selectedMonthLabel}</span>
              </span>
              <input
                type="month"
                value={selectedMonth}
                max={currentMonth}
                onChange={(event) => setSelectedMonth(event.target.value || currentMonth)}
                aria-label="Select ledger month"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-400 sm:w-auto sm:max-w-[9.5rem] sm:py-1"
              />
            </span>
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 rounded-2xl border border-slate-100 bg-white p-2 shadow-soft">
            {[
              { label: t('openingBalance'), value: openingBalance, color: 'text-slate-900' },
              { label: t('grossAdvances'), value: grossAdvances, color: 'text-blue-700', detail: t('grossAdvancesFormula') },
              { label: t('repaidBillReduction'), value: repaidAmount, color: 'text-emerald-600' },
              { label: t('newAdvances'), value: newAdvances, color: 'text-blue-700' },
              { label: t('closingBalance'), value: closingBalance, color: 'text-orange-600', highlight: true },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`min-w-0 rounded-xl px-2.5 py-3 text-center ${
                  stat.highlight ? 'col-span-2 bg-orange-50/70 sm:col-span-1' : 'bg-slate-50/70'
                }`}
              >
                <p className="break-words text-[8px] leading-tight sm:text-[10px] text-slate-400 uppercase font-black tracking-wide sm:tracking-wider">{stat.label}</p>
                <p className={`break-words text-sm sm:text-base font-display font-bold ${stat.color}`}>{formatCurrency(stat.value)}</p>
                {stat.detail && <p className="break-words text-[8px] leading-tight text-slate-400">{stat.detail}</p>}
              </div>
            ))}
          </div>
          {(isAdmin || isVendor) && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-blue-600 text-white px-5 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 text-sm touch-btn w-full sm:w-auto shrink-0"
            >
              <Plus size={18} />
              {t('newEntry')}
            </button>
          )}
        </div>
      </div>

      {/* Desktop table */}
      <div className="bg-white rounded-2xl md:rounded-[2rem] shadow-soft border border-slate-100 overflow-hidden hidden sm:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse mobile-compact-table">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-50">
                <th className="px-4 md:px-8 py-3 md:py-5 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em]">{t('date')}</th>
                {(isAdmin || isVendor) && <th className="px-4 md:px-8 py-3 md:py-5 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em]">{t('farmer')}</th>}
                <th className="px-4 md:px-8 py-3 md:py-5 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em]">{t('type')}</th>
                <th className="px-4 md:px-8 py-3 md:py-5 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em] text-right">{t('amount')}</th>
                {(isAdmin || isVendor) && <th className="px-4 md:px-8 py-3 md:py-5 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em] text-right">{t('del')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {monthlyLedger.map((advance) => (
                <tr key={advance.id} className="group hover:bg-slate-50/50 transition-all">
                  <td className="px-4 md:px-8 py-3 md:py-6">
                    <p className="text-xs md:text-sm font-bold text-slate-900">{new Date(`${advance.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                    <p className="text-[9px] md:text-[10px] text-slate-400 font-medium">{advance.date.slice(0, 4)}</p>
                  </td>
                  {(isAdmin || isVendor) && (
                    <td className="px-4 md:px-8 py-3 md:py-6">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 md:w-8 md:h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-[10px] uppercase">
                          {(advance.customer_name || t('farmer')).charAt(0)}
                        </div>
                        <span className="font-bold text-slate-700 text-xs md:text-sm tracking-tight truncate max-w-[80px] md:max-w-none">{advance.customer_name || t('farmer')}</span>
                      </div>
                    </td>
                  )}
                  <td className="px-4 md:px-8 py-3 md:py-6">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 md:px-3 md:py-1 rounded-full text-[9px] md:text-[10px] font-black uppercase tracking-widest ${
                      advance.type === 'deduction' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'
                    }`}>
                      <div className={`w-1 h-1 rounded-full ${advance.type === 'deduction' ? 'bg-emerald-500' : 'bg-blue-500'}`} />
                      {advance.type === 'deduction' ? t('billReduction') : t('cashAdvance')}
                    </span>
                  </td>
                  <td className={`px-4 md:px-8 py-3 md:py-6 font-display font-bold text-right text-base md:text-lg ${
                    advance.type === 'deduction' ? 'text-emerald-700' : 'text-blue-700'
                  }`}>{formatCurrency(advance.amount)}</td>
                  {(isAdmin || isVendor) && (
                    <td className="px-4 md:px-8 py-3 md:py-6 text-right">
                      <button
                        disabled={deletingId === advance.id}
                        onClick={() => setShowConfirmModal(advance.id)}
                        className={`p-2 md:p-3 rounded-xl transition-all opacity-0 group-hover:opacity-100 shadow-sm touch-btn ${
                          deletingId === advance.id 
                            ? 'text-slate-200 bg-slate-50' 
                            : 'text-rose-500 hover:bg-rose-50 hover:text-rose-600'
                        }`}
                      >
                        <Trash2 size={15} className={deletingId === advance.id ? 'animate-pulse' : ''} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {monthlyLedger.length === 0 && (
                <tr>
                  <td colSpan={(isAdmin || isVendor) ? 5 : 3} className="p-14 md:p-20 text-center">
                    <div className="w-12 h-12 md:w-16 md:h-16 rounded-2xl md:rounded-[1.5rem] bg-slate-50 flex items-center justify-center text-slate-300 mx-auto mb-3 md:mb-4">
                      <Wallet size={26} className="md:hidden" />
                      <Wallet size={32} className="hidden md:block" />
                    </div>
                    <p className="text-sm font-bold text-slate-400">{t('zeroLedger')}</p>
                    <p className="text-xs text-slate-300">{t('noTransactionsRecorded')} · {selectedMonthLabel}</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile card list */}
      <div className="sm:hidden space-y-2">
        {monthlyLedger.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-200 mx-auto mb-3">
              <Wallet size={24} />
            </div>
            <p className="text-sm font-bold text-slate-400">{t('noTransactions')}</p>
            <p className="text-xs text-slate-300 mt-1">{t('noTransactionsRecorded')} · {selectedMonthLabel}</p>
          </div>
        )}
        {monthlyLedger.map((advance) => (
          <motion.div
            key={advance.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl border border-slate-100 p-3.5 shadow-soft"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  advance.type === 'deduction' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'
                }`}>
                  <Wallet size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                      advance.type === 'deduction' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'
                    }`}>
                      {advance.type === 'deduction' ? t('billReduction') : t('cashAdvance')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {new Date(`${advance.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                  {(isAdmin || isVendor) && <p className="text-[11px] text-slate-400 font-medium">{advance.customer_name || t('farmer')}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <p className={`text-base font-display font-black ${
                  advance.type === 'deduction' ? 'text-emerald-700' : 'text-blue-700'
                }`}>{formatCurrency(advance.amount)}</p>
                {(isAdmin || isVendor) && (
                  <button
                    disabled={deletingId === advance.id}
                    onClick={() => setShowConfirmModal(advance.id)}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-50 transition-colors touch-btn"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Payout Credits & Payments Received */}
      <div className="bg-white rounded-2xl md:rounded-[2rem] shadow-soft border border-slate-100 overflow-hidden mt-6">
        <div className="px-4 py-4 sm:px-5 bg-emerald-50/40 border-b border-emerald-100 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Wallet size={18} className="text-emerald-600" />
            <h3 className="min-w-0 break-words font-bold text-slate-800 text-sm md:text-base">{t('creditsReceived')} / {t('creditHistory')}</h3>
          </div>
          <span className="text-xs font-black text-emerald-700 sm:text-right">
            {t('paymentsReceived')}: ₹{customerCredits.reduce((s, c) => s + (c.amount || 0), 0).toFixed(0)}
          </span>
        </div>

        {customerCredits.length === 0 ? (
          <div className="p-8 text-center text-slate-400 italic text-sm">
            {t('noCreditsYet')}
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {customerCredits.map((credit, idx) => (
              <div key={credit.id || idx} className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/50 transition-colors border-l-4 border-emerald-500">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs">
                    <IndianRupee size={16} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-800 text-xs md:text-sm">
                      {new Date(credit.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                    {credit.note && <p className="text-[10px] text-slate-400 font-medium">{credit.note}</p>}
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-sm md:text-base font-black text-emerald-600">+₹{(credit.amount || 0).toLocaleString('en-IN')}</p>
                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    {credit.payment_mode === 'upi' ? <QrCode size={12} className="text-emerald-600" /> : credit.payment_mode === 'bank_transfer' ? <CreditCard size={12} className="text-blue-600" /> : <Banknote size={12} className="text-amber-600" />}
                    <span className="text-[9px] font-bold text-slate-500">
                      {credit.payment_mode === 'upi' ? 'UPI' : credit.payment_mode === 'bank_transfer' ? 'Bank Transfer' : 'Cash'}
                    </span>
                  </div>
                  {credit.reference_no && (
                    <p className="text-[8px] text-slate-400 font-mono mt-0.5">Ref: {credit.reference_no}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Transaction Modal */}
      {isModalOpen && (
        <div className="sheet-overlay">
          <motion.div 
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 60 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            className="sheet-panel"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden" />
            <div className="flex-shrink-0 p-5 sm:p-8 border-b border-slate-50 flex justify-between items-center">
              <div>
                <h3 className="text-lg sm:text-2xl font-display font-bold text-slate-900 tracking-tight">{t('newTransaction')}</h3>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">{t('financialReconciliation')}</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all touch-btn"
              >
                <Plus size={20} className="rotate-45" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="sheet-body">
                <div className="p-5 sm:p-8 space-y-4 sm:space-y-8">
              {/* Type Toggle */}
                <div className="p-1 bg-slate-100 rounded-xl flex gap-1">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: 'advance' })}
                  className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all touch-btn ${
                    formData.type === 'advance' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                  }`}
                    >
                  {t('giveAdvance')}
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: 'deduction' })}
                  className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all touch-btn ${
                    formData.type === 'deduction' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {t('billReduction')}
                </button>
              </div>

              <div className="space-y-3 sm:space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">{t('selectFarmer')}</label>
                  <div className="relative group">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={16} />
                    <select
                      required
                      value={formData.customer_id}
                      onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                      className="input-base pl-9 appearance-none"
                    >
                      <option value="">{t('chooseCustomer')}</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {(isAdmin || isVendor) && customerStats && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mb-0.5">{t('currentGross')}</p>
                            <p className="text-sm font-display font-bold text-slate-900">₹{customerStats.monthlyRevenue.toFixed(0)}</p>
                      </div>
                      <div className="bg-orange-50 p-3 rounded-xl border border-orange-100">
                            <p className="text-[9px] text-orange-600 uppercase font-black tracking-widest mb-0.5">{t('totalDebt')}</p>
                            <p className="text-sm font-display font-bold text-orange-900">₹{customerStats.advanceBalance.toFixed(0)}</p>
                      </div>
                    </div>
                    
                    <div className={`p-4 rounded-2xl border ${
                      formData.type === 'deduction' ? 'bg-emerald-50/50 border-emerald-100' : 'bg-blue-50/50 border-blue-100'
                    }`}>
                      <div className="flex justify-between items-center mb-1">
                        <p className={`text-[10px] font-black uppercase tracking-[0.15em] ${
                          formData.type === 'deduction' ? 'text-emerald-600' : 'text-blue-600'
                        }`}>
                          {formData.type === 'deduction' ? 'Limit for Reduction' : 'Available for Payout'}
                        </p>
                        <button 
                          type="button"
                          onClick={() => setFormData({ ...formData, amount: customerStats.pendingPayments.toString() })}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all text-white shadow-md active:scale-95 ${
                            formData.type === 'deduction' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                          }`}
                        >
                          Auto Fill
                        </button>
                      </div>
                      <p className={`text-2xl sm:text-3xl font-display font-bold tracking-tight ${
                        formData.type === 'deduction' ? 'text-emerald-900' : 'text-blue-900'
                      }`}>₹{customerStats.pendingPayments.toFixed(0)}</p>
                    </div>
                  </motion.div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">Date</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={15} />
                      <input
                        required
                        type="date"
                        value={formData.date}
                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        className="input-base pl-9"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">Amount</label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 font-bold text-sm">₹</div>
                      <input
                        required
                        type="number"
                        placeholder="0.00"
                        value={formData.amount}
                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                        className="input-base pl-8"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {customerStats && formData.amount && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-3.5 rounded-2xl bg-slate-900 text-white flex justify-between items-center shadow-xl"
                >
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('projectedBalance')}</span>
                  <span className={`font-display font-bold text-xl ${
                    customerStats.pendingPayments - (parseFloat(formData.amount) || 0) < 0 
                      ? 'text-rose-400' 
                      : 'text-emerald-400'
                  }`}>
                    ₹{(customerStats.pendingPayments - (parseFloat(formData.amount) || 0)).toFixed(0)}
                  </span>
                </motion.div>
              )}

                </div> {/* end padding div */}
              </div> {/* end sheet-body */}
              <div className="sheet-footer flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-500 py-4 rounded-xl font-black uppercase tracking-[0.2em] text-xs transition-all active:scale-95 touch-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-[2] bg-slate-900 text-white py-4 rounded-xl font-black uppercase tracking-[0.2em] text-xs hover:bg-slate-800 transition-all shadow-xl active:scale-95 touch-btn"
                >
                  {t('commitTransaction')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {dialog}
    </div>
  );
}
