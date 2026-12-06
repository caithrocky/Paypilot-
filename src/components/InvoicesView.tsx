import React, { useMemo, useState } from 'react';
import {
  CopyPlus,
  CreditCard,
  FilePlus2,
  MessageCircle,
  Search,
  Trash2,
} from 'lucide-react';
import { computeEffectiveStatus, formatMoney, STATUS_LABELS } from '../lib/currency';
import { deleteInvoiceRecord } from '../lib/firestoreService';
import { Business, Invoice, InvoiceStatus } from '../types';

interface InvoicesViewProps {
  uid: string;
  business: Business;
  invoices: Invoice[];
  isDemo: boolean;
  monthlyInvoiceCount: number;
  monthlyLimit: number;
  onCreateInvoice: () => void;
  onOpenInvoice: (invoice: Invoice) => void;
  onDuplicateInvoice: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
  onOpenReminder: (invoice: Invoice) => void;
  onDemoDelete?: (invoiceId: string) => void;
  onUpgradeClick: () => void;
}

const FILTER_TABS: Array<{ id: 'all' | InvoiceStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'partially_paid', label: 'Partial' },
  { id: 'paid', label: 'Paid' },
  { id: 'draft', label: 'Drafts' },
];

export const InvoicesView: React.FC<InvoicesViewProps> = ({
  uid,
  business,
  invoices,
  isDemo,
  monthlyInvoiceCount,
  monthlyLimit,
  onCreateInvoice,
  onOpenInvoice,
  onDuplicateInvoice,
  onRecordPayment,
  onOpenReminder,
  onDemoDelete,
  onUpgradeClick,
}) => {
  const [filter, setFilter] = useState<'all' | InvoiceStatus>('all');
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const reachedMonthlyLimit = monthlyLimit > 0 && monthlyInvoiceCount >= monthlyLimit;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .map((inv) => ({ inv, effectiveStatus: computeEffectiveStatus(inv) }))
      .filter(({ effectiveStatus }) => {
        if (filter === 'all') return true;
        if (filter === 'unpaid') {
          return (
            effectiveStatus === 'unpaid' ||
            effectiveStatus === 'sent' ||
            effectiveStatus === 'partially_paid' ||
            effectiveStatus === 'overdue'
          );
        }
        return effectiveStatus === filter;
      })
      .filter(({ inv }) => {
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.inv.issueDate.localeCompare(a.inv.issueDate));
  }, [invoices, filter, search]);

  const handleDelete = async (inv: Invoice) => {
    setDeletingId(inv.id);
    try {
      if (isDemo) {
        onDemoDelete?.(inv.id);
      } else {
        await deleteInvoiceRecord(uid, inv);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">Invoices</h1>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            {business.businessName} ·{' '}
            {monthlyLimit > 0
              ? `${monthlyInvoiceCount}/${monthlyLimit} monthly invoices used`
              : `${invoices.length} total invoices`}
          </p>
        </div>

        <button
          type="button"
          onClick={reachedMonthlyLimit ? onUpgradeClick : onCreateInvoice}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 min-h-[44px] whitespace-nowrap"
        >
          <FilePlus2 className="w-4 h-4" />
          {reachedMonthlyLimit ? 'Upgrade to Create More' : 'Create Invoice'}
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 overflow-x-auto">
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice # or customer..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">No matching invoices</p>
          <p className="text-xs text-slate-500 mt-1">
            Create your first invoice to start tracking payments and sending reminders.
          </p>
          <button
            type="button"
            onClick={onCreateInvoice}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
          >
            Create Invoice
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filtered.map(({ inv, effectiveStatus }) => {
              const statusClass =
                effectiveStatus === 'paid'
                  ? 'text-emerald-700'
                  : effectiveStatus === 'overdue'
                  ? 'text-red-600'
                  : effectiveStatus === 'partially_paid' || effectiveStatus === 'unpaid'
                  ? 'text-orange-600'
                  : 'text-slate-500';

              return (
                <div
                  key={inv.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(inv)}
                    className="text-left flex-1 min-w-0"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {inv.invoiceNumber}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className={`text-xs font-semibold ${statusClass}`}>
                        {STATUS_LABELS[effectiveStatus]}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                      {inv.customerName}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      Issued {inv.issueDate} · Due {inv.dueDate}
                    </p>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="font-mono tabular-nums text-sm font-bold text-slate-900">
                        {formatMoney(inv.total, inv.currency)}
                      </p>
                      <p className="font-mono tabular-nums text-xs text-slate-500">
                        Bal {formatMoney(inv.balanceDue, inv.currency)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {inv.balanceDue > 0 && effectiveStatus !== 'cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onRecordPayment(inv)}
                            title="Record payment"
                            className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenReminder(inv)}
                            title="WhatsApp reminder"
                            className="p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onDuplicateInvoice(inv)}
                        title="Duplicate invoice"
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                      >
                        <CopyPlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === inv.id}
                        onClick={() => handleDelete(inv)}
                        title="Delete invoice"
                        className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
