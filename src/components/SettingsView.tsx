import React, { useState } from 'react';
import { CheckCircle2, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { BUSINESS_TYPES, COUNTRIES, CURRENCIES } from '../lib/currency';
import { setActiveBusinessId, updateBusiness } from '../lib/firestoreService';
import { Business } from '../types';

interface SettingsViewProps {
  uid: string;
  business: Business;
  allBusinesses: Business[];
  businessLimit: number;
  isDemo: boolean;
  onBusinessUpdated: (updated: Business) => void;
  onAddBusinessProfile: () => void;
  onSwitchBusiness: (business: Business) => void;
  onUpgradeClick: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  uid,
  business,
  allBusinesses,
  businessLimit,
  isDemo,
  onBusinessUpdated,
  onAddBusinessProfile,
  onSwitchBusiness,
  onUpgradeClick,
}) => {
  const [businessName, setBusinessName] = useState(business.businessName);
  const [displayName, setDisplayName] = useState(business.displayName);
  const [country, setCountry] = useState(business.country);
  const [currency, setCurrency] = useState(business.currency);
  const [email, setEmail] = useState(business.email);
  const [phone, setPhone] = useState(business.phone || '');
  const [businessType, setBusinessType] = useState(business.businessType);
  const [defaultTaxRate, setDefaultTaxRate] = useState(String(business.defaultTaxRate ?? 0));
  const [invoicePrefix, setInvoicePrefix] = useState(business.invoicePrefix || 'INV');
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState(
    String(business.nextInvoiceNumber ?? 101)
  );
  const [paymentInstructions, setPaymentInstructions] = useState(
    business.paymentInstructions || ''
  );
  const [logoUrl, setLogoUrl] = useState(business.logoUrl || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setLogoUrl(canvas.toDataURL('image/png'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const updates = {
        businessName: businessName.trim(),
        displayName: displayName.trim(),
        country,
        currency,
        email: email.trim(),
        phone: phone.trim(),
        businessType,
        defaultTaxRate: Math.max(0, Math.min(100, Number(defaultTaxRate) || 0)),
        invoicePrefix: invoicePrefix.trim() || 'INV',
        nextInvoiceNumber: Math.max(1, Math.floor(Number(nextInvoiceNumber) || 1)),
        paymentInstructions: paymentInstructions.trim(),
        logoUrl,
      };
      if (!isDemo) {
        await updateBusiness(uid, business.id, updates);
      }
      onBusinessUpdated({ ...business, ...updates });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleSwitch = async (b: Business) => {
    if (!isDemo) {
      await setActiveBusinessId(uid, b.id);
    }
    onSwitchBusiness(b);
  };

  const canAddBusiness = allBusinesses.length < businessLimit;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Business Settings
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Update your business branding, currency, tax rate, and payment instructions.
        </p>
      </div>

      {/* Business Profile Switcher */}
      {!isDemo && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-500">Business profiles</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {allBusinesses.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSwitch(b)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    b.id === business.id
                      ? 'bg-[#0B162C] text-white border-[#0B162C]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {b.businessName} ({b.currency})
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={canAddBusiness ? onAddBusinessProfile : onUpgradeClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 self-start"
          >
            <Plus className="w-3.5 h-3.5" />
            {canAddBusiness ? 'Add Business Profile' : 'Upgrade for Multi-Business'}
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        {savedNotice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Business profile saved successfully.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business / professional name
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Display name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol}) — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business type</label>
            <select
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {BUSINESS_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tax %</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={defaultTaxRate}
                onChange={(e) => setDefaultTaxRate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prefix</label>
              <input
                type="text"
                maxLength={10}
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Next #</label>
              <input
                type="number"
                min="1"
                value={nextInvoiceNumber}
                onChange={(e) => setNextInvoiceNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Default payment instructions
          </label>
          <textarea
            rows={3}
            value={paymentInstructions}
            onChange={(e) => setPaymentInstructions(e.target.value)}
            placeholder="M-Pesa Paybill / Bank details..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
            <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
          </label>
          {logoUrl && (
            <div className="flex items-center gap-3">
              <img
                src={logoUrl}
                alt="Business logo"
                className="h-10 w-auto object-contain rounded border border-slate-200 p-1"
              />
              <button
                type="button"
                onClick={() => setLogoUrl('')}
                className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 min-h-[46px]"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Save Settings
        </button>
      </form>
    </div>
  );
};
