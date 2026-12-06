import React, { useMemo } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FilePlus2,
  MessageCircle,
  Plus,
  Users,
} from 'lucide-react';
import {
  computeEffectiveStatus,
  daysBetween,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
  todayIso,
} from '../lib/currency';
import { AppView, Business, Customer, Invoice, Payment } from '../types';

interface DashboardViewProps {
  business: Business;
  invoices: Invoice[];
  customers: Customer[];
  payments: Payment[];
  onCreateInvoice: () => void;
  onAddCustomer: () => void;
  onOpenInvoice: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
  onOpenReminder: (invoice: Invoice) => void;
  onNavigate: (view: AppView) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  business,
  invoices,
  customers,
  payments,
  onCreateInvoice,
  onAddCustomer,
  onOpenInvoice,
  onRecordPayment,
  onOpenReminder,
  onNavigate,
}) => {
  const today = todayIso();

  const metrics = useMemo(() => {
    let totalInvoiced = 0;
    let totalReceived = 0;
    let outstandingBalance = 0;
    let overdueBalance = 0;
    let unpaidCount = 0;
    let overdueCount = 0;

    const upcoming: Array<{ invoice: Invoice; effectiveStatus: ReturnType<typeof computeEffectiveStatus>; daysUntil: number }> = [];

    for (const inv of invoices) {
      if (inv.status === 'draft' || inv.status === 'cancelled') continue;
      const effectiveStatus = computeEffectiveStatus(inv);
      totalInvoiced += Number(inv.total) || 0;
      totalReceived += Number(inv.amountPaid) || 0;
      const bal = Math.max(0, Number(inv.balanceDue) || 0);
      if (bal > 0) {
        outstandingBalance += bal;
        unpaidCount += 1;
        if (effectiveStatus === 'overdue') {
          overdueBalance += bal;
          overdueCount += 1;
        }
        upcoming.push({
          invoice: inv,
          effectiveStatus,
          daysUntil: daysBetween(today, inv.dueDate),
        });
      }
    }

    upcoming.sort((a, b) => a.invoice.dueDate.localeCompare(b.invoice.dueDate));

    const currentBalance = Math.max(0, outstandingBalance - overdueBalance);
    const totalPool = Math.max(1, totalReceived + currentBalance + overdueBalance);

    return {
      totalInvoiced,
      totalReceived,
      outstandingBalance,
      overdueBalance,
      currentBalance,
      unpaidCount,
      overdueCount,
      upcoming: upcoming.slice(0, 6),
      receivedPct: Math.round((totalReceived / totalPool) * 100),
      pendingPct: Math.round((currentBalance / totalPool) * 100),
      overduePct: Math.round((overdueBalance / totalPool) * 100),
    };
  }, [invoices, today]);

  const recentPayments = useMemo(() => {
    return [...payments]
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
      .slice(0, 5);
  }, [payments]);

  const recentCustomers = useMemo(() => {
    return customers.filter((c) => !c.archived).slice(0, 5);
  }, [customers]);

  const isEmptyAccount = invoices.length === 0 && customers.length === 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {business.businessName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Know exactly who owes you money, how much they owe, and when to follow up.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateInvoice}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm min-h-[46px] whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          Create Invoice
        </button>
      </div>

      {/* Empty State Onboarding Card */}
      {isEmptyAccount && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Welcome to your workspace
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Get your first invoice out in under two minutes. Add a customer or jump straight into creating an invoice—we will keep track of every payment and reminder automatically.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onCreateInvoice}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B162C] text-white text-sm font-semibold hover:bg-slate-800 min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Create First Invoice
            </button>
            <button
              type="button"
              onClick={onAddCustomer}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 min-h-[44px]"
            >
              <Users className="w-4 h-4" />
              Add Customer
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total invoiced</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 truncate">
            {formatMoney(metrics.totalInvoiced, business.currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {invoices.filter((i) => i.status !== 'draft' && i.status !== 'cancelled').length} active bills
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-emerald-700">Payments received</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 truncate">
            {formatMoney(metrics.totalReceived, business.currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {payments.length} recorded payments
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-orange-600">Outstanding balance</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-orange-600 truncate">
            {formatMoney(metrics.outstandingBalance, business.currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.unpaidCount} unpaid invoices
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-red-600">Overdue balance</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-red-600 truncate">
            {formatMoney(metrics.overdueBalance, business.currency)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('chaser')}
            className="mt-1.5 text-xs font-semibold text-red-600 hover:underline tabular-nums inline-flex items-center gap-1"
          >
            {metrics.overdueCount} overdue · Chase now
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Outstanding Payment Overview Chart + Upcoming Due Dates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">Outstanding payment overview</h2>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Full report
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Breakdown of collected cash vs. pending and overdue receivables.
            </p>

            {/* Clean Segmented Bar Chart */}
            <div className="mt-6">
              <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex">
                {metrics.receivedPct > 0 && (
                  <div
                    style={{ width: `${metrics.receivedPct}%` }}
                    className="bg-emerald-600 h-full transition-all"
                    title={`Received: ${metrics.receivedPct}%`}
                  />
                )}
                {metrics.pendingPct > 0 && (
                  <div
                    style={{ width: `${metrics.pendingPct}%` }}
                    className="bg-orange-500 h-full transition-all"
                    title={`Pending: ${metrics.pendingPct}%`}
                  />
                )}
                {metrics.overduePct > 0 && (
                  <div
                    style={{ width: `${metrics.overduePct}%` }}
                    className="bg-red-600 h-full transition-all"
                    title={`Overdue: ${metrics.overduePct}%`}
                  />
                )}
              </div>

              <div className="mt-6 space-y-3.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 font-medium">Collected</span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700">
                    {formatMoney(metrics.totalReceived, business.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 font-medium">Pending (not yet due)</span>
                  <span className="font-mono tabular-nums font-semibold text-orange-600">
                    {formatMoney(metrics.currentBalance, business.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 font-medium">Overdue (needs follow-up)</span>
                  <span className="font-mono tabular-nums font-semibold text-red-600">
                    {formatMoney(metrics.overdueBalance, business.currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('chaser')}
            className="mt-6 w-full py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 min-h-[42px]"
          >
            <MessageCircle className="w-4 h-4" />
            Open Payment Chaser ({metrics.unpaidCount})
          </button>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-slate-900">Upcoming &amp; overdue due dates</h2>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              View all invoices
            </button>
          </div>

          {metrics.upcoming.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">No unpaid bills right now</p>
              <p className="text-xs text-slate-500 mt-1">
                Create an invoice when you complete your next job.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.upcoming.map(({ invoice, effectiveStatus, daysUntil }) => {
                const isOver = effectiveStatus === 'overdue';
                const dueLabel =
                  daysUntil < 0
                    ? `${Math.abs(daysUntil)}d overdue`
                    : daysUntil === 0
                    ? 'Due today'
                    : `Due in ${daysUntil}d`;

                return (
                  <div
                    key={invoice.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenInvoice(invoice)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {invoice.customerName}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {invoice.invoiceNumber} · {STATUS_LABELS[effectiveStatus]} ·{' '}
                        <span className={isOver ? 'text-red-600 font-semibold' : 'text-orange-600 font-medium'}>
                          {dueLabel}
                        </span>
                      </p>
                    </button>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                        {formatMoney(invoice.balanceDue, invoice.currency)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenReminder(invoice)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[36px]"
                        >
                          Remind
                        </button>
                        <button
                          type="button"
                          onClick={() => onRecordPayment(invoice)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 min-h-[36px]"
                        >
                          Paid
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Payments & Recent Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Recent payments</h2>
            <CalendarClock className="w-4 h-4 text-slate-400" />
          </div>
          {recentPayments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Payments you record will appear here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentPayments.map((pay) => (
                <div key={pay.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{pay.customerName}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {pay.invoiceNumber} · {PAYMENT_METHOD_LABELS[pay.method]} · {pay.paymentDate}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 shrink-0">
                    +{formatMoney(pay.amount, pay.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Recent customers</h2>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Manage all
            </button>
          </div>
          {recentCustomers.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Add your first customer to start tracking balances.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentCustomers.map((cust) => (
                <div key={cust.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{cust.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {cust.phone || cust.email || 'No contact details'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono tabular-nums text-sm font-bold ${
                        cust.outstandingBalance > 0 ? 'text-orange-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatMoney(cust.outstandingBalance, business.currency)}
                    </p>
                    <p className="text-[11px] text-slate-400">Owed</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
