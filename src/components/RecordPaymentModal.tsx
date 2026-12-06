import React, { useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { formatMoney, PAYMENT_METHOD_LABELS, todayIso } from '../lib/currency';
import { recordPayment } from '../lib/firestoreService';
import { Business, Invoice, Payment, PaymentMethod } from '../types';

interface RecordPaymentModalProps {
  uid: string;
  business: Business;
  invoice: Invoice;
  isDemo: boolean;
  onClose: () => void;
  onRecorded: (payment: Payment, newAmountPaid: number, newBalanceDue: number) => void;
}

const METHODS: PaymentMethod[] = [
  'mpesa',
  'bank_transfer',
  'cash',
  'card',
  'paypal',
  'other',
];

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  uid,
  business,
  invoice,
  isDemo,
  onClose,
  onRecorded,
}) => {
  const [amount, setAmount] = useState(String(invoice.balanceDue));
  const [paymentDate, setPaymentDate] = useState(todayIso());
  const [method, setMethod] = useState<PaymentMethod>('mpesa');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const numericAmount = Number(amount) || 0;
  const remainingAfter = Math.max(0, Number((invoice.balanceDue - numericAmount).toFixed(2)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    if (numericAmount > invoice.balanceDue + 0.01) {
      setError(
        `Amount exceeds remaining balance (${formatMoney(
          invoice.balanceDue,
          invoice.currency
        )}). Enter a partial or full payment up to the balance due.`
      );
      return;
    }

    setSaving(true);
    try {
      const newAmountPaid = Number((invoice.amountPaid + numericAmount).toFixed(2));
      const newBalanceDue = Number(Math.max(0, invoice.total - newAmountPaid).toFixed(2));

      if (isDemo) {
        const payment: Payment = {
          id: `demo-pay-${Date.now()}`,
          ownerId: 'demo-user',
          businessId: business.id,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerId: invoice.customerId,
          customerName: invoice.customerName,
          amount: Number(numericAmount.toFixed(2)),
          currency: invoice.currency,
          paymentDate,
          method,
          reference: reference.trim(),
          notes: notes.trim(),
        };
        onRecorded(payment, newAmountPaid, newBalanceDue);
        return;
      }

      const payment = await recordPayment(uid, business, invoice, {
        amount: numericAmount,
        paymentDate,
        method,
        reference,
        notes,
      });
      onRecorded(payment, newAmountPaid, newBalanceDue);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Record payment</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {invoice.invoiceNumber} · {invoice.customerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between text-xs">
          <span className="text-slate-600">Current balance due</span>
          <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
            {formatMoney(invoice.balanceDue, invoice.currency)}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount received ({invoice.currency}) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAmount(String(invoice.balanceDue))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Full balance
            </button>
            <button
              type="button"
              onClick={() => setAmount(String(Number((invoice.balanceDue / 2).toFixed(2))))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              50% partial
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment method *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                    method === m
                      ? 'bg-[#0B162C] text-white border-[#0B162C]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Transaction reference (optional)
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. M-Pesa code or bank ref"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Deposit received"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between text-xs text-emerald-900">
            <span>Remaining balance after payment</span>
            <span className="font-mono tabular-nums font-bold">
              {formatMoney(remainingAfter, invoice.currency)}
            </span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-600 text-white py-3 text-sm font-semibold hover:bg-emerald-700 flex items-center justify-center gap-2 min-h-[46px] disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {saving ? 'Saving payment...' : 'Confirm & Record Payment'}
          </button>
        </form>
      </div>
    </div>
  );
};
