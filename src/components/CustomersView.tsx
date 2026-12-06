import React, { useMemo, useState } from 'react';
import {
  Archive,
  Edit3,
  FilePlus2,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { formatMoney, PAYMENT_METHOD_LABELS, STATUS_LABELS } from '../lib/currency';
import { createCustomer, updateCustomer } from '../lib/firestoreService';
import { Business, Customer, Invoice, Payment } from '../types';

interface CustomersViewProps {
  uid: string;
  business: Business;
  customers: Customer[];
  invoices: Invoice[];
  payments: Payment[];
  isDemo: boolean;
  customerLimit: number;
  onDemoMutation: (customer: Customer, isNew: boolean) => void;
  onCreateInvoiceForCustomer: (customer: Customer) => void;
  onOpenInvoice: (invoice: Invoice) => void;
  onUpgradeClick: () => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  uid,
  business,
  customers,
  invoices,
  payments,
  isDemo,
  customerLimit,
  onDemoMutation,
  onCreateInvoiceForCustomer,
  onOpenInvoice,
  onUpgradeClick,
}) => {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [editing, setEditing] = useState<Customer | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const activeCount = customers.filter((c) => !c.archived).length;
  const reachedLimit = customerLimit > 0 && activeCount >= customerLimit;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => (tab === 'archived' ? c.archived : !c.archived))
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance || a.name.localeCompare(b.name));
  }, [customers, search, tab]);

  const openNewForm = () => {
    if (reachedLimit) {
      onUpgradeClick();
      return;
    }
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setNotes('');
    setError('');
    setShowForm(true);
  };

  const openEditForm = (cust: Customer) => {
    setEditing(cust);
    setName(cust.name);
    setEmail(cust.email || '');
    setPhone(cust.phone || '');
    setAddress(cust.address || '');
    setNotes(cust.notes || '');
    setError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Customer name is required.');
      return;
    }

    // Duplicate prevention
    const duplicate = customers.find(
      (c) =>
        c.id !== editing?.id &&
        (c.name.toLowerCase() === trimmedName.toLowerCase() ||
          (phone.trim() && c.phone?.replace(/\s+/g, '') === phone.trim().replace(/\s+/g, '')) ||
          (email.trim() && c.email?.toLowerCase() === email.trim().toLowerCase()))
    );
    if (duplicate) {
      setError(
        `A customer matching "${duplicate.name}" already exists. Edit that record instead of creating a duplicate.`
      );
      return;
    }

    setSaving(true);
    try {
      if (isDemo) {
        const updated: Customer = editing
          ? { ...editing, name: trimmedName, email, phone, address, notes }
          : {
              id: `demo-c-${Date.now()}`,
              ownerId: 'demo-user',
              businessId: business.id,
              name: trimmedName,
              email,
              phone,
              address,
              notes,
              archived: false,
              totalInvoiced: 0,
              totalPaid: 0,
              outstandingBalance: 0,
            };
        onDemoMutation(updated, !editing);
        setShowForm(false);
        return;
      }

      if (editing) {
        await updateCustomer(uid, editing.id, {
          name: trimmedName,
          email,
          phone,
          address,
          notes,
          archived: editing.archived,
        });
      } else {
        await createCustomer(uid, business.id, {
          name: trimmedName,
          email,
          phone,
          address,
          notes,
        });
      }
      setShowForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (cust: Customer) => {
    if (isDemo) {
      onDemoMutation({ ...cust, archived: !cust.archived }, false);
      if (selectedCustomer?.id === cust.id) {
        setSelectedCustomer({ ...cust, archived: !cust.archived });
      }
      return;
    }
    await updateCustomer(uid, cust.id, {
      name: cust.name,
      email: cust.email,
      phone: cust.phone,
      address: cust.address,
      notes: cust.notes,
      archived: !cust.archived,
    });
    if (selectedCustomer?.id === cust.id) {
      setSelectedCustomer({ ...cust, archived: !cust.archived });
    }
  };

  const selectedInvoices = useMemo(
    () => (selectedCustomer ? invoices.filter((i) => i.customerId === selectedCustomer.id) : []),
    [invoices, selectedCustomer]
  );

  const selectedPayments = useMemo(
    () => (selectedCustomer ? payments.filter((p) => p.customerId === selectedCustomer.id) : []),
    [payments, selectedCustomer]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">Customers</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track total billed, payments received, and outstanding balances per customer.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 min-h-[44px] whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          {reachedLimit ? 'Upgrade to Add More' : 'Add Customer'}
        </button>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 self-start">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'active' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Active ({customers.filter((c) => !c.archived).length})
          </button>
          <button
            type="button"
            onClick={() => setTab('archived')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'archived' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Archived ({customers.filter((c) => c.archived).length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Customer List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">No customers found</p>
          <p className="text-xs text-slate-500 mt-1">
            Add a customer to start issuing invoices and tracking payments.
          </p>
          {tab === 'active' && (
            <button
              type="button"
              onClick={openNewForm}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add Customer
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filtered.map((cust) => (
              <div
                key={cust.id}
                className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(cust)}
                  className="text-left flex-1 min-w-0"
                >
                  <p className="text-sm font-bold text-slate-900 truncate">{cust.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {[cust.phone, cust.email].filter(Boolean).join(' · ') || 'No phone or email'}
                    {cust.lastPaymentDate ? ` · Last paid ${cust.lastPaymentDate}` : ''}
                  </p>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="text-left sm:text-right">
                    <p
                      className={`font-mono tabular-nums text-sm font-bold ${
                        cust.outstandingBalance > 0 ? 'text-orange-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatMoney(cust.outstandingBalance, business.currency)}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      Billed {formatMoney(cust.totalInvoiced, business.currency)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCreateInvoiceForCustomer(cust)}
                      title="Create invoice for customer"
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 min-h-[36px]"
                    >
                      Bill
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(cust)}
                      aria-label={`Edit ${cust.name}`}
                      className="w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{selectedCustomer.name}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {[selectedCustomer.phone, selectedCustomer.email, selectedCustomer.address]
                    .filter(Boolean)
                    .join(' · ') || 'No contact info saved'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                <p className="text-[11px] font-medium text-slate-500">Total invoiced</p>
                <p className="mt-1 font-mono tabular-nums text-sm font-bold text-slate-900">
                  {formatMoney(selectedCustomer.totalInvoiced, business.currency)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-100">
                <p className="text-[11px] font-medium text-emerald-700">Total paid</p>
                <p className="mt-1 font-mono tabular-nums text-sm font-bold text-emerald-700">
                  {formatMoney(selectedCustomer.totalPaid, business.currency)}
                </p>
              </div>
              <div className="rounded-xl bg-orange-50 p-3.5 border border-orange-100">
                <p className="text-[11px] font-medium text-orange-700">Outstanding</p>
                <p className="mt-1 font-mono tabular-nums text-sm font-bold text-orange-700">
                  {formatMoney(selectedCustomer.outstandingBalance, business.currency)}
                </p>
              </div>
            </div>

            {selectedCustomer.notes && (
              <p className="mt-4 text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100">
                <strong>Notes:</strong> {selectedCustomer.notes}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const c = selectedCustomer;
                  setSelectedCustomer(null);
                  onCreateInvoiceForCustomer(c);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 min-h-[38px]"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                New Invoice
              </button>
              <button
                type="button"
                onClick={() => {
                  const c = selectedCustomer;
                  setSelectedCustomer(null);
                  openEditForm(c);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 min-h-[38px]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Details
              </button>
              <button
                type="button"
                onClick={() => handleToggleArchive(selectedCustomer)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 min-h-[38px]"
              >
                {selectedCustomer.archived ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5" />
                    Archive
                  </>
                )}
              </button>
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Invoice History ({selectedInvoices.length})
              </h3>
              {selectedInvoices.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No invoices yet for this customer.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {selectedInvoices.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(null);
                        onOpenInvoice(inv);
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">{inv.invoiceNumber}</p>
                        <p className="text-[11px] text-slate-500">
                          Due {inv.dueDate} · {STATUS_LABELS[inv.status]}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums text-xs">
                        <p className="font-bold text-slate-900">{formatMoney(inv.total, inv.currency)}</p>
                        <p className="text-slate-500">Bal {formatMoney(inv.balanceDue, inv.currency)}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Payment History ({selectedPayments.length})
              </h3>
              {selectedPayments.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No payments recorded for this customer yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {selectedPayments.map((pay) => (
                    <div key={pay.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">
                          {pay.invoiceNumber} · {PAYMENT_METHOD_LABELS[pay.method]}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {pay.paymentDate} {pay.reference ? `· Ref: ${pay.reference}` : ''}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        +{formatMoney(pay.amount, pay.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Customer Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit customer' : 'Add customer'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Customer or business name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Savanna Roast Coffee"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp / Phone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+254712345678"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="accounts@client.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, city"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Payment terms or contact preferences"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-blue-600 text-white py-3 text-sm font-semibold hover:bg-blue-700 flex items-center justify-center gap-2 min-h-[46px] disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editing ? 'Save Changes' : 'Save Customer'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
