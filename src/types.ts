export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'unpaid'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'cancelled';

export type PaymentMethod =
  | 'mpesa'
  | 'bank_transfer'
  | 'cash'
  | 'card'
  | 'paypal'
  | 'other';

export type ReminderStyle =
  | 'friendly'
  | 'due_today'
  | 'overdue'
  | 'final'
  | 'thank_you';

export type PlanId = 'free' | 'solo' | 'business';

export type BillingCycle = 'monthly' | 'annual';

export type AppView =
  | 'dashboard'
  | 'chaser'
  | 'invoices'
  | 'customers'
  | 'reports'
  | 'billing'
  | 'settings'
  | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  activeBusinessId?: string;
  referralCode?: string;
  referredBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Business {
  id: string;
  ownerId: string;
  businessName: string;
  displayName: string;
  country: string;
  currency: string;
  email: string;
  phone?: string;
  businessType: string;
  logoUrl?: string;
  paymentInstructions?: string;
  defaultTaxRate: number;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  businessId: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  archived: boolean;
  totalInvoiced: number;
  totalPaid: number;
  outstandingBalance: number;
  lastPaymentDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  businessId: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  items: InvoiceItem[];
  subtotal: number;
  discountType: 'fixed' | 'percent';
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
  notes?: string;
  paymentInstructions?: string;
  shareToken: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SharedInvoice {
  ownerId: string;
  invoiceId: string;
  businessName: string;
  logoUrl?: string;
  customerLabel: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  items: InvoiceItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
  notes?: string;
  paymentInstructions?: string;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  ownerId: string;
  businessId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  currency: string;
  paymentDate: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  createdAt?: unknown;
}

export interface PaymentReminder {
  id: string;
  ownerId: string;
  businessId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  style: ReminderStyle;
  channel: 'whatsapp' | 'copy';
  message: string;
  markedSent: boolean;
  sentAt?: string;
  createdAt?: unknown;
}

export interface PlanFeatureConfig {
  id: PlanId;
  name: string;
  audience: string;
  monthlyPriceKes: number;
  annualPriceKes: number;
  invoiceLimitMonthly: number; // -1 for unlimited
  customerLimit: number; // -1 for unlimited
  businessProfileLimit: number;
  features: string[];
}

export interface SubscriptionConfig {
  plans: PlanFeatureConfig[];
  announcementBanner?: string;
  promoCode?: string;
  promoDescription?: string;
  updatedAt?: unknown;
}

export interface Subscription {
  id: string;
  ownerId: string;
  planId: PlanId;
  requestedPlanId?: PlanId;
  billingCycle: BillingCycle;
  status: 'active' | 'pending_payment' | 'cancelled';
  paymentReference?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportRequest {
  id: string;
  ownerId?: string;
  name: string;
  email: string;
  category: 'support' | 'feedback' | 'billing' | 'contact';
  message: string;
  status: 'open' | 'resolved';
  createdAt?: unknown;
}

export interface Referral {
  id: string;
  referrerUid: string;
  referredUid: string;
  referredEmail?: string;
  status: 'registered' | 'active';
  createdAt?: unknown;
}

export interface AuditEvent {
  id: string;
  ownerId: string;
  businessId?: string;
  action: string;
  summary: string;
  createdAt?: unknown;
}
