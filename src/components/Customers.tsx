import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, Milk, Phone, MapPin, User, CreditCard, Landmark, ShieldAlert, CheckCircle2, History } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Customer } from '../types';
import MilkEntries from './MilkEntries';
import SearchBar from './SearchBar';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { CardGridSkeleton, TableSkeleton } from './Skeleton';
import { normalizeSearchText } from '../utils/search';
import { useTranslation } from '../i18n';
import { useAppDialog } from '../hooks/useAppDialog';

interface CustomersProps {
  vendorId?: string;
  isVendor?: boolean;
  readOnly?: boolean;
  isAdmin?: boolean;
}

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('dairy_auth_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

function CustomerStatusBadge({ customer }: { customer: Customer }) {
  const { t } = useTranslation();
  if (customer.status === 'deactivated') {
    return <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-rose-700">{t('deactivatedStatus')}</span>;
  }
  if (customer.reactivated_at) {
    return <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-emerald-700">{t('reactivatedStatus')}</span>;
  }
  return <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-emerald-700">{t('activeStatus')}</span>;
}

export default function Customers({ vendorId, isVendor, readOnly = false, isAdmin = false }: CustomersProps) {
  const { t } = useTranslation();
  const { confirm, showAlert, dialog } = useAppDialog();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vendorOverview, setVendorOverview] = useState<any[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [historyCustomerId, setHistoryCustomerId] = useState<string | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [statusChangeCustomer, setStatusChangeCustomer] = useState<Customer | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusChangeError, setStatusChangeError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'deactivated'>('all');
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [statusHistory, setStatusHistory] = useState<Array<{
    id: number;
    previous_status: string;
    new_status: string;
    changed_at: string;
    changed_by: string;
  }>>([]);
  const debouncedSearch = useDebouncedValue(search, 400);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    username: '',
    password: '',
    default_rate: 30,
    gender: 'male' as 'male' | 'female',
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    upi_id: '',
  });

  useEffect(() => {
    setIsLoading(true);
    if (readOnly) {
      fetch('/api/admin/overview', { headers: getAuthHeaders() })
        .then(res => res.json())
        .then((data) => {
          setVendorOverview(data.vendors || []);
        })
        .catch(() => setVendorOverview([]))
        .finally(() => setIsLoading(false));
    }
    fetchCustomers();
  }, [vendorId, readOnly]);

  const fetchCustomers = () => {
    const url = vendorId ? `/api/customers?vendorId=${vendorId}` : '/api/customers';
    fetch(url, { headers: getAuthHeaders() })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || `Customer request failed (${res.status})`);
        return data;
      })
      .then(data => setCustomers(Array.isArray(data) ? data : []))
      .catch(err => {
        console.error('[Customers] Customer list load failed:', err);
        setCustomers([]);
      })
      .finally(() => setIsLoading(false));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingCustomer ? `/api/customers/${editingCustomer.id}` : '/api/customers';
    const method = editingCustomer ? 'PUT' : 'POST';
    const payload: any = { ...formData };
    // Auto-assign vendor_id when vendor is creating a customer
    if (!editingCustomer && vendorId) payload.vendor_id = vendorId;

    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });

    setIsModalOpen(false);
    setEditingCustomer(null);
    setFormData({ name: '', phone: '', address: '', username: '', password: '', default_rate: 30, gender: 'male', bank_name: '', account_number: '', ifsc_code: '', upi_id: '' });
    fetchCustomers();
  };

  const handleDelete = async (id: string) => {
    if (!(await confirm({
      title: t('deleteRecord'),
      message: 'Are you sure you want to delete this customer?',
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      tone: 'danger',
    }))) return;
    try {
      const response = await fetch(`/api/customers/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || 'Unable to delete customer.');
      fetchCustomers();
    } catch (error) {
      showAlert({
        title: 'Unable to delete customer',
        message: error instanceof Error ? error.message : 'Please check your connection and try again.',
      });
    }
  };

  const handleStatusChange = (customer: Customer) => {
    if (!isVendor) return;
    setStatusChangeError(null);
    setStatusChangeCustomer(customer);
  };

  const confirmStatusChange = async () => {
    if (!isVendor || !statusChangeCustomer || isUpdatingStatus) return;
    const customer = statusChangeCustomer;
    const isDeactivated = customer.status === 'deactivated';
    const nextStatus = isDeactivated ? 'active' : 'deactivated';
    setIsUpdatingStatus(true);
    try {
      const response = await fetch(`/api/customers/${customer.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ status: nextStatus }),
      });
      const responseText = await response.text();
      let result: { message?: string };
      try {
        result = JSON.parse(responseText);
      } catch {
        const isHtmlResponse = /^\s*<(?:!doctype|html)/i.test(responseText);
        throw new Error(isHtmlResponse
          ? 'The profile status API is unavailable. Restart the DairyFlow server or deploy the latest backend, then try again.'
          : 'The server returned an invalid response. Please try again.');
      }
      if (!response.ok) throw new Error(result?.message || 'Unable to update customer status.');
      setStatusChangeCustomer(null);
      setStatusChangeError(null);
      await fetchCustomers();
    } catch (error) {
      console.error('[Customers] Profile status update failed:', error);
      setStatusChangeError(error instanceof Error ? error.message : 'Unable to update customer status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const openStatusHistory = async (customer: Customer) => {
    if (!isVendor) return;
    setHistoryCustomer(customer);
    setStatusHistory([]);
    try {
      const response = await fetch(`/api/customers/${customer.id}/status-history`, { headers: getAuthHeaders() });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Unable to load status history.');
      setStatusHistory(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('[Customers] Status history load failed:', error);
      showAlert({
        title: t('profileStatusHistory'),
        message: error instanceof Error ? error.message : 'Unable to load status history.',
      });
      setHistoryCustomer(null);
    }
  };

  const searchTerm = normalizeSearchText(debouncedSearch);
  const activeCount = customers.filter((customer) => customer.status !== 'deactivated').length;
  const deactivatedCount = customers.length - activeCount;
  const filteredCustomers = customers.filter(c => {
    if (!c || typeof c !== 'object') return false;
    if (statusFilter === 'active' && c.status === 'deactivated') return false;
    if (statusFilter === 'deactivated' && c.status !== 'deactivated') return false;
    if (!searchTerm) return true;
    return (
      normalizeSearchText(c.name).includes(searchTerm) ||
      normalizeSearchText(c.id).includes(searchTerm) ||
      normalizeSearchText(c.phone).includes(searchTerm)
    );
  });

  const filteredVendors = (vendorOverview || []).filter((v: any) => {
    if (!v || typeof v !== 'object') return false;
    if (!searchTerm) return true;
    return (
      normalizeSearchText(v.name).includes(searchTerm) ||
      normalizeSearchText(v.username).includes(searchTerm)
    );
  });

  return (
    <div className="min-w-0 w-full space-y-5 md:space-y-7">
      <section className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-white via-white to-emerald-50/70 p-4 shadow-sm sm:p-5">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">DairyFlow</p>
            <h2 className="mt-1 truncate font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">{t(readOnly ? 'vendors' : 'farmers')}</h2>
          </div>
          <div className="inline-flex shrink-0 items-center gap-2 rounded-2xl border border-white bg-white/90 px-3 py-2 shadow-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <User size={17} />
            </span>
            <span className="text-right">
              <span className="block font-mono text-base font-extrabold leading-tight text-slate-900">{readOnly ? (vendorOverview?.length ?? 0) : customers.length}</span>
              <span className="block text-[9px] font-bold uppercase tracking-wide text-slate-500">{t(readOnly ? 'vendors' : 'totalCustomers')}</span>
            </span>
          </div>
        </div>
        <div className="mt-4 flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t(readOnly ? 'searchVendorsLabel' : 'searchFarmers')}
            className="w-full"
          />
          </div>
          {!readOnly && (
            <button
              onClick={() => {
                setEditingCustomer(null);
                setFormData({ name: '', phone: '', address: '', username: '', password: '', default_rate: 30, gender: 'male', bank_name: '', account_number: '', ifsc_code: '', upi_id: '' });
                setIsModalOpen(true);
              }}
              className="flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-md shadow-emerald-900/10 transition-colors hover:bg-emerald-700 touch-btn sm:w-auto"
            >
              <Plus size={18} strokeWidth={2.5} />
              {t('addCustomer')}
            </button>
          )}
          {readOnly && (
            <span className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-slate-100 px-4 text-sm font-semibold text-slate-500">
              <span aria-hidden="true">👁️</span> View Only
            </span>
          )}
        </div>
      </section>

      {isLoading ? (
        readOnly ? <CardGridSkeleton count={3} /> : <TableSkeleton rows={6} cols={4} />
      ) : (
        <>
          {readOnly && (
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 sm:gap-4">
          {(filteredVendors.length === 0) ? (
            <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center col-span-full">
              <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-200 mx-auto mb-3">
                <User size={24} />
              </div>
              <p className="text-sm font-bold text-slate-400">No vendors found.</p>
            </div>
          ) : (
            filteredVendors.map((v: any) => (
              <div key={v.id} className="min-w-0 overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-soft transition-shadow hover:shadow-medium sm:p-5">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-sm font-extrabold leading-snug text-slate-900 sm:text-base">{v.name}</h3>
                  </div>
                  <div className="flex min-w-[4rem] shrink-0 flex-col items-center rounded-2xl border border-emerald-100 bg-emerald-50 px-3 py-2">
                    <p className="font-mono text-xl font-extrabold leading-tight text-emerald-800">{v.customer_count}</p>
                    <p className="text-[9px] font-bold uppercase tracking-wide text-emerald-700">{t('farmers')}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
          )}
          {(!readOnly || isAdmin) && (
        <>
          <div className="grid min-w-0 grid-cols-3 gap-2 sm:gap-3">
            {([
              { filter: 'all', label: 'allCustomers', count: customers.length, active: 'border-slate-300 bg-slate-50' },
              { filter: 'active', label: 'activeCustomers', count: activeCount, active: 'border-emerald-300 bg-emerald-50' },
              { filter: 'deactivated', label: 'deactivatedCustomers', count: deactivatedCount, active: 'border-rose-300 bg-rose-50' },
            ] as const).map(({ filter, label, count, active }) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                aria-pressed={statusFilter === filter}
                className={`flex min-w-0 items-center justify-between gap-1.5 rounded-2xl border p-3 text-left shadow-sm transition-colors sm:px-4 ${
                  statusFilter === filter
                    ? active
                    : 'border-slate-100 bg-white hover:bg-slate-50'
                }`}
              >
                <span className="min-w-0 text-[10px] font-bold leading-tight text-slate-600 sm:text-xs">{t(label)}</span>
                <span className={`shrink-0 font-mono text-base font-black sm:text-lg ${filter === 'deactivated' ? 'text-rose-600' : filter === 'active' ? 'text-emerald-600' : 'text-slate-800'}`}>{count}</span>
              </button>
            ))}
          </div>
          {/* Desktop/tablet table */}
          <div className="bg-white rounded-2xl shadow-soft border border-slate-100 overflow-hidden hidden sm:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse mobile-compact-table">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="p-3 md:p-4 font-semibold text-slate-600 text-[11px] md:text-sm uppercase tracking-wider">Name</th>
                    <th className="hidden md:table-cell p-3 md:p-4 font-semibold text-slate-600 text-[11px] md:text-sm uppercase tracking-wider">Phone</th>
                    <th className="hidden lg:table-cell p-3 md:p-4 font-semibold text-slate-600 text-[11px] md:text-sm uppercase tracking-wider">Rate</th>
                    <th className="p-3 md:p-4 font-semibold text-slate-600 text-[11px] md:text-sm uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="p-3 md:p-4 font-medium text-slate-900 text-sm leading-tight">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-words font-bold text-slate-900">{customer.name}</p>
                            <CustomerStatusBadge customer={customer} />
                          </div>
                          <p className="text-xs text-slate-400 md:hidden mt-0.5">{customer.phone}</p>
                        </div>
                      </td>
                      <td className="hidden md:table-cell p-3 md:p-4 text-slate-600 text-sm">{customer.phone}</td>
                      <td className="hidden lg:table-cell p-3 md:p-4 text-slate-600 text-sm">₹{customer.default_rate || 30}/L</td>
                      <td className="p-3 md:p-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setHistoryCustomerId(customer.id)}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors touch-btn"
                            title="View Milk History"
                          >
                            <Milk size={15} />
                          </button>
                          {!readOnly && (
                            <>
                              <button
                                onClick={() => {
                                  setEditingCustomer(customer);
                                  setFormData({ 
                                    name: customer.name, 
                                    phone: customer.phone, 
                                    address: customer.address,
                                    username: customer.username || '',
                                    password: customer.password || '',
                                    default_rate: customer.default_rate || 30,
                                    gender: customer.gender || 'male',
                                    bank_name: customer.bank_name || '',
                                    account_number: customer.account_number || '',
                                    ifsc_code: customer.ifsc_code || '',
                                    upi_id: customer.upi_id || '',
                                  });
                                  setIsModalOpen(true);
                                }}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors touch-btn"
                              >
                                <Edit2 size={15} />
                              </button>
                              <button
                                onClick={() => handleDelete(customer.id)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors touch-btn"
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                          {isVendor && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(customer)}
                                title={customer.status === 'deactivated' ? t('reactivateProfile') : t('deactivateProfile')}
                                aria-label={customer.status === 'deactivated' ? t('reactivateProfile') : t('deactivateProfile')}
                                className={`p-2 rounded-lg transition-colors touch-btn ${customer.status === 'deactivated' ? 'text-emerald-600 hover:bg-emerald-50' : 'text-rose-600 hover:bg-rose-50'}`}
                              >
                                {customer.status === 'deactivated' ? <CheckCircle2 size={15} /> : <ShieldAlert size={15} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => openStatusHistory(customer)}
                                title="Status History"
                                className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors touch-btn"
                              >
                                <History size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCustomers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-8 md:p-12 text-center text-slate-400 italic text-sm">
                        No customers found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile card list */}
          <div className="space-y-3 sm:hidden">
            {filteredCustomers.length === 0 && (
              <div className="rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-sm">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-300">
                  <User size={24} />
                </div>
                <p className="text-sm font-bold text-slate-500">No Customers</p>
                {!readOnly && <p className="mt-1 text-xs text-slate-400">Tap “Add Customer” to register a farmer.</p>}
              </div>
            )}
            {filteredCustomers.map((customer) => (
              <motion.div
                key={customer.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-soft transition-shadow hover:shadow-medium"
              >
                <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100 text-sm font-black text-emerald-700 ring-1 ring-emerald-100">
                      {String(customer.name || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <p className="min-w-0 break-words text-sm font-extrabold leading-tight text-slate-900">{customer.name}</p>
                        <CustomerStatusBadge customer={customer} />
                      </div>
                      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                        {customer.phone && (
                          <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-500">
                            <Phone size={13} className="shrink-0 text-slate-400" />
                            <span className="break-all">{customer.phone}</span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-extrabold text-emerald-700">
                          <Milk size={12} /> ₹{customer.default_rate || 30}/L
                        </span>
                      </div>
                    </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3">
                    <button
                      onClick={() => setHistoryCustomerId(customer.id)}
                      title="View Milk History"
                      aria-label={`View milk history for ${customer.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-emerald-700 transition-colors hover:bg-emerald-50"
                    >
                      <Milk size={17} />
                    </button>
                    {!readOnly && (
                      <>
                        <button
                          onClick={() => {
                            setEditingCustomer(customer);
                            setFormData({ 
                              name: customer.name, 
                              phone: customer.phone, 
                              address: customer.address,
                              username: customer.username || '',
                              password: customer.password || '',
                              default_rate: customer.default_rate || 30,
                              gender: customer.gender || 'male',
                              bank_name: customer.bank_name || '',
                              account_number: customer.account_number || '',
                              ifsc_code: customer.ifsc_code || '',
                              upi_id: customer.upi_id || '',
                            });
                            setIsModalOpen(true);
                          }}
                          title="Edit customer"
                          aria-label={`Edit ${customer.name}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-blue-600 transition-colors hover:bg-blue-50"
                        >
                          <Edit2 size={17} />
                        </button>
                        <button
                          onClick={() => handleDelete(customer.id)}
                          title="Delete customer"
                          aria-label={`Delete ${customer.name}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </>
                    )}
                    {isVendor && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(customer)}
                          title={customer.status === 'deactivated' ? t('reactivateProfile') : t('deactivateProfile')}
                          aria-label={customer.status === 'deactivated' ? t('reactivateProfile') : t('deactivateProfile')}
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${customer.status === 'deactivated' ? 'text-emerald-700 hover:bg-emerald-50' : 'text-rose-600 hover:bg-rose-50'}`}
                        >
                          {customer.status === 'deactivated' ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openStatusHistory(customer)}
                          title="Status History"
                          aria-label={`View status history for ${customer.name}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100"
                        >
                          <History size={17} />
                        </button>
                      </>
                    )}
                </div>
              </motion.div>
            ))}
          </div>
        </>
          )}
        </>
      )}

      {/* Add/Edit Modal */}
      <AnimatePresence>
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
              <div className="flex-shrink-0 p-5 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-lg font-bold text-slate-800">
                  {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all touch-btn">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                <div className="sheet-body">
                  <div className="p-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
                  <input
                    required
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="input-base"
                    placeholder="Enter full name"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number</label>
                  <input
                    required
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="input-base"
                    placeholder="Enter phone number"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Address</label>
                  <textarea
                    required
                    rows={2}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="input-base resize-none"
                    placeholder="Enter address"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username</label>
                    <input
                      required
                      type="text"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      className="input-base"
                      placeholder="Username"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                    <input
                      required
                      type="text"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="input-base"
                      placeholder="Password"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Gender</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as 'male' | 'female' })}
                    className="input-base"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default Milk Rate (₹/L)</label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    value={formData.default_rate}
                    onChange={(e) => setFormData({ ...formData, default_rate: parseFloat(e.target.value) })}
                    className="input-base"
                  />
                </div>

                {/* Optional Bank Account Details */}
                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 mb-2">
                    <CreditCard size={14} className="text-emerald-600" />
                    <span className="text-xs font-bold text-slate-700">Bank Account Details</span>
                    <span className="text-[10px] text-slate-400 font-normal">(Optional)</span>
                  </div>
                  <div className="space-y-3 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Bank Name</label>
                      <input
                        type="text"
                        value={formData.bank_name}
                        onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                        className="input-base text-xs bg-white"
                        placeholder="e.g. SBI, HDFC (Optional)"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Account Number</label>
                        <input
                          type="text"
                          value={formData.account_number}
                          onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                          className="input-base text-xs bg-white"
                          placeholder="Account No. (Optional)"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">IFSC Code</label>
                        <input
                          type="text"
                          value={formData.ifsc_code}
                          onChange={(e) => setFormData({ ...formData, ifsc_code: e.target.value })}
                          className="input-base text-xs uppercase bg-white"
                          placeholder="e.g. SBIN0001234 (Optional)"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">UPI ID</label>
                      <input
                        type="text"
                        value={formData.upi_id}
                        onChange={(e) => setFormData({ ...formData, upi_id: e.target.value })}
                        className="input-base text-xs bg-white"
                        placeholder="e.g. farmer@upi (Optional)"
                      />
                    </div>
                  </div>
                </div>
                  </div> {/* end padding div */}
                </div> {/* end sheet-body */}
                <div className="sheet-footer flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-500 py-3.5 rounded-xl font-bold transition-all text-sm touch-btn"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-[2] bg-emerald-600 text-white py-3.5 rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-md text-sm touch-btn"
                  >
                    {editingCustomer ? 'Update Customer' : 'Save Customer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {statusChangeCustomer && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="customer-status-confirm-title"
            aria-describedby="customer-status-confirm-message"
            aria-busy={isUpdatingStatus}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  statusChangeCustomer.status === 'deactivated'
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-rose-50 text-rose-600'
                }`}>
                  {statusChangeCustomer.status === 'deactivated' ? <CheckCircle2 size={21} /> : <ShieldAlert size={21} />}
                </div>
                <div>
                  <h3 id="customer-status-confirm-title" className="text-base font-bold text-slate-900">
                    {statusChangeCustomer.status === 'deactivated' ? t('reactivateProfile') : t('deactivateProfile')}?
                  </h3>
                  <p id="customer-status-confirm-message" className="mt-2 text-sm leading-6 text-slate-600">
                    {t(statusChangeCustomer.status === 'deactivated' ? 'confirmReactivateProfile' : 'confirmDeactivateProfile')
                      .replace('{name}', statusChangeCustomer.name)}
                  </p>
                </div>
              </div>
              {statusChangeError && (
                <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700">
                  {statusChangeError}
                </p>
              )}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={() => {
                  setStatusChangeCustomer(null);
                  setStatusChangeError(null);
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={() => void confirmStatusChange()}
                className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-colors disabled:cursor-wait disabled:opacity-60 ${
                  statusChangeCustomer.status === 'deactivated'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {isUpdatingStatus
                  ? 'Saving...'
                  : statusChangeCustomer.status === 'deactivated'
                    ? t('reactivateProfile')
                    : t('deactivateProfile')}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* History Modal */}
      {historyCustomerId && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col"
          >
            <div className="p-4 md:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="text-base md:text-xl font-bold text-slate-800">
                  {customers.find(c => c.id === historyCustomerId)?.name}
                </h3>
                <p className="text-xs text-slate-500">Milk supply history</p>
              </div>
              <button 
                onClick={() => setHistoryCustomerId(null)} 
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-full transition-all touch-btn"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-4 md:p-6 overflow-y-auto flex-1">
              <MilkEntries customerId={historyCustomerId} vendorId={vendorId} isAdmin={true} />
            </div>
            <div className="p-3 md:p-4 border-t border-slate-100 bg-slate-50 text-right">
              <button 
                onClick={() => setHistoryCustomerId(null)}
                className="px-5 py-2.5 bg-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-300 transition-all text-sm touch-btn"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
      {historyCustomer && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">{t('profileStatusHistory')}</h3>
                <p className="text-xs text-slate-500">{historyCustomer.name} · #{historyCustomer.id}</p>
              </div>
              <button type="button" onClick={() => setHistoryCustomer(null)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg" aria-label="Close status history">
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              {statusHistory.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-6">{t('noStatusChanges')}</p>
              ) : statusHistory.map((event) => (
                <div key={event.id} className="border-b border-slate-100 py-3 last:border-0">
                  <p className="text-sm font-bold text-slate-800">
                    {(event.previous_status === 'deactivated' ? t('deactivatedStatus') : t('activeStatus'))} → {(event.new_status === 'deactivated' ? t('deactivatedStatus') : t('activeStatus'))}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {new Date(event.changed_at).toLocaleString()} · by {event.changed_by}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {dialog}
    </div>
  );
}
