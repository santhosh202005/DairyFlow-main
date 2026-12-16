import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Calendar, User, Droplets, Search, Filter, ArrowUpDown, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MilkEntry, Customer } from '../types';
import { useTranslation } from '../i18n';
import { triggerMissingEntriesRefresh } from './MissingEntriesAlert';
import { useAppDialog } from '../hooks/useAppDialog';

interface MilkEntriesProps {
  customerId?: string;
  vendorId?: string;
  workerId?: string;
  workerName?: string;
  isAdmin?: boolean;
  isVendor?: boolean;
  isWorker?: boolean;
  defaultRate?: number;
  initialShift?: 'AM' | 'PM';
  initialCustomerId?: string;
  initialDate?: string;
  autoOpenModal?: boolean;
  onAutoOpenHandled?: () => void;
}

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getCurrentMonthKey = () => getLocalDateKey().substring(0, 7);

const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'] as const;

type SortBy = 'date' | 'customer';
type SortDir = 'asc' | 'desc';
type DisplayMilkEntry = MilkEntry & { syncStatus?: 'pending' };

type PendingMilkEntry = {
  queueId: string;
  payload: {
    customer_id: string;
    date: string;
    shift: 'AM' | 'PM';
    liters: number;
    rate?: number;
    worker_id?: string;
  };
  displayEntry: DisplayMilkEntry;
};

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('dairy_auth_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getPendingQueueKey = () => {
  const token = localStorage.getItem('dairy_auth_token');
  return token ? `dairy_pending_milk_entries_${token}` : null;
};

const loadPendingEntries = (): PendingMilkEntry[] => {
  const key = getPendingQueueKey();
  if (!key) return [];
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

const savePendingEntries = (pendingEntries: PendingMilkEntry[]) => {
  const key = getPendingQueueKey();
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(pendingEntries));
};

export default function MilkEntries({
  customerId,
  vendorId,
  workerId,
  workerName,
  isAdmin = true,
  isVendor = false,
  isWorker = false,
  defaultRate,
  initialShift,
  initialCustomerId,
  initialDate,
  autoOpenModal,
  onAutoOpenHandled,
}: MilkEntriesProps) {
  const { t } = useTranslation();
  const { showAlert, dialog } = useAppDialog();

  const [entries, setEntries] = useState<DisplayMilkEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [isLoadingEntries, setIsLoadingEntries] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(Boolean(autoOpenModal));

  const current = useMemo(() => new Date(), []);
  const [selectedMonthIndex, setSelectedMonthIndex] = useState(() => current.getMonth());
  const [selectedYear, setSelectedYear] = useState(() => current.getFullYear());

  const selectedMonthKey = useMemo(() => {
    const mm = String(selectedMonthIndex + 1).padStart(2, '0');
    return `${selectedYear}-${mm}`;
  }, [selectedMonthIndex, selectedYear]);

  const [dateInMonth, setDateInMonth] = useState<string>('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all'>('all');

  const [sortBy, setSortBy] = useState<SortBy>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [formData, setFormData] = useState({
    customer_id: initialCustomerId || (customerId ? customerId.toString() : ''),
    date: initialDate || getLocalDateKey(),
    shift: (initialShift || 'AM') as 'AM' | 'PM',
    liters: '',
    rate: defaultRate?.toString() || '',
    worker_id: ''
  });

  useEffect(() => {
    if (autoOpenModal) {
      setIsModalOpen(true);
      const targetDate = initialDate || getLocalDateKey();
      if (initialDate && initialDate.length >= 7) {
        const [yr, mo] = initialDate.split('-').map(Number);
        if (yr && mo) {
          setSelectedYear(yr);
          setSelectedMonthIndex(mo - 1);
        }
      }
      setFormData(prev => ({
        ...prev,
        shift: initialShift || prev.shift,
        customer_id: initialCustomerId || prev.customer_id,
        date: targetDate,
      }));
      onAutoOpenHandled?.();
    }
  }, [autoOpenModal, initialShift, initialCustomerId, initialDate, onAutoOpenHandled]);

  useEffect(() => {
    if (customerId) {
      setFormData((prev) => ({
        ...prev,
        customer_id: customerId.toString(),
        rate: prev.rate || defaultRate?.toString() || '30',
      }));
    }
  }, [customerId, defaultRate]);

  useEffect(() => {
    if (formData.customer_id && (isAdmin || isVendor)) {
      const customer = customers.find(c => c.id.toString() === formData.customer_id);
      if (customer && customer.default_rate) {
        setFormData(prev => ({ ...prev, rate: customer.default_rate?.toString() || '30' }));
      }
    }
  }, [formData.customer_id, customers, isAdmin, isVendor]);

  useEffect(() => {
    setPage(1);
  }, [selectedMonthKey, sortBy, sortDir, dateInMonth, paymentStatusFilter, pageSize, customerId]);

  const getVisiblePendingEntries = () => {
    const pending = loadPendingEntries();
    return customerId
      ? pending.filter((item) => item.displayEntry.customer_id === customerId.toString())
      : pending;
  };

  const fetchEntries = () => {
    setIsLoadingEntries(true);
    let url = '/api/entries';
    if (customerId) url = `/api/entries?customerId=${customerId}`;
    else if (vendorId) url = `/api/entries?vendorId=${vendorId}`;
    fetch(url, { headers: getAuthHeaders() })
      .then(res => res.json())
      .then(data => {
        const pendingEntries = getVisiblePendingEntries();
        setPendingCount(loadPendingEntries().length);
        setEntries([...pendingEntries.map((item) => item.displayEntry), ...data]);
      })
      .catch(() => {
        const pendingEntries = getVisiblePendingEntries();
        setPendingCount(loadPendingEntries().length);
        setEntries(pendingEntries.map((item) => item.displayEntry));
      })
      .finally(() => setIsLoadingEntries(false));
  };

  const syncPendingEntries = async () => {
    if (!navigator.onLine) return;

    const pendingEntries = loadPendingEntries();
    if (pendingEntries.length === 0) {
      setPendingCount(0);
      return;
    }

    const remainingEntries: PendingMilkEntry[] = [];
    let didSyncEntries = false;
    let deactivatedEntryMessage: string | null = null;
    for (const pendingEntry of pendingEntries) {
      try {
        const response = await fetch('/api/entries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
          },
          body: JSON.stringify(pendingEntry.payload),
        });
        const data = await response.json().catch(() => null);
        const duplicateEntry = response.status === 400 && String(data?.message || '').toLowerCase().includes('already exists');
        const deactivatedCustomer = response.status === 403 &&
          String(data?.message || '').includes('This customer profile is deactivated');
        if (deactivatedCustomer) {
          deactivatedEntryMessage = String(data.message);
          console.warn('[MilkEntries] Discarded queued entry for a deactivated customer.');
          continue;
        }
        if (!response.ok && !duplicateEntry) {
          remainingEntries.push(pendingEntry);
        } else {
          didSyncEntries = true;
        }
      } catch {
        remainingEntries.push(pendingEntry);
      }
    }

    savePendingEntries(remainingEntries);
    setPendingCount(remainingEntries.length);
    if (deactivatedEntryMessage) setSyncError(deactivatedEntryMessage);
    else if (remainingEntries.length === 0) setSyncError(null);
    fetchEntries();
    if (didSyncEntries) triggerMissingEntriesRefresh();
  };

  useEffect(() => {
    syncPendingEntries().finally(fetchEntries);
    if (isAdmin || isVendor) fetchCustomers();
    const handleOnline = () => { syncPendingEntries(); };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId, vendorId, isAdmin, isVendor]);

  const filteredEntries = useMemo(() => {
    let res = entries.filter((entry) => entry.date.startsWith(selectedMonthKey));

    if (dateInMonth) {
      res = res.filter((e) => e.date === dateInMonth);
    }

    res = res.slice();
    res.sort((a, b) => {
      let va: number | string = '';
      let vb: number | string = '';

      if (sortBy === 'date') {
        va = a.date;
        vb = b.date;
      } else {
        va = a.customer_name || '';
        vb = b.customer_name || '';
      }

      if (typeof va === 'string' && typeof vb === 'string') {
        const cmp = va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' });
        return sortDir === 'asc' ? cmp : -cmp;
      }

      const cmp = Number(va) - Number(vb);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return res;
  }, [entries, selectedMonthKey, dateInMonth, paymentStatusFilter, sortBy, sortDir]);

  const pagedEntries = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredEntries.slice(start, start + pageSize);
  }, [filteredEntries, page, pageSize]);


  const fetchCustomers = () => {
    let url = '/api/customers';
    if (vendorId) url = `/api/customers?vendorId=${vendorId}`;
    fetch(url, { headers: getAuthHeaders() })
      .then(res => res.json())
      .then(data => setCustomers(data));
  };

  useEffect(() => {
    if (vendorId) {
      fetch(`/api/workers?vendorId=${vendorId}`, { headers: getAuthHeaders() })
        .then(res => res.json())
        .then(data => setWorkers(data))
        .catch(() => {});
    }
  }, [vendorId]);

  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isSelectedCustomerDeactivated) {
      setError('Milk entry is not allowed. This customer profile is deactivated.');
      return;
    }
    setIsSubmitting(true);
    const customer = customers.find(c => c.id.toString() === formData.customer_id);
    const customerName = customer ? customer.name : '';

    const selectedWorker = workers.find(w => w.id.toString() === formData.worker_id);
    const selectedWorkerName = selectedWorker ? selectedWorker.name : (isWorker ? workerName : undefined);

    const payload: PendingMilkEntry['payload'] = {
      customer_id: formData.customer_id,
      date: formData.date,
      shift: formData.shift,
      liters: parseFloat(formData.liters),
      rate: formData.rate ? parseFloat(formData.rate) : undefined,
      worker_id: formData.worker_id || undefined,
    };
    const createDisplayEntry = (id: string, syncStatus?: 'pending'): DisplayMilkEntry => ({
      id,
      customer_id: formData.customer_id,
      customer_name: customerName,
      date: formData.date,
      shift: formData.shift,
      liters: parseFloat(formData.liters),
      rate: currentRate,
      amount: parseFloat(formData.liters) * currentRate,
      worker_id: formData.worker_id || (isWorker ? workerId : undefined),
      worker_name: selectedWorkerName,
      created_at: new Date().toISOString(),
      syncStatus,
    });

    try {
      let response: Response;
      try {
        if (!navigator.onLine) throw new Error('offline');
        response = await fetch('/api/entries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders()
          },
          body: JSON.stringify(payload)
        });
        if (response.status >= 500) throw new Error('server unavailable');
      } catch {
        const pendingEntry: PendingMilkEntry = {
          queueId: `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          payload,
          displayEntry: createDisplayEntry(`offline-${Date.now()}`, 'pending'),
        };
        const pendingEntries = [...loadPendingEntries(), pendingEntry];
        savePendingEntries(pendingEntries);
        setPendingCount(pendingEntries.length);
        setEntries(prev => [pendingEntry.displayEntry, ...prev]);
        setIsModalOpen(false);
        setFormData({ ...formData, customer_id: customerId ? customerId.toString() : '', liters: '', worker_id: '' });
        return;
      }

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.message || 'Failed to save entry');
        return;
      }

      setIsModalOpen(false);
      const newEntry = createDisplayEntry(data?.id || Date.now().toString());

      setEntries(prev => [newEntry, ...prev]);
      setFormData({ ...formData, customer_id: customerId ? customerId.toString() : '', liters: '', worker_id: '' });
      fetchEntries();
      triggerMissingEntriesRefresh();
    } finally {
      setIsSubmitting(false);
    }
  };


  const [showConfirmModal, setShowConfirmModal] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    const previousEntries = [...entries];
    setEntries(prev => prev.filter(entry => entry.id !== id));
    
    setDeletingId(id);
    setShowConfirmModal(null);
    try {
      const response = await fetch(`/api/entries/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
      if (response.ok) {
        fetchEntries();
        triggerMissingEntriesRefresh();
      } else {
        setEntries(previousEntries);
        const data = await response.json().catch(() => ({}));
        showAlert({
          title: 'Unable to delete entry',
          message: data.message || 'Failed to delete entry',
        });
      }
    } catch (err) {
      setEntries(previousEntries);
      showAlert({
        title: t('serverConnectionError'),
        message: 'Error connecting to server',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const currentRate = formData.rate ? parseFloat(formData.rate) : (isAdmin ? 30 : (defaultRate || 30));

  const monthEntriesGrouped = useMemo(() => {
    // Group by date + customer so we can show Morning/Evening in a single row
    type Row = {
      id: string;
      date: string;
      customer_id: string;
      customer_name: string;
      pending: boolean;
      morningLiters: number;
      eveningLiters: number;
      rate: number;
      totalLiters: number;
      totalAmount: number;
      workers: string[];
    };

    const map = new Map<string, Row>();

    for (const e of filteredEntries) {
      const key = `${e.date}__${e.customer_id}`;
      const rate = e.rate ?? currentRate;

      const row = map.get(key) || {
        id: key,
        date: e.date,
        customer_id: e.customer_id,
        customer_name: e.customer_name || '',
        pending: false,
        morningLiters: 0,
        eveningLiters: 0,
        rate,
        totalLiters: 0,
        totalAmount: 0,
        workers: [],
      };

      if (e.shift === 'AM') row.morningLiters += e.liters;
      else row.eveningLiters += e.liters;

      if (e.worker_name && !row.workers.includes(e.worker_name)) {
        row.workers.push(e.worker_name);
      }

      row.rate = row.rate || rate;
      row.pending = row.pending || e.syncStatus === 'pending';
      row.totalLiters = row.morningLiters + row.eveningLiters;
      row.totalAmount = row.totalLiters * row.rate;

      map.set(key, row);
    }


    const rows = Array.from(map.values());

    // Apply sort again at row level
    rows.sort((a, b) => {
      if (sortBy === 'date') {
        const cmp = a.date.localeCompare(b.date);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const cmp = (a.customer_name || '').localeCompare(b.customer_name || '', undefined, { numeric: true, sensitivity: 'base' });
      return sortDir === 'asc' ? cmp : -cmp;
    });


    return rows;
  }, [filteredEntries, currentRate, sortBy, sortDir]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return monthEntriesGrouped.slice(start, start + pageSize);
  }, [monthEntriesGrouped, page, pageSize]);

  const monthlyTotals = useMemo(() => {
    const totals = {
      morning: 0,
      evening: 0,
      total: 0,
      amount: 0,
    };

    for (const r of monthEntriesGrouped) {
      totals.morning += r.morningLiters;
      totals.evening += r.eveningLiters;
      totals.total += r.totalLiters;
      totals.amount += r.totalAmount;
    }

    return totals;
  }, [monthEntriesGrouped]);

  const isMobileTiny = typeof window !== 'undefined' ? window.innerWidth <= 540 : false;

  const monthLabel = `${monthNames[selectedMonthIndex]} ${selectedYear}`;
  const canCreateEntry = isAdmin || isVendor || Boolean(customerId);
  const selectedEntryCustomer = customers.find((customer) => String(customer.id) === formData.customer_id);
  const isSelectedCustomerDeactivated = selectedEntryCustomer?.status === 'deactivated';

  const handleOpenNewEntry = () => {
    if (customerId && selectedEntryCustomer?.status === 'deactivated') {
      setError('Milk entry is not allowed. This customer profile is deactivated.');
      return;
    }
    setFormData(prev => ({
      ...prev,
      customer_id: customerId ? customerId.toString() : prev.customer_id,
      date: getLocalDateKey(),
    }));
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-4 md:space-y-10 relative">

      <div className="bg-white rounded-2xl md:rounded-[2.5rem] shadow-soft border border-slate-100 p-4 md:p-6 space-y-4">
        {/* Top controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="page-title">{t('supplyJournal')}</h2>
              <p className="text-slate-500 text-sm">{isAdmin ? t('trackDailyCollections') : t('monitorContributions')}</p>
            </div>
            {canCreateEntry && (
              <button
                type="button"
                onClick={handleOpenNewEntry}
                className="touch-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                aria-label={t('newEntry')}
                title={t('newEntry')}
              >
                <Plus size={22} strokeWidth={2.5} />
              </button>
            )}
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
            {/* Month + Year */}
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <div className="relative">
                <select
                  value={selectedMonthIndex}
                  onChange={(e) => setSelectedMonthIndex(parseInt(e.target.value, 10))}
                  className="input-base w-full !pr-8 !py-2.5 bg-white sm:w-auto"
                  aria-label="Select month"
                >
                  {monthNames.map((m, i) => (
                    <option key={m} value={i}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="relative">
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                  className="input-base w-full !pr-8 !py-2.5 bg-white sm:w-auto"
                  aria-label="Select year"
                >
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const y = current.getFullYear() - idx;
                    return <option key={y} value={y}>{y}</option>;
                  })}
                </select>
              </div>
            </div>
          </div>
        </div>

        {pendingCount > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700">
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            {pendingCount} milk {pendingCount === 1 ? 'entry is' : 'entries are'} saved on this device and will sync when you are online.
          </div>
        )}
        {syncError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
            <ShieldAlert size={15} className="mt-0.5 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="flex gap-3 md:col-span-1">
            <div className="flex-1">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 px-1">Date</label>
              <div className="relative group">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={16} />
                <input
                  type="date"
                  value={dateInMonth}
                  onChange={(e) => setDateInMonth(e.target.value)}
                  className="input-base pl-9 !py-3"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSortBy('date');
                setSortDir((d) => (sortBy === 'date' ? (d === 'asc' ? 'desc' : 'asc') : 'desc'));
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 touch-btn font-bold text-sm text-slate-700"
            >
              <ArrowUpDown size={16} /> Date
            </button>
            <button
              type="button"
              onClick={() => {
                setSortBy('customer');
                setSortDir((d) => (sortBy === 'customer' ? (d === 'asc' ? 'desc' : 'asc') : 'asc'));
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 touch-btn font-bold text-sm text-slate-700"
            >
              <User size={16} /> Customer
            </button>
          </div>

          <div className="text-sm font-bold text-slate-600">
            Showing: <span className="text-emerald-700">{monthLabel}</span>
          </div>
        </div>
      </div>

      <AnimatePresence>

        {showConfirmModal !== null && (
          <div className="modal-overlay">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-2xl md:rounded-[2.5rem] shadow-2xl p-6 md:p-10 max-w-sm w-full text-center border border-white/20"
            >
              <div className="w-14 h-14 md:w-20 md:h-20 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-4 md:mb-6 shadow-inner">
                <Trash2 size={24} className="md:hidden" />
                <Trash2 size={32} className="hidden md:block" />
              </div>
              <h3 className="text-xl md:text-2xl font-display font-bold text-slate-900 mb-2 md:mb-3 tracking-tight">Erase Entry?</h3>
              <p className="text-slate-400 font-medium mb-6 md:mb-8 text-sm leading-relaxed">This will permanently remove this milk supply record from the journal.</p>
              <div className="flex gap-3 md:gap-4">
                <button 
                  onClick={() => setShowConfirmModal(null)}
                  className="flex-1 py-3 md:py-4 px-4 rounded-xl md:rounded-2xl border border-slate-100 font-black text-[11px] uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all active:scale-95 touch-btn"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handleDelete(showConfirmModal!)}
                  className="flex-1 py-3 md:py-4 px-4 rounded-xl md:rounded-2xl bg-rose-500 font-black text-[11px] uppercase tracking-widest text-white hover:bg-rose-600 transition-all shadow-lg shadow-rose-100 active:scale-95 touch-btn"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Loading */}
      {/* Loading */}
      {isLoadingEntries && (
        <div className="bg-white rounded-2xl md:rounded-[2.5rem] shadow-soft border border-slate-100 p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 animate-pulse">
            <Droplets size={28} />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-400">Loading entries...</p>
        </div>
      )}

      {/* Table — desktop & tablet */}
      <div className="bg-white rounded-2xl md:rounded-[2.5rem] shadow-soft border border-slate-100 overflow-hidden hidden sm:block">
        <div className="overflow-x-auto table-scroll-wrapper">
          <table className="w-full text-left border-collapse mobile-compact-table">
            <thead className="sticky top-0 z-10">
              <tr className="bg-white/95 backdrop-blur border-b border-slate-100">
                <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em]">Date</th>
                <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em]">Customer Name</th>
                <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em] text-right">Morning Milk (L)</th>
                <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em] text-right">Evening Milk (L)</th>
                <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em] text-right">Total Milk (L)</th>
                {!isWorker && <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em] text-right">Rate per Liter</th>}
                {!isWorker && <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em] text-right">Total Amount</th>}
                <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em]">Payment Status</th>
                {(isAdmin || isVendor) && <th className="px-4 md:px-10 py-3 md:py-5 font-black text-slate-300 text-[10px] uppercase tracking-[0.2em] text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">

              {pagedRows.map((row: any) => (
                <tr key={row.id} className="group hover:bg-emerald-50/20 transition-all">
                  <td className="px-4 md:px-10 py-3 md:py-6">
                    <p className="text-xs md:text-sm font-bold text-slate-900">{new Date(row.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                    <p className="text-[9px] md:text-[10px] text-slate-400 font-black uppercase tracking-widest leading-none mt-0.5">{new Date(row.date).getFullYear()}</p>
                  </td>
                  <td className="px-4 md:px-10 py-3 md:py-6">
                    <p className="font-bold text-slate-700 text-xs md:text-sm tracking-tight truncate max-w-[120px] md:max-w-none">{row.customer_name}</p>
                    {row.pending && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full mt-1 border border-amber-100">
                        Pending sync
                      </span>
                    )}
                    {row.workers && row.workers.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full mt-1 border border-blue-100/50">
                        👷 {row.workers.join(', ')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full mt-1">
                        🏢 Vendor Direct
                      </span>
                    )}
                  </td>
                  <td className="px-4 md:px-10 py-3 md:py-6 text-right">
                    <p className="text-xs md:text-sm font-bold text-slate-900">{row.morningLiters.toFixed(1)} <span className="text-[9px] uppercase">L</span></p>
                  </td>
                  <td className="px-4 md:px-10 py-3 md:py-6 text-right">
                    <p className="text-xs md:text-sm font-bold text-slate-900">{row.eveningLiters.toFixed(1)} <span className="text-[9px] uppercase">L</span></p>
                  </td>
                  <td className="px-4 md:px-10 py-3 md:py-6 text-right">
                    <p className="text-xs md:text-sm font-bold text-slate-900">{row.totalLiters.toFixed(1)} <span className="text-[9px] uppercase">L</span></p>
                  </td>
                  {!isWorker && (
                    <td className="px-4 md:px-10 py-3 md:py-6 text-right">
                      <p className="text-[10px] font-bold text-slate-700">₹{row.rate}/L</p>
                    </td>
                  )}
                  {!isWorker && (
                    <td className="px-4 md:px-10 py-3 md:py-6 text-right font-display font-black text-emerald-600 text-base md:text-lg tracking-tight">₹{row.totalAmount.toFixed(0)}</td>
                  )}
                  <td className="px-4 md:px-10 py-3 md:py-6">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-black uppercase tracking-widest">
                      Paid
                    </span>
                  </td>
                  {(isAdmin || isVendor) && (
                    <td className="px-4 md:px-10 py-3 md:py-6 text-right">
                      <button
                        disabled={deletingId === row.id}
                        onClick={() => setShowConfirmModal(row.id)}
                        className={`w-9 h-9 md:w-10 md:h-10 rounded-xl transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center mx-auto md:ml-auto md:mr-0 touch-btn ${
                          deletingId === row.id 
                            ? 'text-slate-200 bg-slate-50' 
                            : 'text-rose-400 hover:bg-rose-50 hover:text-rose-600 shadow-sm'
                        }`}
                      >
                        <Trash2 size={16} className={deletingId === row.id ? 'animate-pulse' : ''} />
                      </button>
                    </td>
                  )}

                </tr>
              ))}
              {monthEntriesGrouped.length === 0 && (
                <tr>
                  <td colSpan={(isAdmin || isVendor) ? 7 : 5} className="py-16 md:py-32 text-center">
                    <div className="w-14 h-14 md:w-20 md:h-20 rounded-2xl md:rounded-[2rem] bg-slate-50 flex items-center justify-center text-slate-200 mx-auto mb-4 md:mb-6">
                      <Droplets size={28} className="md:hidden" />
                      <Droplets size={40} className="hidden md:block" />
                    </div>
                    <p className="text-sm md:text-lg font-display font-bold text-slate-400">No Entries Found</p>
                    <p className="text-xs md:text-sm text-slate-300 font-medium">for {monthLabel}</p>
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>
      </div>
      {/* Mobile Card View — xs screens only (reintroduced) */}
      <div className="sm:hidden space-y-2">
        {filteredEntries.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-200 mx-auto mb-3">
              <Droplets size={28} />
            </div>
            <p className="text-sm font-bold text-slate-400">{t('noEntriesYet')}</p>
            <p className="text-xs text-slate-300 font-medium mt-1">{t('tapNewEntry')}</p>
          </div>
        )}
        {filteredEntries.map((entry) => (
          <motion.div
            key={entry.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl border border-slate-100 p-3.5 shadow-soft"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  entry.shift === 'AM' ? 'bg-amber-50 text-amber-600' : 'bg-indigo-50 text-indigo-600'
                }`}>
                  <Droplets size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900">
                      {new Date(entry.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                      entry.shift === 'AM' ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700'
                    }`}>{entry.shift}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    {(isAdmin || isVendor) && (
                      <p className="text-[11px] text-slate-400 font-medium">{entry.customer_name}</p>
                    )}
                    {entry.worker_name ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100/50">
                        👷 {entry.worker_name}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] font-medium text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">
                        🏢 {t('vendorDirect')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                {!isWorker && <p className="text-base font-display font-black text-emerald-600">₹{entry.amount.toFixed(0)}</p>}
                <p className="text-[10px] text-slate-400">
                  {entry.liters.toFixed(1)} L {!isWorker && `· ₹${entry.rate}/L`}
                </p>
              </div>
            </div>
            {(isAdmin || isVendor) && (
              <div className="flex justify-end mt-2 pt-2 border-t border-slate-50">
                <button
                  disabled={deletingId === entry.id}
                  onClick={() => setShowConfirmModal(entry.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-rose-500 hover:bg-rose-50 transition-colors touch-btn"
                >
                  <Trash2 size={13} />
                  {t('delete')}
                </button>
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Milk Entry Modal */}
      {isModalOpen && (
        <div className="milk-entry-modal-overlay">
          <motion.div 
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="milk-entry-modal-panel"
          >
            {/* Fixed header */}
            <div className="flex-shrink-0 px-5 sm:px-8 py-4 border-b border-slate-50 flex justify-between items-center">
              <div>
                <h3 className="text-lg sm:text-2xl font-display font-bold text-slate-900 tracking-tight">{t('milkEntry')}</h3>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">{t('supplyReconciliation')}</p>
              </div>
              <button 
                type="button"
                onClick={() => setIsModalOpen(false)} 
                aria-label={t('close')}
                className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all touch-btn"
              >
                <Plus size={20} className="rotate-45" />
              </button>
            </div>

            {/* Scrollable body + fixed footer */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="sheet-body">
                <div className="p-5 sm:p-8 space-y-4 sm:space-y-6">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="bg-rose-50 text-rose-600 p-3 rounded-xl text-xs font-black uppercase tracking-widest border border-rose-100 flex items-center gap-2 shadow-sm"
                >
                  <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse flex-shrink-0" />
                  {error}
                </motion.div>
              )}
              {isSelectedCustomerDeactivated && (
                <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
                  <ShieldAlert size={18} className="mt-0.5 shrink-0 text-rose-600" />
                  <div>
                    <p className="text-sm font-black text-rose-700">{selectedEntryCustomer?.name} – {t('deactivatedStatus')}</p>
                      <p className="mt-0.5 text-xs font-bold">{t('milkEntryNotAllowed')}</p>
                  </div>
                </div>
              )}
              
              <div className="space-y-4">
                {(isAdmin || isVendor) && (
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">
                      {t('selectFarmer')}
                    </label>
                    <div className="relative group">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={16} />
                      <select
                        required
                        value={formData.customer_id}
                        onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                        className="input-base pl-9 appearance-none"
                      >
                        <option value="">{t('farmerLookup') || 'Farmer lookup...'}</option>
                        {customers.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.status === 'deactivated' ? `🔴 ${c.name} – ${t('deactivatedStatus')}` : c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
                
                {!isWorker && workers.length > 0 && (
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">
                      {t('collectedByWorker')}
                    </label>
                    <div className="relative group">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={16} />
                      <select
                        value={formData.worker_id}
                        onChange={(e) => setFormData({ ...formData, worker_id: e.target.value })}
                        className="input-base pl-9 appearance-none"
                      >
                        <option value="">{t('vendorDirect')}</option>
                        {workers.map(w => (
                          <option key={w.id} value={w.id}>{w.name} (@{w.username})</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
                
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">{t('date')}</label>
                  <div className="relative group">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={16} />
                    <input
                      required
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      className="input-base pl-9"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">{t('volumeL') || 'Volume (L)'}</label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 font-black text-xs uppercase">L</div>
                      <input
                        required
                        type="number"
                        step="0.1"
                        placeholder="0.0"
                        value={formData.liters}
                        onChange={(e) => setFormData({ ...formData, liters: e.target.value })}
                        disabled={isSelectedCustomerDeactivated}
                        className="input-base pl-8 disabled:cursor-not-allowed disabled:bg-rose-50 disabled:text-rose-500"
                      />
                    </div>
                  </div>
                  {(isAdmin || isVendor) && !isWorker && (
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">{t('ratePerL')}</label>
                      <div className="relative group">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 font-black text-xs">₹</div>
                        <input
                          required
                          type="number"
                          step="0.1"
                          placeholder="30.0"
                          value={formData.rate}
                          onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                          className="input-base pl-8"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">{t('batchSchedule')}</label>
                  <div className="p-1 bg-slate-100 rounded-xl flex gap-1">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, shift: 'AM' })}
                      disabled={isSelectedCustomerDeactivated}
                      className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all touch-btn ${
                        formData.shift === 'AM' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                      } disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      🌅 {t('morning')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, shift: 'PM' })}
                      disabled={isSelectedCustomerDeactivated}
                      className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all touch-btn ${
                        formData.shift === 'PM' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                      } disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      🌙 {t('evening')}
                    </button>
                  </div>
                </div>
              </div>
            </div>  {/* end padding div */}

                {/* Valuation card */}
                {!isWorker && (
                  <div className="mx-5 sm:mx-8 mb-4 p-4 rounded-2xl bg-emerald-900 text-white shadow-2xl relative overflow-hidden">
                    <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/5 rounded-full blur-2xl" />
                    <div className="flex justify-between items-center relative z-10">
                      <div>
                        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-400 mb-0.5">Estimated Valuation</p>
                        <p className="text-2xl sm:text-4xl font-display font-bold tracking-tight">
                          ₹{formData.liters ? (parseFloat(formData.liters) * currentRate).toFixed(0) : '0'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[9px] font-black uppercase tracking-widest text-emerald-500">Active Rate</p>
                        <p className="text-sm font-bold text-emerald-400">₹{currentRate}/L</p>
                      </div>
                    </div>
                  </div>
                )}
              </div> {/* end sheet-body */}

              {/* Fixed footer */}
              <div className="sheet-footer flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-500 py-4 rounded-xl font-black uppercase tracking-[0.2em] text-xs transition-all active:scale-95 touch-btn"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isSelectedCustomerDeactivated}
                  className="flex-[2] bg-slate-900 text-white py-4 rounded-xl font-black uppercase tracking-[0.2em] text-xs hover:bg-slate-800 transition-all shadow-xl active:scale-95 touch-btn disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
                >
                  {t('recordEntry')}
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
