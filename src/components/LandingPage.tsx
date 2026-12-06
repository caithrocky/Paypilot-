import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Menu,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatMoney } from '../lib/currency';
import { submitSupportRequest } from '../lib/firestoreService';
import { BillingCycle, PlanFeatureConfig } from '../types';
import { PWAInstallButton } from './PWAInstall';

interface LandingPageProps {
  plans: PlanFeatureConfig[];
  announcementBanner?: string;
  onStartFree: () => void;
  onSignIn: () => void;
  onOpenDemo: () => void;
}

const TARGET_PROFESSIONS = [
  'Freelancers',
  'Graphic designers',
  'Web developers',
  'Photographers',
  'Tutors',
  'Consultants',
  'Mechanics',
  'Cleaners',
  'Contractors',
  'Salons & beauty pros',
  'Small agencies',
];

const FAQS = [
  {
    q: 'Do my customers need to install an app to view an invoice?',
    a: 'No. You can share a clean invoice link or print/save a PDF in one tap. Customers can view the bill and payment instructions right in their browser.',
  },
  {
    q: 'Does PAYPILOT send WhatsApp messages automatically without my permission?',
    a: 'Never. PAYPILOT generates a prefilled reminder message with the invoice number, balance due, and payment details, then opens WhatsApp so you review and tap send yourself.',
  },
  {
    q: 'Can I record partial payments like M-Pesa deposits and bank balances?',
    a: 'Yes. Every partial payment updates the remaining balance automatically and marks the invoice Partially Paid until the final balance reaches zero.',
  },
  {
    q: 'Will my invoice history ever be locked if I stay on the Free plan?',
    a: 'No. Your existing invoices, customer records, and payment history always remain accessible.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  plans,
  announcementBanner,
  onStartFree,
  onSignIn,
  onOpenDemo,
}) => {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState('');

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (!contactName.trim() || !contactEmail.trim() || contactMessage.trim().length < 5) {
      setContactError('Please enter your name, email, and a short message.');
      return;
    }
    setContactSending(true);
    try {
      await submitSupportRequest({
        name: contactName,
        email: contactEmail,
        category: 'contact',
        message: contactMessage,
      });
      setContactSent(true);
      setContactName('');
      setContactEmail('');
      setContactMessage('');
    } catch {
      setContactError('Could not send your message right now. Please try again.');
    } finally {
      setContactSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {announcementBanner && (
        <div className="bg-blue-600 text-white text-xs font-medium text-center py-2 px-4">
          {announcementBanner}
        </div>
      )}

      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-[#0B162C]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            PAYPILOT
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faq" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
            <button
              type="button"
              onClick={onSignIn}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onStartFree}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Start Free
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden w-10 h-10 rounded-lg text-slate-300 hover:bg-white/10 flex items-center justify-center"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0B162C] px-4 py-4 space-y-2">
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-slate-200"
            >
              How it works
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-slate-200"
            >
              Features
            </a>
            <a
              href="#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-slate-200"
            >
              Pricing
            </a>
            <a
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-slate-200"
            >
              FAQ
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignIn();
              }}
              className="block w-full text-left py-2.5 text-sm font-semibold text-blue-400"
            >
              Sign in to existing account
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="bg-[#0B162C] text-white pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-400">
                Get paid. Stop chasing.
              </p>
              <h1 className="mt-3 font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-balance">
                Stop chasing payments. Start getting paid.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Create professional invoices, track outstanding payments and remind customers before unpaid bills become a problem.
              </p>
              <p className="mt-3 text-sm text-slate-400">
                Know exactly who owes you money, how much they owe, and when to follow up.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onStartFree}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors min-h-[48px] whitespace-nowrap"
                >
                  Create Your First Invoice
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#pricing"
                  className="inline-flex items-center justify-center px-5 py-3.5 rounded-xl border border-white/20 text-white text-sm font-semibold hover:bg-white/10 transition-colors min-h-[48px] whitespace-nowrap"
                >
                  View Pricing
                </a>
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex items-center justify-center px-4 py-3.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-colors min-h-[48px] whitespace-nowrap"
                >
                  Try Interactive Preview
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                <span>No credit card required</span>
                <span aria-hidden="true">·</span>
                <span>M-Pesa, bank &amp; cash tracking</span>
                <span aria-hidden="true">·</span>
                <span>Built for mobile &amp; desktop</span>
                <PWAInstallButton variant="dark" />
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-white/10 bg-slate-900">
                <img
                  src="/src/assets/images/hero_paypilot_studio_1796562375025.jpg"
                  alt="Independent business owner reviewing invoices and payments on laptop and phone"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B162C]/90 via-[#0B162C]/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md text-slate-900 rounded-xl p-4 border border-slate-200 shadow-lg">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Payment Chaser · Sample Preview</p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">INV-0105 · Savanna Roast Coffee</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-red-600">6 days overdue</p>
                      <p className="text-base font-bold font-mono tabular-nums text-slate-900">KSh 25,000.00</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Audience Strip */}
      <section className="border-b border-slate-200 bg-slate-50 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-slate-500 mb-2">
            Built for independent professionals and service businesses worldwide
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-700 font-medium">
            {TARGET_PROFESSIONS.map((prof, idx) => (
              <React.Fragment key={prof}>
                <span>{prof}</span>
                {idx < TARGET_PROFESSIONS.length - 1 && (
                  <span className="text-slate-300" aria-hidden="true">·</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 sm:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
              From completed work to settled payment in three steps.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              No cluttered accounting jargon. Send the bill, record deposits as they arrive, and follow up cleanly.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="border-t-2 border-slate-900 pt-5">
              <p className="text-xs font-mono font-semibold text-blue-600">01.</p>
              <h3 className="mt-2 text-lg font-bold text-slate-900">Create and share an invoice</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Auto-numbered invoices with line items, optional discounts, configurable tax, and your M-Pesa or bank instructions. Print, save PDF, or share a clean link.
              </p>
            </div>
            <div className="border-t-2 border-slate-900 pt-5">
              <p className="text-xs font-mono font-semibold text-blue-600">02.</p>
              <h3 className="mt-2 text-lg font-bold text-slate-900">Track partial and full payments</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Log deposits received via M-Pesa, bank transfer, cash, card, or PayPal. PAYPILOT calculates exact remaining balances and keeps a complete payment ledger.
              </p>
            </div>
            <div className="border-t-2 border-slate-900 pt-5">
              <p className="text-xs font-mono font-semibold text-blue-600">03.</p>
              <h3 className="mt-2 text-lg font-bold text-slate-900">Follow up via WhatsApp</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Open Payment Chaser to spot bills due today or overdue. Generate a polite reminder in one tap, review it, and open WhatsApp ready to send.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Real Interface Preview & Capabilities */}
      <section id="features" className="py-16 sm:py-24 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
                <img
                  src="/src/assets/images/showcase_artisan_service_1796562375970.jpg"
                  alt="Service business owner confirming incoming payment on mobile phone"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="p-5 border-t border-slate-100">
                  <p className="text-xs font-semibold text-emerald-700">Payment Chaser · WhatsApp Ready</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    Friendly, Due Today, Overdue, Final Notice &amp; Thank-You templates
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <h2 className="font-display text-3xl font-bold text-slate-900 tracking-tight text-balance">
                Everything needed to stop awkward payment follow-ups.
              </h2>
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl p-5 border border-slate-200">
                  <FileText className="w-5 h-5 text-blue-600" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">Fast Mobile Invoice Builder</h3>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Add items, duplicate past bills, save drafts, and download clean printable PDFs from your phone.
                  </p>
                </div>
                <div className="bg-white rounded-xl p-5 border border-slate-200">
                  <MessageCircle className="w-5 h-5 text-emerald-600" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">Payment Chaser Desk</h3>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Sorted by days overdue and amount owed so you always know which customer to message first.
                  </p>
                </div>
                <div className="bg-white rounded-xl p-5 border border-slate-200">
                  <ShieldCheck className="w-5 h-5 text-orange-600" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">Customer Balance Directory</h3>
                  <p className="mt-1.5 text-sm text-slate-600">
                    See total billed, total paid, last payment date, and complete invoice history per client.
                  </p>
                </div>
                <div className="bg-white rounded-xl p-5 border border-slate-200">
                  <Check className="w-5 h-5 text-blue-600" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">Plain-Language Reports</h3>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Monthly billed vs. collected, collection rate, overdue totals, and top customers without accounting jargon.
                  </p>
                </div>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
                >
                  Open interactive workspace preview
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-16 sm:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                Simple, transparent pricing
              </h2>
              <p className="mt-2 text-base text-slate-600">
                Start free and upgrade only when your business needs unlimited volume or multiple brands.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 self-start">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  billingCycle === 'monthly'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  billingCycle === 'annual'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Annual (2 months free)
              </button>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const price =
                billingCycle === 'monthly' ? plan.monthlyPriceKes : plan.annualPriceKes;
              const isHighlighted = plan.id === 'solo';
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between border ${
                    isHighlighted
                      ? 'bg-[#0B162C] text-white border-[#0B162C]'
                      : 'bg-white text-slate-900 border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-lg font-bold">{plan.name}</h3>
                      <span
                        className={`text-xs font-medium ${
                          isHighlighted ? 'text-blue-300' : 'text-slate-500'
                        }`}
                      >
                        {plan.invoiceLimitMonthly === -1
                          ? 'Unlimited invoices'
                          : `${plan.invoiceLimitMonthly} invoices/mo`}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-sm ${
                        isHighlighted ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {plan.audience}
                    </p>
                    <div className="mt-6 flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold font-mono tabular-nums">
                        {formatMoney(price, 'KES')}
                      </span>
                      <span
                        className={`text-xs ${
                          isHighlighted ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        /{billingCycle === 'monthly' ? 'month' : 'year'}
                      </span>
                    </div>
                    <ul className="mt-6 space-y-3 text-sm">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isHighlighted ? 'text-emerald-400' : 'text-emerald-600'
                            }`}
                          />
                          <span className={isHighlighted ? 'text-slate-200' : 'text-slate-700'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={onStartFree}
                    className={`mt-8 w-full py-3 rounded-xl text-sm font-semibold transition-colors min-h-[44px] ${
                      isHighlighted
                        ? 'bg-blue-600 text-white hover:bg-blue-500'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {plan.monthlyPriceKes === 0 ? 'Start Free' : `Get started with ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ + Contact */}
      <section id="faq" className="py-16 sm:py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Frequently asked questions
            </h2>
            <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
              {FAQS.map((item, index) => {
                const isOpen = openFaq === index;
                return (
                  <div key={item.q} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      className="w-full flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-slate-900 min-h-[44px]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-slate-900">
                Questions or feedback?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Send a message directly to the PAYPILOT team.
              </p>

              {contactSent ? (
                <div className="mt-6 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">
                  Thank you for reaching out. Your message has been recorded and we will reply by email.
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
                  {contactError && (
                    <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                      {contactError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Your name
                      </label>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Jane Doe"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="jane@example.com"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Message
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="How can PAYPILOT help your business?"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={contactSending}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors min-h-[44px] disabled:opacity-60"
                  >
                    {contactSending ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0B162C] text-slate-400 py-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-display font-bold text-white">PAYPILOT</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Get paid. Stop chasing.</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-white transition-colors"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="hover:text-white transition-colors"
            >
              Sign in
            </button>
          </div>
        </div>
      </footer>

      {legalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="max-w-lg w-full bg-white rounded-2xl p-6 sm:p-8 shadow-2xl border border-slate-200 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {legalDoc === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-slate-600 leading-relaxed">
              {legalDoc === 'privacy' ? (
                <>
                  <p>
                    PAYPILOT isolates every user&apos;s business profile, customer directory, invoices, and payment history inside their own authenticated workspace.
                  </p>
                  <p>
                    Shareable invoice links exclude customer email addresses, phone numbers, and street addresses so private customer contact details are never exposed publicly.
                  </p>
                  <p>
                    PAYPILOT never stores credit card numbers. Payment records only store the payment method, amount, date, and optional transaction reference you enter.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    You retain full ownership of all invoices, customer data, and payment records created in your PAYPILOT workspace.
                  </p>
                  <p>
                    Paid plans are only activated once verified. Your existing invoices and payment records remain accessible even if you downgrade or cancel.
                  </p>
                  <p>
                    WhatsApp reminders are always reviewed and sent directly by you via your own WhatsApp client.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
