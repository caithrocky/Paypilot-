import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  addDaysIso,
  computeEffectiveStatus,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  todayIso,
} from '../lib/currency';
import { Business, Customer, Invoice, Payment } from '../types';

interface ReportsViewProps {
  business: Business;
  invoices: Invoice[];
  customers: Customer[];
  payments: Payment[];
  canExport: boolean;
  onUpgradeClick: () => void;
}

type DatePreset = 'this_month' | 'last_30' | 'last_90' | 'all';

export const ReportsView: React.FC<ReportsViewProps> = ({
  business,
  invoices,
  customers,
  payments,
  canExport,
  onUpgradeClick,
}) => {
  const today = todayIso();
  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const dateBounds = useMemo(() => {
    if (customStart && customEnd) return { start: customStart, end: customEnd };
    if (preset === 'this_month') return { start: `${today.slice(0, 7)}-01`, end: today };
    if (preset === 'last_30') return { start: addDaysIso(today, -30), end: today };
    if (preset === 'last_90') return { start: addDaysIso(today, -90), end: today };
    return { start: '1970-01-01', end: '2999-12-31' };
  }, [preset, customStart, customEnd, today]);

  const report = useMemo(() => {
    const rangedInvoices = invoices.filter(
      (i) =>
        i.status !== 'draft' &&
        i.status !== 'cancelled' &&
        i.issueDate >= dateBounds.start &&
        i.issueDate <= dateBounds.end
    );
    const rangedPayments = payments.filter(
      (p) => p.paymentDate >= dateBounds.start && p.paymentDate <= dateBounds.end
    );

    const invoicedAmount = rangedInvoices.reduce((s, i) => s + (Number(i.total) || 0), 0);
    const collectedAmount = rangedPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);

    let totalOutstanding = 0;
    let totalOverdue = 0;
    for (const inv of invoices) {
      if (inv.status === 'draft' || inv.status === 'cancelled') continue;
      const eff = computeEffectiveStatus(inv);
      const bal = Math.max(0, Number(inv.balanceDue) || 0);
      totalOutstanding += bal;
      if (eff === 'overdue') totalOverdue += bal;
    }

    const collectionRate =
      invoicedAmount > 0 ? Math.min(100, Math.round((collectedAmount / invoicedAmount) * 100)) : 0;

    // Monthly series (last 6 months)
    const monthsMap = new Map<string, { label: string; invoiced: number; collected: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      const label = d.toLocaleString('en-US', { month: 'short' });
      monthsMap.set(key, { label, invoiced: 0, collected: 0 });
    }
    for (const inv of invoices) {
      if (inv.status === 'draft' || inv.status === 'cancelled') continue;
      const k = inv.issueDate.slice(0, 7);
      const entry = monthsMap.get(k);
      if (entry) entry.invoiced += Number(inv.total) || 0;
    }
    for (const pay of payments) {
      const k = pay.paymentDate.slice(0, 7);
      const entry = monthsMap.get(k);
      if (entry) entry.collected += Number(pay.amount) || 0;
    }
    const monthlySeries = Array.from(monthsMap.values());
    const maxMonthly = Math.max(
      1,
      ...monthlySeries.map((m) => Math.max(m.invoiced, m.collected))
    );

    const topCustomers = [...customers]
      .filter((c) => c.totalInvoiced > 0)
      .sort((a, b) => b.totalInvoiced - a.totalInvoiced)
      .slice(0, 5);

    return {
      invoicedAmount,
      collectedAmount,
      totalOutstanding,
      totalOverdue,
      collectionRate,
      monthlySeries,
      maxMonthly,
      topCustomers,
      recentPayments: [...rangedPayments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)).slice(0, 8),
    };
  }, [invoices, payments, customers, dateBounds]);

  const handleExportCsv = () => {
    if (!canExport) {
      onUpgradeClick();
      return;
    }
    const rows = [
      ['Invoice Number', 'Customer', 'Issue Date', 'Due Date', 'Status', 'Total', 'Paid', 'Balance Due'],
      ...invoices.map((i) => [
        i.invoiceNumber,
        `"${i.customerName.replace(/"/g, '""')}"`,
        i.issueDate,
        i.dueDate,
        computeEffectiveStatus(i),
        String(i.total),
        String(i.amountPaid),
        String(i.balanceDue),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `paypilot-report-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Business Reports
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Plain-language view of what you billed, what came in, and what is still owed.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 min-h-[42px] self-start"
        >
          <Download className="w-4 h-4" />
          {canExport ? 'Export CSV Report' : 'Export CSV (Business Plan)'}
        </button>
      </div>

      {/* Date Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70">
          {[
            { id: 'this_month' as const, label: 'This Month' },
            { id: 'last_30' as const, label: '30 Days' },
            { id: 'last_90' as const, label: '90 Days' },
            { id: 'all' as const, label: 'All Time' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPreset(p.id);
                setCustomStart('');
                setCustomEnd('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                preset === p.id && !customStart ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            aria-label="Start date"
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            aria-label="End date"
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
          />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs text-slate-500">Billed in period</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 truncate">
            {formatMoney(report.invoicedAmount, business.currency)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs text-emerald-700">Collected in period</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 truncate">
            {formatMoney(report.collectedAmount, business.currency)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs text-orange-600">Current outstanding</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-orange-600 truncate">
            {formatMoney(report.totalOutstanding, business.currency)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs text-red-600">Overdue right now</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-red-600 truncate">
            {formatMoney(report.totalOverdue, business.currency)}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs text-slate-500">Collection rate</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-blue-600">
            {report.collectionRate}%
          </p>
        </div>
      </div>

      {/* 6-Month Bar Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Billed vs. collected (6 months)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare how much you invoiced each month against cash received.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0B162C]" /> Billed
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" /> Collected
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-3 sm:gap-6 items-end h-44 pt-4 border-b border-slate-200 pb-2">
          {report.monthlySeries.map((m) => {
            const invH = Math.max(4, Math.round((m.invoiced / report.maxMonthly) * 100));
            const colH = Math.max(4, Math.round((m.collected / report.maxMonthly) * 100));
            return (
              <div key={m.label} className="flex flex-col items-center h-full justify-end">
                <div className="w-full flex items-end justify-center gap-1.5 h-32">
                  <div
                    style={{ height: `${invH}%` }}
                    title={`Billed: ${formatMoney(m.invoiced, business.currency)}`}
                    className="w-4 sm:w-6 rounded-t bg-[#0B162C] transition-all"
                  />
                  <div
                    style={{ height: `${colH}%` }}
                    title={`Collected: ${formatMoney(m.collected, business.currency)}`}
                    className="w-4 sm:w-6 rounded-t bg-emerald-600 transition-all"
                  />
                </div>
                <span className="mt-2 text-xs font-medium text-slate-600">{m.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Customers + Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Top customers by invoiced amount</h2>
          {report.topCustomers.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No billed customers yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {report.topCustomers.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Paid {formatMoney(c.totalPaid, business.currency)}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                    {formatMoney(c.totalInvoiced, business.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Recent payment activity</h2>
          {report.recentPayments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No payments recorded in this date range.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {report.recentPayments.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{p.customerName}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {p.invoiceNumber} · {PAYMENT_METHOD_LABELS[p.method]} · {p.paymentDate}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 shrink-0">
                    +{formatMoney(p.amount, p.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
