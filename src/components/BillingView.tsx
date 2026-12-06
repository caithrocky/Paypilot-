import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Gift,
  Info,
  Loader2,
  Send,
} from 'lucide-react';
import { formatMoney } from '../lib/currency';
import {
  cancelOrDowngradeSubscription,
  requestSubscriptionUpgrade,
  submitSupportRequest,
} from '../lib/firestoreService';
import {
  BillingCycle,
  PlanFeatureConfig,
  PlanId,
  Subscription,
  SubscriptionConfig,
  UserProfile,
} from '../types';

interface BillingViewProps {
  uid: string;
  userEmail: string;
  userProfile: UserProfile | null;
  subscription: Subscription | null;
  subscriptionConfig: SubscriptionConfig;
  monthlyInvoiceCount: number;
  activeCustomerCount: number;
  isDemo: boolean;
}

export const BillingView: React.FC<BillingViewProps> = ({
  uid,
  userEmail,
  userProfile,
  subscription,
  subscriptionConfig,
  monthlyInvoiceCount,
  activeCustomerCount,
  isDemo,
}) => {
  const [cycle, setCycle] = useState<BillingCycle>(subscription?.billingCycle || 'monthly');
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [error, setError] = useState('');

  const [copiedRef, setCopiedRef] = useState(false);
  const [supportCategory, setSupportCategory] = useState<'support' | 'feedback' | 'billing'>('feedback');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSent, setSupportSent] = useState(false);

  const currentPlanId: PlanId = subscription?.planId || 'free';
  const currentPlan =
    subscriptionConfig.plans.find((p) => p.id === currentPlanId) || subscriptionConfig.plans[0];

  const referralUrl = `${window.location.origin}/?ref=${encodeURIComponent(uid)}`;

  const handleRequestUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || isDemo) return;
    setError('');
    setSubmitting(true);
    try {
      await requestSubscriptionUpgrade(
        uid,
        selectedPlan,
        cycle,
        paymentReference || 'Manual verification requested'
      );
      setFeedbackMsg(
        'Upgrade request recorded as Pending Verification. Paid membership activates once payment is verified by the workspace administrator.'
      );
      setSelectedPlan(null);
      setPaymentReference('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (isDemo) return;
    setSubmitting(true);
    setError('');
    try {
      await cancelOrDowngradeSubscription(uid);
      setFeedbackMsg('Plan reverted to Free. Your existing invoices and payment records remain fully accessible.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update subscription.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportMessage.trim() || isDemo) return;
    await submitSupportRequest({
      ownerId: uid,
      name: userProfile?.displayName || 'PAYPILOT User',
      email: userEmail,
      category: supportCategory,
      message: supportMessage,
    });
    setSupportMessage('');
    setSupportSent(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Subscription &amp; Growth
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage your plan, view usage limits, share your referral link, or send feedback.
        </p>
      </div>

      {/* Current Plan Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Current plan</p>
          <div className="mt-1 flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900">{currentPlan.name}</h2>
            <span className="text-xs font-semibold text-blue-700 capitalize">
              · {subscription?.status?.replace('_', ' ') || 'active'}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            This month: {monthlyInvoiceCount} /{' '}
            {currentPlan.invoiceLimitMonthly === -1 ? 'Unlimited' : currentPlan.invoiceLimitMonthly}{' '}
            invoices · {activeCustomerCount} /{' '}
            {currentPlan.customerLimit === -1 ? 'Unlimited' : currentPlan.customerLimit} customers
          </p>
        </div>

        {currentPlanId !== 'free' && !isDemo && (
          <button
            type="button"
            disabled={submitting}
            onClick={handleCancel}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start sm:self-center"
          >
            Downgrade / Cancel to Free
          </button>
        )}
      </div>

      {subscription?.status === 'pending_payment' && (
        <div className="rounded-2xl bg-orange-50 border border-orange-200 p-4 flex items-start gap-3 text-sm text-orange-900">
          <Clock className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Upgrade to {(subscription.requestedPlanId || 'paid').toUpperCase()} pending verification
            </p>
            <p className="text-xs text-orange-800 mt-0.5">
              Reference: {subscription.paymentReference || 'Submitted'}. Paid features unlock once payment is confirmed by the owner.
            </p>
          </div>
        </div>
      )}

      {feedbackMsg && (
        <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 text-xs text-blue-900">
          {feedbackMsg}
        </div>
      )}
      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs text-red-800">
          {error}
        </div>
      )}

      {subscriptionConfig.promoCode && (
        <div className="rounded-2xl bg-[#0B162C] text-white p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            Active offer: <strong>{subscriptionConfig.promoCode}</strong> —{' '}
            {subscriptionConfig.promoDescription}
          </span>
        </div>
      )}

      {/* Cycle Switch */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">Available plans</h2>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70">
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              cycle === 'monthly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle('annual')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              cycle === 'annual' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Annual
          </button>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {subscriptionConfig.plans.map((plan: PlanFeatureConfig) => {
          const price = cycle === 'monthly' ? plan.monthlyPriceKes : plan.annualPriceKes;
          const isCurrent = plan.id === currentPlanId;
          return (
            <div
              key={plan.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between ${
                isCurrent ? 'border-blue-600 bg-blue-50/30' : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                  {isCurrent && (
                    <span className="text-xs font-semibold text-blue-700">Active</span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1">{plan.audience}</p>
                <p className="mt-4 text-2xl font-extrabold font-mono tabular-nums text-slate-900">
                  {formatMoney(price, 'KES')}
                  <span className="text-xs font-normal text-slate-500">
                    /{cycle === 'monthly' ? 'mo' : 'yr'}
                  </span>
                </p>
                <ul className="mt-5 space-y-2 text-xs text-slate-700">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6">
                {isCurrent ? (
                  <div className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold text-center">
                    Current Plan
                  </div>
                ) : plan.id === 'free' ? (
                  <button
                    type="button"
                    disabled={isDemo || submitting}
                    onClick={handleCancel}
                    className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50"
                  >
                    Switch to Free
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isDemo}
                    onClick={() => setSelectedPlan(plan.id)}
                    className="w-full py-2.5 rounded-xl bg-[#0B162C] text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    {isDemo ? 'Sign in to Upgrade' : `Request ${plan.name} Upgrade`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Zero-Budget Upgrade Request Form */}
      {selectedPlan && (
        <form
          onSubmit={handleRequestUpgrade}
          className="bg-white rounded-2xl border border-blue-200 p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 leading-relaxed">
              <p className="font-bold text-slate-900 text-sm">
                Request {selectedPlan.toUpperCase()} ({cycle}) activation
              </p>
              <p className="mt-1">
                PAYPILOT is running in zero-budget mode without automatic card/payment-gateway billing. Submit your M-Pesa or bank payment reference below and the owner will verify and activate your plan. No fake instant-paid status is applied.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="Enter payment transaction reference or contact note"
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit for Verification
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlan(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Referral & Support Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Invite other businesses</h2>
          </div>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Share your personal referral link with fellow freelancers, designers, salons, or contractors. New sign-ups through this link are tracked in your account.
          </p>
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              readOnly
              value={isDemo ? 'Sign in to get your personal referral link' : referralUrl}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 font-mono"
            />
            {!isDemo && (
              <button
                type="button"
                onClick={handleCopyReferral}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedRef ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900">Support &amp; product feedback</h2>
          <p className="mt-1 text-xs text-slate-600">
            Need help or want a feature? Message the PAYPILOT owner directly.
          </p>
          {supportSent ? (
            <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900">
              Submitted. Thank you for helping us improve PAYPILOT!
            </div>
          ) : (
            <form onSubmit={handleSupportSubmit} className="mt-4 space-y-3">
              <div className="flex gap-2">
                {(['feedback', 'support', 'billing'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSupportCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                      supportCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                required
                disabled={isDemo}
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                placeholder={isDemo ? 'Sign in to submit support requests' : 'Write your message...'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={isDemo}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Send to Support
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
