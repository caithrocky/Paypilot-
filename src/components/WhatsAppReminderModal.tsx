import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import {
  buildReminderMessage,
  buildWhatsAppUrl,
  computeEffectiveStatus,
  formatMoney,
  todayIso,
} from '../lib/currency';
import { logReminder, markReminderSent } from '../lib/firestoreService';
import { Business, Invoice, PaymentReminder, ReminderStyle } from '../types';

interface WhatsAppReminderModalProps {
  uid: string;
  business: Business;
  invoice: Invoice;
  reminders: PaymentReminder[];
  isDemo: boolean;
  onClose: () => void;
  onDemoReminderLogged?: (reminder: PaymentReminder) => void;
}

const STYLES: Array<{ id: ReminderStyle; label: string }> = [
  { id: 'friendly', label: '1. Friendly reminder' },
  { id: 'due_today', label: '2. Due today' },
  { id: 'overdue', label: '3. Overdue payment' },
  { id: 'final', label: '4. Final polite follow-up' },
  { id: 'thank_you', label: '5. Thank-you for payment' },
];

export const WhatsAppReminderModal: React.FC<WhatsAppReminderModalProps> = ({
  uid,
  business,
  invoice,
  reminders,
  isDemo,
  onClose,
  onDemoReminderLogged,
}) => {
  const effectiveStatus = computeEffectiveStatus(invoice);
  const initialStyle: ReminderStyle =
    effectiveStatus === 'paid'
      ? 'thank_you'
      : effectiveStatus === 'overdue'
      ? 'overdue'
      : invoice.dueDate === todayIso()
      ? 'due_today'
      : 'friendly';

  const shareUrl = `${window.location.origin}/?invoice=${encodeURIComponent(invoice.shareToken)}`;

  const [style, setStyle] = useState<ReminderStyle>(initialStyle);
  const [message, setMessage] = useState(() =>
    buildReminderMessage({
      style: initialStyle,
      customerName: invoice.customerName,
      invoiceNumber: invoice.invoiceNumber,
      outstandingAmount: invoice.balanceDue,
      currency: invoice.currency,
      dueDate: invoice.dueDate,
      businessName: business.businessName,
      paymentInstructions: invoice.paymentInstructions || business.paymentInstructions,
      shareUrl,
    })
  );
  const [copied, setCopied] = useState(false);
  const [loggedFeedback, setLoggedFeedback] = useState('');

  const invoiceReminders = useMemo(
    () => reminders.filter((r) => r.invoiceId === invoice.id),
    [reminders, invoice.id]
  );

  const handleStyleChange = (nextStyle: ReminderStyle) => {
    setStyle(nextStyle);
    setMessage(
      buildReminderMessage({
        style: nextStyle,
        customerName: invoice.customerName,
        invoiceNumber: invoice.invoiceNumber,
        outstandingAmount: invoice.balanceDue,
        currency: invoice.currency,
        dueDate: invoice.dueDate,
        businessName: business.businessName,
        paymentInstructions: invoice.paymentInstructions || business.paymentInstructions,
        shareUrl,
      })
    );
  };

  const waUrl = buildWhatsAppUrl(invoice.customerPhone, message);

  const saveReminderEntry = async (channel: 'whatsapp' | 'copy', markedSent: boolean) => {
    if (isDemo) {
      onDemoReminderLogged?.({
        id: `demo-rem-${Date.now()}`,
        ownerId: 'demo-user',
        businessId: business.id,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        customerId: invoice.customerId,
        customerName: invoice.customerName,
        style,
        channel,
        message,
        markedSent,
        sentAt: markedSent ? new Date().toISOString() : undefined,
      });
      return;
    }
    await logReminder(uid, business.id, invoice, {
      style,
      channel,
      message,
      markedSent,
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      await saveReminderEntry('copy', false);
      setLoggedFeedback('Message copied. Paste into WhatsApp or SMS and mark sent once delivered.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleWhatsAppClick = async () => {
    await saveReminderEntry('whatsapp', true);
    setLoggedFeedback('WhatsApp opened. Review the message and tap Send inside WhatsApp.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">WhatsApp Payment Reminder</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {invoice.customerName} · {invoice.invoiceNumber} · Balance{' '}
              <strong>{formatMoney(invoice.balanceDue, invoice.currency)}</strong>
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

        <div className="mt-4">
          <p className="text-xs font-semibold text-slate-700 mb-2">Choose reminder tone</p>
          <div className="flex flex-wrap gap-1.5">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleStyleChange(s.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  style === s.id
                    ? 'bg-[#0B162C] text-white border-[#0B162C]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Review &amp; edit message before sending
            </label>
            <span className="text-[11px] text-slate-500">
              {invoice.customerPhone ? `To: ${invoice.customerPhone}` : 'No phone saved — select contact in WhatsApp'}
            </span>
          </div>
          <textarea
            rows={8}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <p className="mt-1.5 text-[11px] text-slate-500">
            Messages are never sent behind your back. Opening WhatsApp lets you review and press Send yourself.
          </p>
        </div>

        {loggedFeedback && (
          <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">
            {loggedFeedback}
          </div>
        )}

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWhatsAppClick}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors min-h-[46px]"
          >
            <MessageCircle className="w-4 h-4" />
            Open in WhatsApp
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 min-h-[46px]"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy Message'}
          </button>
        </div>

        {/* Reminder History for this Invoice */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-500 mb-2">
            Reminder history ({invoiceReminders.length})
          </h3>
          {invoiceReminders.length === 0 ? (
            <p className="text-xs text-slate-400">No reminders logged for this invoice yet.</p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {invoiceReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 capitalize">
                      {rem.style.replace('_', ' ')} · {rem.channel}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{rem.message}</p>
                  </div>
                  {!isDemo && (
                    <button
                      type="button"
                      onClick={() => markReminderSent(rem.id, !rem.markedSent)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
                        rem.markedSent
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {rem.markedSent ? 'Sent' : 'Mark Sent'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
