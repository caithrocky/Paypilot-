import React, { useEffect, useState } from 'react';
import { ArrowLeft, FileText, Loader2, Printer } from 'lucide-react';
import { formatMoney, STATUS_LABELS } from '../lib/currency';
import { getSharedInvoiceByToken } from '../lib/firestoreService';
import { SharedInvoice } from '../types';

interface PublicInvoiceViewProps {
  shareToken: string;
  onExit: () => void;
}

export const PublicInvoiceView: React.FC<PublicInvoiceViewProps> = ({ shareToken, onExit }) => {
  const [invoice, setInvoice] = useState<SharedInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getSharedInvoiceByToken(shareToken)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setNotFound(true);
        } else {
          setInvoice(res);
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          Loading invoice document...
        </div>
      </div>
    );
  }

  if (notFound || !invoice) {
    return (
      <div className="min-h-screen bg-[#0B162C] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 text-center shadow-xl">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Invoice link unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">
            This invoice link may have expired or been removed by the sender.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 min-h-[44px]"
          >
            Go to PAYPILOT
          </button>
        </div>
      </div>
    );
  }

  const statusColor =
    invoice.status === 'paid'
      ? 'text-emerald-700'
      : invoice.status === 'overdue'
      ? 'text-red-600'
      : invoice.status === 'partially_paid'
      ? 'text-orange-600'
      : 'text-slate-700';

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="no-print flex items-center justify-between gap-4 mb-5">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            PAYPILOT Home
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B162C] text-white text-sm font-semibold hover:bg-slate-800 min-h-[44px]"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
        </div>

        <div className="print-only-surface bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-slate-200 pb-6">
            <div>
              {invoice.logoUrl && (
                <img
                  src={invoice.logoUrl}
                  alt={invoice.businessName}
                  className="h-12 w-auto object-contain mb-3"
                />
              )}
              <h1 className="text-2xl font-bold text-slate-900">{invoice.businessName}</h1>
              <p className="mt-1 text-xs text-slate-500">
                Invoice {invoice.invoiceNumber} · <span className={`font-semibold ${statusColor}`}>{STATUS_LABELS[invoice.status]}</span>
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-slate-500">Balance due</p>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {formatMoney(invoice.balanceDue, invoice.currency)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Issued {invoice.issueDate} · Due {invoice.dueDate}
              </p>
            </div>
          </div>

          <div className="py-5 border-b border-slate-100">
            <p className="text-xs font-medium text-slate-500">Billed to</p>
            <p className="mt-1 text-base font-semibold text-slate-900">{invoice.customerLabel}</p>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit price</th>
                  <th className="py-2.5 pl-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {invoice.items.map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="py-3 pr-4 text-slate-800">{item.description}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">{item.quantity}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatMoney(item.unitPrice, invoice.currency)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatMoney(item.total, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end">
            <div className="w-full sm:w-72 space-y-2 text-sm border-t border-slate-200 pt-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.subtotal, invoice.currency)}</span>
              </div>
              {invoice.discountAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatMoney(invoice.discountAmount, invoice.currency)}</span>
                </div>
              )}
              {invoice.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.taxAmount, invoice.currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.total, invoice.currency)}</span>
              </div>
              {invoice.amountPaid > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Paid so far</span>
                  <span className="font-mono tabular-nums">-{formatMoney(invoice.amountPaid, invoice.currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-base">
                <span>Balance due</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.balanceDue, invoice.currency)}</span>
              </div>
            </div>
          </div>

          {(invoice.paymentInstructions || invoice.notes) && (
            <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              {invoice.paymentInstructions && (
                <div>
                  <h2 className="text-xs font-semibold text-slate-500 mb-1.5">Payment instructions</h2>
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                    {invoice.paymentInstructions}
                  </p>
                </div>
              )}
              {invoice.notes && (
                <div>
                  <h2 className="text-xs font-semibold text-slate-500 mb-1.5">Notes</h2>
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed">{invoice.notes}</p>
                </div>
              )}
            </div>
          )}

          <p className="mt-10 pt-4 border-t border-slate-100 text-xs text-slate-400 text-center">
            Document issued via PAYPILOT
          </p>
        </div>
      </div>
    </div>
  );
};
