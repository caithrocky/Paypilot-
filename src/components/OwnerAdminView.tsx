import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { formatMoney } from '../lib/currency';
import {
  adminUpdateSubscription,
  loadAdminPlatformData,
  resolveSupportRequest,
  saveSubscriptionConfig,
} from '../lib/firestoreService';
import {
  AuditEvent,
  Business,
  PlanFeatureConfig,
  PlanId,
  Referral,
  Subscription,
  SubscriptionConfig,
  SupportRequest,
  UserProfile,
} from '../types';

interface OwnerAdminViewProps {
  subscriptionConfig: SubscriptionConfig;
  onConfigSaved: (next: SubscriptionConfig) => void;
}

export const OwnerAdminView: React.FC<OwnerAdminViewProps> = ({
  subscriptionConfig,
  onConfigSaved,
}) => {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  const [plansDraft, setPlansDraft] = useState<PlanFeatureConfig[]>(subscriptionConfig.plans);
  const [bannerDraft, setBannerDraft] = useState(subscriptionConfig.announcementBanner || '');
  const [promoCodeDraft, setPromoCodeDraft] = useState(subscriptionConfig.promoCode || '');
  const [promoDescDraft, setPromoDescDraft] = useState(subscriptionConfig.promoDescription || '');
  const [savingConfig, setSavingConfig] = useState(false);
  const [savedConfigNotice, setSavedConfigNotice] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const data = await loadAdminPlatformData();
      setUsers(data.users);
      setBusinesses(data.businesses);
      setSubscriptions(data.subscriptions);
      setSupportRequests(data.supportRequests);
      setReferrals(data.referrals);
      setAuditEvents(data.auditEvents);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const payingSubs = subscriptions.filter(
    (s) => s.status === 'active' && (s.planId === 'solo' || s.planId === 'business')
  );
  const cancelledSubs = subscriptions.filter((s) => s.status === 'cancelled');
  const pendingSubs = subscriptions.filter((s) => s.status === 'pending_payment');

  const mrr = payingSubs.reduce((sum, s) => {
    const plan = plansDraft.find((p) => p.id === s.planId);
    if (!plan) return sum;
    return sum + (s.billingCycle === 'annual' ? Math.round(plan.annualPriceKes / 12) : plan.monthlyPriceKes);
  }, 0);

  const activeUserIds = new Set(businesses.map((b) => b.ownerId));

  const updatePlanField = (
    idx: number,
    field: 'monthlyPriceKes' | 'annualPriceKes' | 'invoiceLimitMonthly' | 'customerLimit',
    val: string
  ) => {
    const num = Number(val);
    setPlansDraft((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: Number.isFinite(num) ? num : 0 } : p))
    );
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setSavedConfigNotice(false);
    try {
      const next: SubscriptionConfig = {
        plans: plansDraft,
        announcementBanner: bannerDraft.trim(),
        promoCode: promoCodeDraft.trim(),
        promoDescription: promoDescDraft.trim(),
      };
      await saveSubscriptionConfig(next);
      onConfigSaved(next);
      setSavedConfigNotice(true);
      setTimeout(() => setSavedConfigNotice(false), 3000);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSubChange = async (
    subId: string,
    planId: PlanId,
    status: Subscription['status']
  ) => {
    await adminUpdateSubscription(subId, planId, status);
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, planId, status } : s))
    );
  };

  const handleSupportToggle = async (req: SupportRequest) => {
    const next = req.status === 'open' ? 'resolved' : 'open';
    await resolveSupportRequest(req.id, next);
    setSupportRequests((prev) =>
      prev.map((r) => (r.id === req.id ? { ...r, status: next } : r))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B162C] text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              Owner Console
            </h1>
            <p className="text-xs text-slate-500">
              Platform administration, plan configuration, and support inbox.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchAll}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* Platform KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] text-slate-500">Registered users</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">{users.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] text-slate-500">Active workspaces</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600">{activeUserIds.size}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] text-slate-500">Paying customers</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">{payingSubs.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] text-slate-500">Est. MRR</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatMoney(mrr, 'KES')}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] text-slate-500">Pending upgrades</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-orange-600">{pendingSubs.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] text-slate-500">Cancellations</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-red-600">{cancelledSubs.length}</p>
        </div>
      </div>

      {/* Plan Configuration */}
      <form onSubmit={handleSaveConfig} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Plan Pricing, Limits &amp; Banners</h2>
            <p className="text-xs text-slate-500">
              Use -1 for unlimited invoices or customers. Updates reflect immediately across Landing &amp; Billing pages.
            </p>
          </div>
          {savedConfigNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" /> Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plansDraft.map((p, idx) => (
            <div key={p.id} className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50">
              <p className="font-bold text-sm text-slate-900">{p.name}</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Monthly (KSh)</label>
                  <input
                    type="number"
                    min="0"
                    value={p.monthlyPriceKes}
                    onChange={(e) => updatePlanField(idx, 'monthlyPriceKes', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Annual (KSh)</label>
                  <input
                    type="number"
                    min="0"
                    value={p.annualPriceKes}
                    onChange={(e) => updatePlanField(idx, 'annualPriceKes', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Invoices/mo (-1=∞)</label>
                  <input
                    type="number"
                    min="-1"
                    value={p.invoiceLimitMonthly}
                    onChange={(e) => updatePlanField(idx, 'invoiceLimitMonthly', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Customers (-1=∞)</label>
                  <input
                    type="number"
                    min="-1"
                    value={p.customerLimit}
                    onChange={(e) => updatePlanField(idx, 'customerLimit', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Announcement banner
            </label>
            <input
              type="text"
              value={bannerDraft}
              onChange={(e) => setBannerDraft(e.target.value)}
              placeholder="Optional site-wide announcement..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Promo code</label>
            <input
              type="text"
              value={promoCodeDraft}
              onChange={(e) => setPromoCodeDraft(e.target.value)}
              placeholder="e.g. LAUNCH20"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Promo description
            </label>
            <input
              type="text"
              value={promoDescDraft}
              onChange={(e) => setPromoDescDraft(e.target.value)}
              placeholder="e.g. 20% off annual plans"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingConfig}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
        >
          {savingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Save Platform Config
        </button>
      </form>

      {/* Subscriptions & Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Subscriptions &amp; Upgrade Verification ({subscriptions.length})
          </h2>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {subscriptions.map((sub) => {
              const user = users.find((u) => u.uid === sub.ownerId);
              return (
                <div key={sub.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {user?.email || sub.ownerId}
                    </p>
                    <p className="text-slate-500">
                      Current: <strong>{sub.planId}</strong> · {sub.status}
                      {sub.requestedPlanId && sub.status === 'pending_payment'
                        ? ` · Requested ${sub.requestedPlanId} (${sub.paymentReference || 'no ref'})`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {sub.status === 'pending_payment' && sub.requestedPlanId && (
                      <button
                        type="button"
                        onClick={() => handleSubChange(sub.id, sub.requestedPlanId!, 'active')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        Approve
                      </button>
                    )}
                    <select
                      value={sub.planId}
                      onChange={(e) =>
                        handleSubChange(sub.id, e.target.value as PlanId, 'active')
                      }
                      className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                    >
                      <option value="free">Free</option>
                      <option value="solo">Solo</option>
                      <option value="business">Business</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Support &amp; Feedback Inbox ({supportRequests.length})
          </h2>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {supportRequests.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No support requests yet.</p>
            ) : (
              supportRequests.map((req) => (
                <div key={req.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {req.name} ({req.email}) · <span className="capitalize">{req.category}</span>
                    </p>
                    <p className="text-slate-600 mt-1">{req.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSupportToggle(req)}
                    className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 ${
                      req.status === 'resolved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-orange-100 text-orange-800'
                    }`}
                  >
                    {req.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Registrations & Usage Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Registered Businesses ({businesses.length}) · Referrals ({referrals.length})
          </h2>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
            {businesses.map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{b.businessName}</p>
                  <p className="text-slate-500">
                    {b.businessType} · {b.country} ({b.currency})
                  </p>
                </div>
                <span className="text-slate-500">{b.email}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3">Recent Product Activity</h2>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
            {auditEvents.map((evt) => (
              <div key={evt.id} className="py-2">
                <p className="font-semibold text-slate-800">{evt.summary}</p>
                <p className="text-[11px] text-slate-400">{evt.action}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
