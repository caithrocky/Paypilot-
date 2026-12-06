import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  BellRing,
  CreditCard,
  FilePlus2,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BillingView } from './components/BillingView';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
import { InvoiceBuilderModal } from './components/InvoiceBuilderModal';
import { InvoiceDetailModal } from './components/InvoiceDetailModal';
import { InvoicesView } from './components/InvoicesView';
import { LandingPage } from './components/LandingPage';
import { OnboardingModal } from './components/OnboardingModal';
import { OwnerAdminView } from './components/OwnerAdminView';
import { PaymentChaserView } from './components/PaymentChaserView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstall';
import { PublicInvoiceView } from './components/PublicInvoiceView';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { WhatsAppReminderModal } from './components/WhatsAppReminderModal';
import { computeEffectiveStatus, DEFAULT_PLANS, todayIso } from './lib/currency';
import {
  DEMO_BUSINESS,
  DEMO_CUSTOMERS,
  DEMO_INVOICES,
  DEMO_PAYMENTS,
  DEMO_REMINDERS,
} from './lib/demoData';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_ADMIN_EMAIL,
  testConnection,
} from './lib/firebase';
import {
  ensureUserProfile,
  getSubscriptionConfig,
  getUserBusinesses,
} from './lib/firestoreService';
import {
  AppView,
  Business,
  Customer,
  Invoice,
  Payment,
  PaymentReminder,
  Subscription,
  SubscriptionConfig,
  UserProfile,
} from './types';

export default function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialShareToken = urlParams.get('invoice');
  const referralParam = urlParams.get('ref');

  const [shareToken, setShareToken] = useState<string | null>(initialShareToken);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [addingBusiness, setAddingBusiness] = useState(false);

  const [isDemo, setIsDemo] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signup');

  const [subscriptionConfig, setSubscriptionConfig] = useState<SubscriptionConfig>({
    plans: DEFAULT_PLANS,
    announcementBanner: '',
  });
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  // Live Workspace Data
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);

  // Demo Data State
  const [demoBusiness, setDemoBusiness] = useState<Business>(DEMO_BUSINESS);
  const [demoCustomers, setDemoCustomers] = useState<Customer[]>(DEMO_CUSTOMERS);
  const [demoInvoices, setDemoInvoices] = useState<Invoice[]>(DEMO_INVOICES);
  const [demoPayments, setDemoPayments] = useState<Payment[]>(DEMO_PAYMENTS);
  const [demoReminders, setDemoReminders] = useState<PaymentReminder[]>(DEMO_REMINDERS);

  // Navigation & Modals
  const [view, setView] = useState<AppView>('dashboard');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<Invoice | null>(null);
  const [preselectedCustomer, setPreselectedCustomer] = useState<Customer | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);
  const [reminderInvoice, setReminderInvoice] = useState<Invoice | null>(null);
  const [toast, setToast] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  // Capture referral param cleanly
  useEffect(() => {
    if (referralParam && /^[a-zA-Z0-9_\-]+$/.test(referralParam)) {
      try {
        sessionStorage.setItem('paypilot_ref', referralParam);
      } catch {
        // ignore
      }
    }
  }, [referralParam]);

  // Startup connection check & public subscription config
  useEffect(() => {
    testConnection();
    getSubscriptionConfig().then(setSubscriptionConfig).catch(() => {});
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setBusinesses([]);
        setActiveBusiness(null);
        setCustomers([]);
        setInvoices([]);
        setPayments([]);
        setReminders([]);
        setSubscription(null);
        setAuthReady(true);
        return;
      }

      if (!firebaseUser.emailVerified) {
        setAuthReady(true);
        return;
      }

      setLoadingWorkspace(true);
      try {
        let savedRef: string | undefined;
        try {
          savedRef = sessionStorage.getItem('paypilot_ref') || undefined;
        } catch {
          // ignore
        }
        const profile = await ensureUserProfile(
          firebaseUser.uid,
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'PAYPILOT User',
          firebaseUser.email || '',
          savedRef
        );
        setUserProfile(profile);

        const bizList = await getUserBusinesses(firebaseUser.uid);
        setBusinesses(bizList);
        const preferred =
          bizList.find((b) => b.id === profile.activeBusinessId) || bizList[0] || null;
        setActiveBusiness(preferred);
        setIsDemo(false);
      } finally {
        setLoadingWorkspace(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Subscribe to workspace collections when authReady & activeBusiness exist
  const uid = user?.uid || '';
  const businessId = activeBusiness?.id || '';
  const isVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !isVerified || !businessId) return;

    const custQ = query(
      collection(db, 'customers'),
      where('ownerId', '==', uid),
      where('businessId', '==', businessId),
      limit(150)
    );
    const invQ = query(
      collection(db, 'invoices'),
      where('ownerId', '==', uid),
      where('businessId', '==', businessId),
      limit(150)
    );
    const payQ = query(
      collection(db, 'payments'),
      where('ownerId', '==', uid),
      where('businessId', '==', businessId),
      limit(150)
    );
    const remQ = query(
      collection(db, 'reminders'),
      where('ownerId', '==', uid),
      where('businessId', '==', businessId),
      limit(100)
    );

    const unsubCust = onSnapshot(
      custQ,
      (snap) => setCustomers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Customer))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
    );
    const unsubInv = onSnapshot(
      invQ,
      (snap) => setInvoices(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Invoice))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
    );
    const unsubPay = onSnapshot(
      payQ,
      (snap) => setPayments(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Payment))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
    );
    const unsubRem = onSnapshot(
      remQ,
      (snap) => setReminders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentReminder))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'reminders')
    );
    const unsubSub = onSnapshot(
      doc(db, 'subscriptions', `sub_${uid}`),
      (snap) => {
        if (snap.exists()) {
          setSubscription({ id: snap.id, ...snap.data() } as Subscription);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `subscriptions/sub_${uid}`)
    );

    return () => {
      unsubCust();
      unsubInv();
      unsubPay();
      unsubRem();
      unsubSub();
    };
  }, [authReady, uid, isVerified, businessId]);

  const currentBusiness = isDemo ? demoBusiness : activeBusiness;
  const currentCustomers = isDemo ? demoCustomers : customers;
  const currentInvoices = isDemo ? demoInvoices : invoices;
  const currentPayments = isDemo ? demoPayments : payments;
  const currentReminders = isDemo ? demoReminders : reminders;

  const isOwnerAdmin =
    !isDemo && Boolean(user?.emailVerified && user.email === OWNER_ADMIN_EMAIL);

  const currentPlanId = subscription?.planId || 'free';
  const currentPlan =
    subscriptionConfig.plans.find((p) => p.id === currentPlanId) || subscriptionConfig.plans[0];

  const thisMonthPrefix = todayIso().slice(0, 7);
  const monthlyInvoiceCount = useMemo(
    () =>
      currentInvoices.filter(
        (i) => i.issueDate.startsWith(thisMonthPrefix) && i.status !== 'cancelled'
      ).length,
    [currentInvoices, thisMonthPrefix]
  );

  const overdueCount = useMemo(
    () =>
      currentInvoices.filter(
        (i) => i.status !== 'draft' && i.status !== 'cancelled' && computeEffectiveStatus(i) === 'overdue'
      ).length,
    [currentInvoices]
  );

  // Sync live previewInvoice when Firestore updates
  const livePreviewInvoice = useMemo(() => {
    if (!previewInvoice) return null;
    return currentInvoices.find((i) => i.id === previewInvoice.id) || previewInvoice;
  }, [previewInvoice, currentInvoices]);

  // Public shared invoice view
  if (shareToken) {
    return (
      <PublicInvoiceView
        shareToken={shareToken}
        onExit={() => {
          setShareToken(null);
          window.history.replaceState({}, '', '/');
        }}
      />
    );
  }

  if (!authReady || loadingWorkspace) {
    return (
      <div className="min-h-screen bg-[#0B162C] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-white text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
          Loading PAYPILOT...
        </div>
      </div>
    );
  }

  // Email verification gate for Email/Password signups
  if (user && !user.emailVerified && !isDemo) {
    return (
      <div className="min-h-screen bg-[#0B162C] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 sm:p-8 shadow-2xl">
          <h1 className="text-xl font-bold text-slate-900">Verify your email to continue</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            We sent a verification link to <strong>{user.email}</strong>. Please open that link so your private business workspace can be secured.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 min-h-[44px]"
            >
              I verified my email — Refresh
            </button>
            <button
              type="button"
              onClick={async () => {
                await sendEmailVerification(user);
                showToast('Verification email resent.');
              }}
              className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 min-h-[44px]"
            >
              Resend verification email
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Onboarding or adding second business profile
  if ((user && user.emailVerified && businesses.length === 0 && !isDemo) || addingBusiness) {
    return (
      <OnboardingModal
        uid={user!.uid}
        defaultDisplayName={user!.displayName || user!.email?.split('@')[0] || ''}
        defaultEmail={user!.email || ''}
        onComplete={(created) => {
          setBusinesses((prev) => [...prev, created]);
          setActiveBusiness(created);
          setAddingBusiness(false);
          setView('dashboard');
          showToast(`Workspace "${created.businessName}" is ready.`);
        }}
        onCancel={addingBusiness ? () => setAddingBusiness(false) : undefined}
      />
    );
  }

  // Public Landing Page when signed out and not in Demo mode
  if (!user && !isDemo) {
    return (
      <>
        <LandingPage
          plans={subscriptionConfig.plans}
          announcementBanner={subscriptionConfig.announcementBanner}
          onStartFree={() => {
            setAuthModalMode('signup');
            setAuthModalOpen(true);
          }}
          onSignIn={() => {
            setAuthModalMode('signin');
            setAuthModalOpen(true);
          }}
          onOpenDemo={() => {
            setIsDemo(true);
            setView('dashboard');
          }}
        />
        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => setAuthModalOpen(false)}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (!currentBusiness) return null;

  const openCreateInvoice = (cust?: Customer) => {
    if (!isDemo && currentPlan.invoiceLimitMonthly > 0 && monthlyInvoiceCount >= currentPlan.invoiceLimitMonthly) {
      showToast(`Free plan monthly limit (${currentPlan.invoiceLimitMonthly} invoices) reached.`);
      setView('billing');
      return;
    }
    setEditingInvoice(null);
    setDuplicateSource(null);
    setPreselectedCustomer(cust || null);
    setBuilderOpen(true);
  };

  const navItems: Array<{ id: AppView; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'chaser',
      label: 'Payment Chaser',
      icon: <BellRing className="w-4 h-4" />,
      badge: overdueCount > 0 ? overdueCount : undefined,
    },
    { id: 'invoices', label: 'Invoices', icon: <FileText className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'billing', label: 'Subscription', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  if (isOwnerAdmin) {
    navItems.push({
      id: 'admin',
      label: 'Owner Console',
      icon: <ShieldCheck className="w-4 h-4" />,
    });
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B162C] text-white border-r border-white/10">
        <div className="h-16 px-6 flex items-center justify-between border-b border-white/10">
          <span className="font-display text-lg font-extrabold tracking-tight">PAYPILOT</span>
        </div>

        <div className="px-4 py-4 border-b border-white/10">
          <p className="text-[11px] font-medium text-slate-400">Active workspace</p>
          <p className="text-sm font-bold text-white truncate mt-0.5">{currentBusiness.businessName}</p>
          <p className="text-xs text-slate-400 truncate">
            {currentBusiness.currency} · {currentPlan.name} plan
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[42px] ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="text-xs font-mono font-bold text-red-300">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <PWAInstallButton variant="dark" />
          {isDemo ? (
            <button
              type="button"
              onClick={() => {
                setIsDemo(false);
                setAuthModalMode('signup');
                setAuthModalOpen(true);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
            >
              Sign Up Free to Save
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white min-h-[40px]"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Mobile Top Bar */}
        <header className="no-print lg:hidden sticky top-0 z-30 h-14 bg-[#0B162C] text-white px-4 flex items-center justify-between gap-4 border-b border-white/10">
          <span className="font-display text-base font-extrabold tracking-tight whitespace-nowrap">
            PAYPILOT
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateInvoice()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold min-h-[36px]"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Bill
            </button>
            <button
              type="button"
              onClick={() => setMobileMoreOpen(true)}
              aria-label="Open menu"
              className="w-10 h-10 rounded-lg text-slate-200 hover:bg-white/10 flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Demo Mode Notice */}
        {isDemo && (
          <div className="no-print bg-orange-600 text-white px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Preview Demo Mode:</strong> Exploring sample data. Sign in free to create real invoices and save customer records.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsDemo(false);
                  setAuthModalMode('signup');
                  setAuthModalOpen(true);
                }}
                className="px-3 py-1 rounded-lg bg-white text-slate-900 font-semibold"
              >
                Start Real Account
              </button>
              <button
                type="button"
                onClick={() => setIsDemo(false)}
                className="underline font-medium"
              >
                Exit Preview
              </button>
            </div>
          </div>
        )}

        {subscriptionConfig.announcementBanner && (
          <div className="no-print bg-blue-600 text-white text-xs font-medium px-4 py-2 text-center">
            {subscriptionConfig.announcementBanner}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {view === 'dashboard' && (
            <DashboardView
              business={currentBusiness}
              invoices={currentInvoices}
              customers={currentCustomers}
              payments={currentPayments}
              onCreateInvoice={() => openCreateInvoice()}
              onAddCustomer={() => setView('customers')}
              onOpenInvoice={(inv) => setPreviewInvoice(inv)}
              onRecordPayment={(inv) => setPaymentInvoice(inv)}
              onOpenReminder={(inv) => setReminderInvoice(inv)}
              onNavigate={(v) => setView(v)}
            />
          )}

          {view === 'chaser' && (
            <PaymentChaserView
              uid={uid}
              business={currentBusiness}
              invoices={currentInvoices}
              customers={currentCustomers}
              reminders={currentReminders}
              isDemo={isDemo}
              onOpenInvoice={(inv) => setPreviewInvoice(inv)}
              onRecordPayment={(inv) => setPaymentInvoice(inv)}
              onOpenReminder={(inv) => setReminderInvoice(inv)}
              onDemoReminderLogged={(rem) => setDemoReminders((p) => [rem, ...p])}
            />
          )}

          {view === 'invoices' && (
            <InvoicesView
              uid={uid}
              business={currentBusiness}
              invoices={currentInvoices}
              isDemo={isDemo}
              monthlyInvoiceCount={monthlyInvoiceCount}
              monthlyLimit={currentPlan.invoiceLimitMonthly}
              onCreateInvoice={() => openCreateInvoice()}
              onOpenInvoice={(inv) => setPreviewInvoice(inv)}
              onDuplicateInvoice={(inv) => {
                setEditingInvoice(null);
                setDuplicateSource(inv);
                setBuilderOpen(true);
              }}
              onRecordPayment={(inv) => setPaymentInvoice(inv)}
              onOpenReminder={(inv) => setReminderInvoice(inv)}
              onDemoDelete={(id) => setDemoInvoices((p) => p.filter((i) => i.id !== id))}
              onUpgradeClick={() => setView('billing')}
            />
          )}

          {view === 'customers' && (
            <CustomersView
              uid={uid}
              business={currentBusiness}
              customers={currentCustomers}
              invoices={currentInvoices}
              payments={currentPayments}
              isDemo={isDemo}
              customerLimit={currentPlan.customerLimit}
              onDemoMutation={(cust, isNew) => {
                setDemoCustomers((prev) =>
                  isNew ? [cust, ...prev] : prev.map((c) => (c.id === cust.id ? cust : c))
                );
              }}
              onCreateInvoiceForCustomer={(cust) => openCreateInvoice(cust)}
              onOpenInvoice={(inv) => setPreviewInvoice(inv)}
              onUpgradeClick={() => setView('billing')}
            />
          )}

          {view === 'reports' && (
            <ReportsView
              business={currentBusiness}
              invoices={currentInvoices}
              customers={currentCustomers}
              payments={currentPayments}
              canExport={isDemo || currentPlanId === 'business'}
              onUpgradeClick={() => setView('billing')}
            />
          )}

          {view === 'billing' && (
            <BillingView
              uid={uid}
              userEmail={user?.email || ''}
              userProfile={userProfile}
              subscription={subscription}
              subscriptionConfig={subscriptionConfig}
              monthlyInvoiceCount={monthlyInvoiceCount}
              activeCustomerCount={currentCustomers.filter((c) => !c.archived).length}
              isDemo={isDemo}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              uid={uid}
              business={currentBusiness}
              allBusinesses={isDemo ? [demoBusiness] : businesses}
              businessLimit={currentPlan.businessProfileLimit}
              isDemo={isDemo}
              onBusinessUpdated={(updated) => {
                if (isDemo) {
                  setDemoBusiness(updated);
                } else {
                  setActiveBusiness(updated);
                  setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
                }
                showToast('Business settings saved.');
              }}
              onAddBusinessProfile={() => setAddingBusiness(true)}
              onSwitchBusiness={(b) => {
                setActiveBusiness(b);
                setView('dashboard');
              }}
              onUpgradeClick={() => setView('billing')}
            />
          )}

          {view === 'admin' && isOwnerAdmin && (
            <OwnerAdminView
              subscriptionConfig={subscriptionConfig}
              onConfigSaved={(next) => {
                setSubscriptionConfig(next);
                showToast('Platform settings saved.');
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Navigation (Compact <= 15% viewport height) */}
      <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16 pb-safe">
        {[
          { id: 'dashboard' as const, label: 'Home', icon: <LayoutDashboard className="w-5 h-5" /> },
          { id: 'chaser' as const, label: 'Chaser', icon: <BellRing className="w-5 h-5" /> },
          { id: 'invoices' as const, label: 'Invoices', icon: <FileText className="w-5 h-5" /> },
          { id: 'customers' as const, label: 'Clients', icon: <Users className="w-5 h-5" /> },
        ].map((item) => {
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                active ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={`flex flex-col items-center justify-center min-h-[44px] ${
            ['reports', 'billing', 'settings', 'admin'].includes(view)
              ? 'text-blue-600'
              : 'text-slate-500'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end">
          <div className="w-full bg-white rounded-t-3xl p-6 space-y-2">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="font-bold text-slate-900">{currentBusiness.businessName}</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="w-9 h-9 rounded-lg text-slate-500 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {[
              { id: 'reports' as const, label: 'Business Reports' },
              { id: 'billing' as const, label: 'Subscription & Referrals' },
              { id: 'settings' as const, label: 'Business Settings' },
              ...(isOwnerAdmin ? [{ id: 'admin' as const, label: 'Owner Console' }] : []),
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileMoreOpen(false);
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[44px]"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 flex items-center justify-between gap-3">
              <PWAInstallButton variant="light" />
              {isDemo ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setIsDemo(false);
                    setAuthModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                >
                  Sign Up Free
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {builderOpen && (
        <InvoiceBuilderModal
          uid={uid}
          business={currentBusiness}
          customers={currentCustomers}
          editingInvoice={editingInvoice}
          duplicateSource={duplicateSource}
          preselectedCustomer={preselectedCustomer}
          isDemo={isDemo}
          onClose={() => {
            setBuilderOpen(false);
            setEditingInvoice(null);
            setDuplicateSource(null);
            setPreselectedCustomer(null);
          }}
          onDemoCustomerCreated={(cust) => setDemoCustomers((p) => [cust, ...p])}
          onSaved={(saved) => {
            if (isDemo) {
              setDemoInvoices((prev) => {
                const exists = prev.some((i) => i.id === saved.id);
                return exists ? prev.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...prev];
              });
              setDemoBusiness((b) => ({ ...b, nextInvoiceNumber: b.nextInvoiceNumber + 1 }));
            } else {
              setActiveBusiness((b) => (b ? { ...b, nextInvoiceNumber: b.nextInvoiceNumber + 1 } : b));
            }
            setBuilderOpen(false);
            setEditingInvoice(null);
            setDuplicateSource(null);
            setPreviewInvoice(saved);
            showToast(`Invoice ${saved.invoiceNumber} saved.`);
          }}
        />
      )}

      {livePreviewInvoice && (
        <InvoiceDetailModal
          uid={uid}
          business={currentBusiness}
          invoice={livePreviewInvoice}
          payments={currentPayments}
          isDemo={isDemo}
          onClose={() => setPreviewInvoice(null)}
          onEdit={(inv) => {
            setPreviewInvoice(null);
            setEditingInvoice(inv);
            setDuplicateSource(null);
            setBuilderOpen(true);
          }}
          onDuplicate={(inv) => {
            setPreviewInvoice(null);
            setEditingInvoice(null);
            setDuplicateSource(inv);
            setBuilderOpen(true);
          }}
          onRecordPayment={(inv) => setPaymentInvoice(inv)}
          onOpenReminder={(inv) => setReminderInvoice(inv)}
          onDemoStatusChange={(id, status) =>
            setDemoInvoices((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)))
          }
        />
      )}

      {paymentInvoice && (
        <RecordPaymentModal
          uid={uid}
          business={currentBusiness}
          invoice={paymentInvoice}
          isDemo={isDemo}
          onClose={() => setPaymentInvoice(null)}
          onRecorded={(payment, newAmountPaid, newBalanceDue) => {
            if (isDemo) {
              setDemoPayments((p) => [payment, ...p]);
              setDemoInvoices((prev) =>
                prev.map((i) =>
                  i.id === paymentInvoice.id
                    ? {
                        ...i,
                        amountPaid: newAmountPaid,
                        balanceDue: newBalanceDue,
                        status: newBalanceDue <= 0.009 ? 'paid' : 'partially_paid',
                      }
                    : i
                )
              );
              setDemoCustomers((prev) =>
                prev.map((c) =>
                  c.id === paymentInvoice.customerId
                    ? {
                        ...c,
                        totalPaid: c.totalPaid + payment.amount,
                        outstandingBalance: Math.max(0, c.outstandingBalance - payment.amount),
                        lastPaymentDate: payment.paymentDate,
                      }
                    : c
                )
              );
            }
            setPaymentInvoice(null);
            showToast(`Payment recorded on ${payment.invoiceNumber}.`);
          }}
        />
      )}

      {reminderInvoice && (
        <WhatsAppReminderModal
          uid={uid}
          business={currentBusiness}
          invoice={reminderInvoice}
          reminders={currentReminders}
          isDemo={isDemo}
          onClose={() => setReminderInvoice(null)}
          onDemoReminderLogged={(rem) => setDemoReminders((p) => [rem, ...p])}
        />
      )}

      {toast && (
        <div className="no-print fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 bg-[#0B162C] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl border border-white/10">
          {toast}
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => setAuthModalOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
