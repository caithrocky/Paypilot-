import React, { useState } from 'react';
import {
  Check,
  Copy,
  CopyPlus,
  CreditCard,
  Edit3,
  MessageCircle,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import {
  computeEffectiveStatus,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
} from '../lib/currency';
import { updateInvoiceStatus } from '../lib/firestoreService';
import { Business, Invoice, Payment } from '../types';

interface InvoiceDetailModalProps {
  uid: string;
  business: Business;
  invoice: Invoice;
  payments: Payment[];
  isDemo: boolean;
  onClose: () => void;
  onEdit: (invoice: Invoice) => void;
  onDuplicate: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
  onOpenReminder: (invoice: Invoice) => void;
  onDemoStatusChange?: (invoiceId: string, status: Invoice['status']) => void;
}

export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({
  uid,
  business,
  invoice,
  payments,
  isDemo,
  onClose,
  onEdit,
  onDuplicate,
  onRecordPayment,
  onOpenReminder,
  onDemoStatusChange,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const effectiveStatus = computeEffectiveStatus(invoice);
  const invoicePayments = payments.filter((p) => p.invoiceId === invoice.id);

  const shareUrl = `${window.location.origin}/?invoice=${encodeURIComponent(invoice.shareToken)}`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber} from ${business.businessName}`,
          text: `Invoice ${invoice.invoiceNumber} — Balance due: ${formatMoney(
            invoice.balanceDue,
            invoice.currency
          )}`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    await handleCopyShareLink();
  };

  const handleMarkSent = async () => {
    if (isDemo) {
      onDemoStatusChange?.(invoice.id, 'sent');
      return;
    }
    await updateInvoiceStatus(uid, business, invoice, 'sent');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-3xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[94vh] flex flex-col">
        {/* Action Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 bg-slate-50 rounded-t-3xl sm:rounded-t-2xl shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {invoice.balanceDue > 0 && effectiveStatus !== 'cancelled' && (
              <>
                <button
                  type="button"
                  onClick={() => onRecordPayment(invoice)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 min-h-[38px]"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Record Payment
                </button>
                <button
                  type="button"
                  onClick={() => onOpenReminder(invoice)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B162C] text-white text-xs font-semibold hover:bg-slate-800 min-h-[38px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp Reminder
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 min-h-[38px]"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Share'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 min-h-[38px]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
            {effectiveStatus === 'draft' && (
              <button
                type="button"
                onClick={handleMarkSent}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 min-h-[38px]"
              >
                Mark Sent
              </button>
            )}
            {effectiveStatus !== 'cancelled' && (
              <button
                type="button"
                onClick={() => onEdit(invoice)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 min-h-[38px]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
            )}
            <button
              type="button"
              onClick={() => onDuplicate(invoice)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 min-h-[38px]"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              Duplicate
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice preview"
            className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-200 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Invoice Surface */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-10 print-only-surface">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-slate-200 pb-6">
            <div>
              {business.logoUrl && (
                <img
                  src={business.logoUrl}
                  alt={business.businessName}
                  className="h-12 w-auto object-contain mb-3"
                />
              )}
              <h2 className="text-2xl font-bold text-slate-900">{business.businessName}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {business.email} {business.phone ? `· ${business.phone}` : ''}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-slate-500">
                {invoice.invoiceNumber} ·{' '}
                <span
                  className={
                    effectiveStatus === 'paid'
                      ? 'text-emerald-700'
                      : effectiveStatus === 'overdue'
                      ? 'text-red-600'
                      : 'text-orange-600'
                  }
                >
                  {STATUS_LABELS[effectiveStatus]}
                </span>
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatMoney(invoice.balanceDue, invoice.currency)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Issued {invoice.issueDate} · Due {invoice.dueDate}
              </p>
            </div>
          </div>

          <div className="py-5 border-b border-slate-100">
            <p className="text-xs font-medium text-slate-500">Billed to</p>
            <p className="mt-1 text-base font-bold text-slate-900">{invoice.customerName}</p>
            {(invoice.customerPhone || invoice.customerEmail || invoice.customerAddress) && (
              <p className="text-xs text-slate-600 mt-0.5">
                {[invoice.customerPhone, invoice.customerEmail, invoice.customerAddress]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit price</th>
                  <th className="py-2.5 pl-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {invoice.items.map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="py-3 pr-4 text-slate-800">{item.description}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {item.quantity}
                    </td>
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
                <span className="font-mono tabular-nums">
                  {formatMoney(invoice.subtotal, invoice.currency)}
                </span>
              </div>
              {invoice.discountAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(invoice.discountAmount, invoice.currency)}
                  </span>
                </div>
              )}
              {invoice.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({invoice.taxRate}%)</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(invoice.taxAmount, invoice.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(invoice.total, invoice.currency)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Amount paid</span>
                <span className="font-mono tabular-nums">
                  -{formatMoney(invoice.amountPaid, invoice.currency)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-base">
                <span>Balance due</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(invoice.balanceDue, invoice.currency)}
                </span>
              </div>
            </div>
          </div>

          {(invoice.paymentInstructions || invoice.notes) && (
            <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              {invoice.paymentInstructions && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                    Payment instructions
                  </h3>
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                    {invoice.paymentInstructions}
                  </p>
                </div>
              )}
              {invoice.notes && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Notes</h3>
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                    {invoice.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Share Link & Complete Payment History (No Print) */}
          <div className="no-print mt-8 pt-6 border-t border-slate-200 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 rounded-xl p-3.5 border border-slate-200">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700">Customer share link</p>
                <p className="text-xs text-slate-500 truncate">{shareUrl}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Payment History ({invoicePayments.length})
              </h3>
              {invoicePayments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No payments recorded on this invoice yet. Opening a share link never marks an invoice paid automatically.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {invoicePayments.map((pay) => (
                    <div key={pay.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">
                          {PAYMENT_METHOD_LABELS[pay.method]} · {pay.paymentDate}
                        </p>
                        {(pay.reference || pay.notes) && (
                          <p className="text-[11px] text-slate-500">
                            {[pay.reference ? `Ref: ${pay.reference}` : '', pay.notes]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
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
      </div>
    </div>
  );
};
