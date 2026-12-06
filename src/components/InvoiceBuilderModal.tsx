import React, { useMemo, useState } from 'react';
import { Loader2, Plus, Trash2, UserPlus, X } from 'lucide-react';
import {
  addDaysIso,
  calculateInvoiceTotals,
  CURRENCIES,
  formatMoney,
  todayIso,
} from '../lib/currency';
import { createCustomer, saveInvoice } from '../lib/firestoreService';
import { Business, Customer, Invoice, InvoiceItem } from '../types';

interface InvoiceBuilderModalProps {
  uid: string;
  business: Business;
  customers: Customer[];
  editingInvoice?: Invoice | null;
  duplicateSource?: Invoice | null;
  preselectedCustomer?: Customer | null;
  isDemo: boolean;
  onClose: () => void;
  onSaved: (invoice: Invoice) => void;
  onDemoCustomerCreated?: (customer: Customer) => void;
}

export const InvoiceBuilderModal: React.FC<InvoiceBuilderModalProps> = ({
  uid,
  business,
  customers,
  editingInvoice,
  duplicateSource,
  preselectedCustomer,
  isDemo,
  onClose,
  onSaved,
  onDemoCustomerCreated,
}) => {
  const source = editingInvoice || duplicateSource;
  const defaultNumber = `${business.invoicePrefix || 'INV'}-${String(
    business.nextInvoiceNumber || 101
  ).padStart(4, '0')}`;

  const [customerId, setCustomerId] = useState(
    source?.customerId || preselectedCustomer?.id || customers.find((c) => !c.archived)?.id || ''
  );
  const [creatingInlineCustomer, setCreatingInlineCustomer] = useState(
    customers.filter((c) => !c.archived).length === 0 && !source
  );
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');

  const [invoiceNumber, setInvoiceNumber] = useState(
    editingInvoice ? editingInvoice.invoiceNumber : defaultNumber
  );
  const [issueDate, setIssueDate] = useState(
    editingInvoice ? editingInvoice.issueDate : todayIso()
  );
  const [dueDate, setDueDate] = useState(
    editingInvoice ? editingInvoice.dueDate : addDaysIso(todayIso(), 7)
  );
  const [currency, setCurrency] = useState(source?.currency || business.currency);
  const [items, setItems] = useState<InvoiceItem[]>(
    source?.items?.length
      ? source.items.map((it, idx) => ({ ...it, id: it.id || `item_${idx}_${Date.now()}` }))
      : [{ id: `item_1_${Date.now()}`, description: '', quantity: 1, unitPrice: 0, total: 0 }]
  );
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>(
    source?.discountType || 'fixed'
  );
  const [discountValue, setDiscountValue] = useState<string>(
    String(source?.discountValue ?? 0)
  );
  const [taxRate, setTaxRate] = useState<string>(
    String(source?.taxRate ?? business.defaultTaxRate ?? 0)
  );
  const [notes, setNotes] = useState(source?.notes || '');
  const [paymentInstructions, setPaymentInstructions] = useState(
    source?.paymentInstructions ?? business.paymentInstructions ?? ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId]
  );

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(
        items,
        discountType,
        Number(discountValue) || 0,
        Number(taxRate) || 0,
        editingInvoice?.amountPaid || 0
      ),
    [items, discountType, discountValue, taxRate, editingInvoice]
  );

  const updateItem = (idx: number, field: 'description' | 'quantity' | 'unitPrice', value: string) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'description') return { ...item, description: value };
        const num = Math.max(0, Number(value) || 0);
        const next = { ...item, [field]: num };
        return { ...next, total: Number((next.quantity * next.unitPrice).toFixed(2)) };
      })
    );
  };

  const addItemRow = () => {
    if (items.length >= 30) return;
    setItems((prev) => [
      ...prev,
      { id: `item_${Date.now()}_${prev.length}`, description: '', quantity: 1, unitPrice: 0, total: 0 },
    ]);
  };

  const removeItemRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (asDraft: boolean) => {
    setError('');
    if (!invoiceNumber.trim()) {
      setError('Invoice number is required.');
      return;
    }
    if (totals.items.some((i) => !i.description.trim())) {
      setError('Please enter a description for every line item.');
      return;
    }
    if (totals.total <= 0) {
      setError('Invoice total must be greater than zero.');
      return;
    }

    setSaving(true);
    try {
      let targetCustomer = selectedCustomer;

      if (creatingInlineCustomer || !targetCustomer) {
        if (!newCustName.trim()) {
          setError('Select a customer or enter a new customer name.');
          setSaving(false);
          return;
        }
        if (isDemo) {
          targetCustomer = {
            id: `demo-c-${Date.now()}`,
            ownerId: 'demo-user',
            businessId: business.id,
            name: newCustName.trim(),
            phone: newCustPhone.trim(),
            email: newCustEmail.trim(),
            archived: false,
            totalInvoiced: 0,
            totalPaid: 0,
            outstandingBalance: 0,
          };
          onDemoCustomerCreated?.(targetCustomer);
        } else {
          targetCustomer = await createCustomer(uid, business.id, {
            name: newCustName.trim(),
            phone: newCustPhone.trim(),
            email: newCustEmail.trim(),
          });
        }
      }

      const payload = {
        businessId: business.id,
        customerId: targetCustomer.id,
        customerName: targetCustomer.name,
        customerEmail: targetCustomer.email || '',
        customerPhone: targetCustomer.phone || '',
        customerAddress: targetCustomer.address || '',
        invoiceNumber: invoiceNumber.trim(),
        issueDate,
        dueDate,
        currency,
        items: totals.items,
        subtotal: totals.subtotal,
        discountType,
        discountValue: Math.max(0, Number(discountValue) || 0),
        discountAmount: totals.discountAmount,
        taxRate: Math.max(0, Math.min(100, Number(taxRate) || 0)),
        taxAmount: totals.taxAmount,
        total: totals.total,
        amountPaid: editingInvoice ? editingInvoice.amountPaid : 0,
        balanceDue: totals.balanceDue,
        status: asDraft ? ('draft' as const) : ('unpaid' as const),
        notes: notes.trim(),
        paymentInstructions: paymentInstructions.trim(),
      };

      if (isDemo) {
        const saved: Invoice = {
          id: editingInvoice ? editingInvoice.id : `demo-inv-${Date.now()}`,
          ownerId: 'demo-user',
          shareToken: editingInvoice ? editingInvoice.shareToken : `demo-share-${Date.now()}`,
          ...payload,
        };
        onSaved(saved);
        return;
      }

      const saved = await saveInvoice(uid, business, payload, editingInvoice || undefined);
      onSaved(saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-3xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[94vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {editingInvoice
                ? `Edit ${editingInvoice.invoiceNumber}`
                : duplicateSource
                ? 'Duplicate Invoice'
                : 'Create Invoice'}
            </h2>
            <p className="text-xs text-slate-500">
              Auto-calculates totals, tax, and remaining balance.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Customer Selector or Inline Creation */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <label className="text-xs font-semibold text-slate-700">Customer *</label>
              <button
                type="button"
                onClick={() => setCreatingInlineCustomer((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {creatingInlineCustomer ? 'Choose existing customer' : 'New customer'}
              </button>
            </div>

            {creatingInlineCustomer ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  placeholder="Customer name *"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="tel"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="WhatsApp / Phone"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="email"
                  value={newCustEmail}
                  onChange={(e) => setNewCustEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            ) : (
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Select a customer...</option>
                {customers
                  .filter((c) => !c.archived)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
              </select>
            )}
          </div>

          {/* Invoice Metadata */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice #</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Issue date</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Due Today', days: 0 },
              { label: 'Net 7', days: 7 },
              { label: 'Net 14', days: 14 },
              { label: 'Net 30', days: 30 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setDueDate(addDaysIso(issueDate, preset.days))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Line Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">Work or products</label>
              <button
                type="button"
                onClick={addItemRow}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add item
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200"
                >
                  <div className="col-span-12 sm:col-span-6">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(idx, 'description', e.target.value)}
                      placeholder="Service or product description"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      placeholder="Qty"
                      aria-label="Quantity"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      placeholder="Unit price"
                      aria-label="Unit price"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeItemRow(idx)}
                      disabled={items.length <= 1}
                      aria-label="Remove item"
                      className="w-9 h-9 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Discount, Tax & Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Discount
                  </label>
                  <div className="flex">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="w-full rounded-l-xl border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value as 'fixed' | 'percent')}
                      className="rounded-r-xl border border-l-0 border-slate-300 bg-slate-50 px-2 text-xs font-semibold"
                    >
                      <option value="fixed">{currency}</option>
                      <option value="percent">%</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tax rate (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment instructions
                </label>
                <textarea
                  rows={2}
                  value={paymentInstructions}
                  onChange={(e) => setPaymentInstructions(e.target.value)}
                  placeholder="M-Pesa Paybill / Till, Bank Account, PayPal..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Thank you for your business"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatMoney(totals.subtotal, currency)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(totals.discountAmount, currency)}
                  </span>
                </div>
              )}
              {totals.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({taxRate}%)</span>
                  <span className="font-mono tabular-nums">{formatMoney(totals.taxAmount, currency)}</span>
                </div>
              )}
              <div className="pt-3 border-t border-slate-200 flex justify-between font-bold text-slate-900 text-base">
                <span>Invoice total</span>
                <span className="font-mono tabular-nums">{formatMoney(totals.total, currency)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex flex-wrap items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-100 min-h-[44px]"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 min-h-[44px] disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {editingInvoice ? 'Save & Preview' : 'Save & Preview Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
};
