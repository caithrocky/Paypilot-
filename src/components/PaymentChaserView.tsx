import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  MessageCircle,
} from 'lucide-react';
import {
  buildReminderMessage,
  buildWhatsAppUrl,
  computeEffectiveStatus,
  daysBetween,
  formatMoney,
  todayIso,
} from '../lib/currency';
import { logReminder, markReminderSent } from '../lib/firestoreService';
import { Business, Customer, Invoice, PaymentReminder } from '../types';

interface PaymentChaserViewProps {
  uid: string;
  business: Business;
  invoices: Invoice[];
  customers: Customer[];
  reminders: PaymentReminder[];
  isDemo: boolean;
  onOpenInvoice: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
  onOpenReminder: (invoice: Invoice) => void;
  onDemoReminderLogged?: (reminder: PaymentReminder) => void;
}

type ChaserTab = 'overdue' | 'due_today' | 'due_soon' | 'all_unpaid' | 'customers' | 'history';
type SortBy = 'days_overdue' | 'amount_owed' | 'due_date' | 'customer_name';

export const PaymentChaserView: React.FC<PaymentChaserViewProps> = ({
  uid,
  business,
  invoices,
  customers,
  reminders,
  isDemo,
  onOpenInvoice,
  onRecordPayment,
  onOpenReminder,
  onDemoReminderLogged,
}) => {
  const [tab, setTab] = useState<ChaserTab>('overdue');
  const [sortBy, setSortBy] = useState<SortBy>('days_overdue');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const today = todayIso();

  const unpaidItems = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== 'draft' && inv.status !== 'cancelled' && inv.balanceDue > 0)
      .map((inv) => {
        const effectiveStatus = computeEffectiveStatus(inv);
        const daysDelta = daysBetween(inv.dueDate, today); // positive = days overdue
        return { inv, effectiveStatus, daysOverdue: daysDelta };
      });
  }, [invoices, today]);

  const counts = useMemo(() => {
    let overdue = 0;
    let dueToday = 0;
    let dueSoon = 0;
    for (const item of unpaidItems) {
      if (item.effectiveStatus === 'overdue') overdue += 1;
      else if (item.inv.dueDate === today) dueToday += 1;
      else if (item.daysOverdue >= -7 && item.daysOverdue < 0) dueSoon += 1;
    }
    return {
      overdue,
      dueToday,
      dueSoon,
      allUnpaid: unpaidItems.length,
      customers: customers.filter((c) => c.outstandingBalance > 0 && !c.archived).length,
    };
  }, [unpaidItems, customers, today]);

  const filteredInvoices = useMemo(() => {
    const list = unpaidItems.filter((item) => {
      if (tab === 'overdue') return item.effectiveStatus === 'overdue';
      if (tab === 'due_today') return item.inv.dueDate === today;
      if (tab === 'due_soon') return item.daysOverdue >= -7 && item.daysOverdue < 0;
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'amount_owed') return b.inv.balanceDue - a.inv.balanceDue;
      if (sortBy === 'due_date') return a.inv.dueDate.localeCompare(b.inv.dueDate);
      if (sortBy === 'customer_name') return a.inv.customerName.localeCompare(b.inv.customerName);
      return b.daysOverdue - a.daysOverdue;
    });
  }, [unpaidItems, tab, sortBy, today]);

  const customersWithBalance = useMemo(() => {
    return customers
      .filter((c) => c.outstandingBalance > 0 && !c.archived)
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance);
  }, [customers]);

  const handleQuickCopy = async (inv: Invoice, isOverdue: boolean) => {
    const style = isOverdue ? 'overdue' : inv.dueDate === today ? 'due_today' : 'friendly';
    const shareUrl = `${window.location.origin}/?invoice=${encodeURIComponent(inv.shareToken)}`;
    const msg = buildReminderMessage({
      style,
      customerName: inv.customerName,
      invoiceNumber: inv.invoiceNumber,
      outstandingAmount: inv.balanceDue,
      currency: inv.currency,
      dueDate: inv.dueDate,
      businessName: business.businessName,
      paymentInstructions: inv.paymentInstructions || business.paymentInstructions,
      shareUrl,
    });
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(null), 1800);
      if (isDemo) {
        onDemoReminderLogged?.({
          id: `demo-rem-${Date.now()}`,
          ownerId: 'demo-user',
          businessId: business.id,
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customerId: inv.customerId,
          customerName: inv.customerName,
          style,
          channel: 'copy',
          message: msg,
          markedSent: false,
        });
      } else {
        await logReminder(uid, business.id, inv, {
          style,
          channel: 'copy',
          message: msg,
          markedSent: false,
        });
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Payment Chaser
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Prioritized list of unpaid bills ready for WhatsApp follow-up.
        </p>
      </div>

      {/* Segmented Navigation + Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 overflow-x-auto">
          {[
            { id: 'overdue' as const, label: `Overdue (${counts.overdue})` },
            { id: 'due_today' as const, label: `Due Today (${counts.dueToday})` },
            { id: 'due_soon' as const, label: `Due Soon (${counts.dueSoon})` },
            { id: 'all_unpaid' as const, label: `All Unpaid (${counts.allUnpaid})` },
            { id: 'customers' as const, label: `By Customer (${counts.customers})` },
            { id: 'history' as const, label: `History (${reminders.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'customers' && tab !== 'history' && (
          <div className="flex items-center gap-2 self-start lg:self-auto">
            <span className="text-xs font-medium text-slate-500">Sort by</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
            >
              <option value="days_overdue">Days overdue</option>
              <option value="amount_owed">Amount owed</option>
              <option value="due_date">Due date</option>
              <option value="customer_name">Customer name</option>
            </select>
          </div>
        )}
      </div>

      {/* Tab Content */}
      {tab === 'customers' ? (
        customersWithBalance.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No customers currently owe money.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {customersWithBalance.map((cust) => {
              const custUnpaid = unpaidItems.filter((u) => u.inv.customerId === cust.id);
              const firstInv = custUnpaid[0]?.inv;
              return (
                <div
                  key={cust.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{cust.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {custUnpaid.length} unpaid invoice{custUnpaid.length === 1 ? '' : 's'} ·{' '}
                      {cust.phone || cust.email || 'No contact info'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span className="font-mono tabular-nums text-base font-bold text-orange-600">
                      {formatMoney(cust.outstandingBalance, business.currency)}
                    </span>
                    {firstInv && (
                      <button
                        type="button"
                        onClick={() => onOpenReminder(firstInv)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Follow Up
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : tab === 'history' ? (
        reminders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No follow-up reminders generated yet.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {reminders.map((rem) => (
              <div key={rem.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    {rem.customerName} · <span className="font-mono">{rem.invoiceNumber}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 capitalize">
                    {rem.style.replace('_', ' ')} · via {rem.channel}
                  </p>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{rem.message}</p>
                </div>
                {!isDemo && (
                  <button
                    type="button"
                    onClick={() => markReminderSent(rem.id, !rem.markedSent)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-start sm:self-center ${
                      rem.markedSent
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {rem.markedSent ? 'Marked Sent' : 'Mark as Sent'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : filteredInvoices.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">Nothing in this queue</p>
          <p className="text-xs text-slate-500 mt-1">
            Switch tabs above to inspect other unpaid invoices or customer balances.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredInvoices.map(({ inv, effectiveStatus, daysOverdue }) => {
            const isOverdue = effectiveStatus === 'overdue';
            const shareUrl = `${window.location.origin}/?invoice=${encodeURIComponent(inv.shareToken)}`;
            const quickMsg = buildReminderMessage({
              style: isOverdue ? 'overdue' : inv.dueDate === today ? 'due_today' : 'friendly',
              customerName: inv.customerName,
              invoiceNumber: inv.invoiceNumber,
              outstandingAmount: inv.balanceDue,
              currency: inv.currency,
              dueDate: inv.dueDate,
              businessName: business.businessName,
              paymentInstructions: inv.paymentInstructions || business.paymentInstructions,
              shareUrl,
            });
            const waUrl = buildWhatsAppUrl(inv.customerPhone, quickMsg);

            return (
              <div
                key={inv.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                  isOverdue
                    ? 'bg-red-50/70 border-red-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 font-bold text-red-700">
                          <AlertCircle className="w-3.5 h-3.5" />
                          {daysOverdue} day{daysOverdue === 1 ? '' : 's'} overdue
                        </span>
                      )}
                      {!isOverdue && inv.dueDate === today && (
                        <span className="font-bold text-orange-600">Due today</span>
                      )}
                      {!isOverdue && inv.dueDate > today && (
                        <span className="font-medium text-slate-600">
                          Due in {Math.abs(daysOverdue)} days
                        </span>
                      )}
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-slate-700">
                        {inv.invoiceNumber}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-500 tabular-nums">Due {inv.dueDate}</span>
                    </div>

                    <h3 className="mt-1 text-base font-bold text-slate-900">{inv.customerName}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {inv.customerPhone || inv.customerEmail || 'No contact phone saved'}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="sm:text-right mr-2">
                      <p className="text-[11px] text-slate-500">Amount owed</p>
                      <p
                        className={`text-xl font-bold font-mono tabular-nums ${
                          isOverdue ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {formatMoney(inv.balanceDue, inv.currency)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenReminder(inv)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B162C] text-white text-xs font-semibold hover:bg-slate-800 min-h-[40px]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Customize Reminder
                      </button>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 min-h-[40px]"
                      >
                        WhatsApp
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleQuickCopy(inv, isOverdue)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 min-h-[40px]"
                      >
                        {copiedId === inv.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === inv.id ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRecordPayment(inv)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 min-h-[40px]"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        Paid
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(inv)}
                        aria-label={`View ${inv.invoiceNumber}`}
                        className="w-10 h-10 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-center"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
