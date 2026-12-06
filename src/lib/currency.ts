import { Invoice, InvoiceItem, InvoiceStatus, PaymentMethod, PlanFeatureConfig, ReminderStyle } from '../types';

export interface CurrencyOption {
  code: string;
  symbol: string;
  name: string;
  locale: string;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', locale: 'en-KE' },
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', locale: 'en-NG' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', locale: 'en-ZA' },
  { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi', locale: 'en-GH' },
  { code: 'UGX', symbol: 'USh', name: 'Ugandan Shilling', locale: 'en-UG' },
  { code: 'TZS', symbol: 'TSh', name: 'Tanzanian Shilling', locale: 'en-TZ' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', locale: 'en-CA' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU' },
];

export const COUNTRIES: string[] = [
  'Kenya',
  'United States',
  'United Kingdom',
  'Nigeria',
  'South Africa',
  'Ghana',
  'Uganda',
  'Tanzania',
  'Canada',
  'Australia',
  'Germany',
  'India',
  'Other',
];

export const BUSINESS_TYPES: string[] = [
  'Freelancer / Independent',
  'Graphic Designer',
  'Web Developer',
  'Photographer / Videographer',
  'Tutor / Educator',
  'Consultant',
  'Mechanic / Auto Service',
  'Cleaner / Home Services',
  'Contractor / Trades',
  'Salon & Beauty Professional',
  'Small Agency',
  'Other Service Business',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  mpesa: 'M-Pesa',
  bank_transfer: 'Bank Transfer',
  cash: 'Cash',
  card: 'Card',
  paypal: 'PayPal',
  other: 'Other',
};

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  unpaid: 'Unpaid',
  partially_paid: 'Partially Paid',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
};

export const DEFAULT_PLANS: PlanFeatureConfig[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For solo starters sending initial bills',
    monthlyPriceKes: 0,
    annualPriceKes: 0,
    invoiceLimitMonthly: 5,
    customerLimit: 10,
    businessProfileLimit: 1,
    features: [
      'Up to 5 invoices per month',
      'Up to 10 customers',
      'Basic payment tracking',
      'Standard invoice layout',
      'Manual WhatsApp reminders',
      'Core financial dashboard',
    ],
  },
  {
    id: 'solo',
    name: 'Solo',
    audience: 'For active freelancers and service pros',
    monthlyPriceKes: 299,
    annualPriceKes: 2990,
    invoiceLimitMonthly: -1,
    customerLimit: -1,
    businessProfileLimit: 1,
    features: [
      'Unlimited monthly invoices',
      'Unlimited customer records',
      'Payment Chaser follow-up desk',
      'Partial payment tracking & history',
      'Business performance reports',
      'Reminder history log',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For growing studios and multi-brand teams',
    monthlyPriceKes: 699,
    annualPriceKes: 6990,
    invoiceLimitMonthly: -1,
    customerLimit: -1,
    businessProfileLimit: 5,
    features: [
      'Everything in Solo',
      'Multiple invoice branding profiles',
      'Custom logo on shared invoices',
      'Customer balance statements',
      'Exportable CSV & print reports',
      'Priority support requests',
    ],
  },
];

export function formatMoney(amount: number, currencyCode = 'KES'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const opt = CURRENCIES.find((c) => c.code === currencyCode);
  const symbol = opt ? opt.symbol : currencyCode;
  const decimals = currencyCode === 'UGX' || currencyCode === 'TZS' ? 0 : 2;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safeAmount);
  return `${symbol} ${formatted}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function computeEffectiveStatus(invoice: Pick<Invoice, 'status' | 'dueDate' | 'balanceDue' | 'amountPaid' | 'total'>): InvoiceStatus {
  if (invoice.status === 'cancelled') return 'cancelled';
  if (invoice.status === 'draft') return 'draft';
  if (invoice.balanceDue <= 0.009 && invoice.total > 0) return 'paid';
  const today = todayIso();
  if (invoice.dueDate < today && invoice.balanceDue > 0) {
    return 'overdue';
  }
  if (invoice.amountPaid > 0 && invoice.balanceDue > 0) {
    return 'partially_paid';
  }
  return invoice.status === 'sent' ? 'sent' : 'unpaid';
}

export function calculateInvoiceTotals(
  items: InvoiceItem[],
  discountType: 'fixed' | 'percent',
  discountValue: number,
  taxRate: number,
  amountPaid = 0
) {
  const cleanItems = items.map((item) => {
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    return {
      ...item,
      quantity,
      unitPrice,
      total: Number((quantity * unitPrice).toFixed(2)),
    };
  });

  const subtotal = Number(cleanItems.reduce((sum, i) => sum + i.total, 0).toFixed(2));
  const rawDiscount = Math.max(0, Number(discountValue) || 0);
  const discountAmount = Number(
    (discountType === 'percent'
      ? Math.min(subtotal, subtotal * (Math.min(100, rawDiscount) / 100))
      : Math.min(subtotal, rawDiscount)
    ).toFixed(2)
  );
  const taxableBase = Math.max(0, subtotal - discountAmount);
  const safeTaxRate = Math.max(0, Math.min(100, Number(taxRate) || 0));
  const taxAmount = Number((taxableBase * (safeTaxRate / 100)).toFixed(2));
  const total = Number((taxableBase + taxAmount).toFixed(2));
  const safePaid = Math.max(0, Number(amountPaid) || 0);
  const balanceDue = Number(Math.max(0, total - safePaid).toFixed(2));

  return {
    items: cleanItems,
    subtotal,
    discountAmount,
    taxAmount,
    total,
    balanceDue,
  };
}

export function buildReminderMessage(params: {
  style: ReminderStyle;
  customerName: string;
  invoiceNumber: string;
  outstandingAmount: number;
  currency: string;
  dueDate: string;
  businessName: string;
  paymentInstructions?: string;
  shareUrl?: string;
}): string {
  const {
    style,
    customerName,
    invoiceNumber,
    outstandingAmount,
    currency,
    dueDate,
    businessName,
    paymentInstructions,
    shareUrl,
  } = params;

  const formattedAmount = formatMoney(outstandingAmount, currency);
  const instructionsBlock = paymentInstructions?.trim()
    ? `\n\nPayment details:\n${paymentInstructions.trim()}`
    : '';
  const linkBlock = shareUrl ? `\n\nView invoice: ${shareUrl}` : '';

  switch (style) {
    case 'friendly':
      return `Hi ${customerName},\n\nHope your week is going well. This is a quick reminder regarding invoice ${invoiceNumber} from ${businessName} for ${formattedAmount}, due on ${dueDate}.${instructionsBlock}${linkBlock}\n\nThank you for your business!`;
    case 'due_today':
      return `Hello ${customerName},\n\nFriendly note that invoice ${invoiceNumber} from ${businessName} for ${formattedAmount} is due today (${dueDate}). Please let us know once payment has been sent.${instructionsBlock}${linkBlock}\n\nBest regards,\n${businessName}`;
    case 'overdue':
      return `Hello ${customerName},\n\nOur records show invoice ${invoiceNumber} from ${businessName} for ${formattedAmount} (due ${dueDate}) is now overdue. Kindly arrange settlement at your earliest convenience or reply if you need an updated receipt.${instructionsBlock}${linkBlock}\n\nThank you,\n${businessName}`;
    case 'final':
      return `Dear ${customerName},\n\nThis is a final polite follow-up regarding overdue invoice ${invoiceNumber} from ${businessName}. The outstanding balance is ${formattedAmount}, originally due on ${dueDate}. Please clear this balance or get in touch today so we can update your account.${instructionsBlock}${linkBlock}\n\nSincerely,\n${businessName}`;
    case 'thank_you':
      return `Hi ${customerName},\n\nThank you! We confirm receipt of your payment for invoice ${invoiceNumber} from ${businessName}. We truly appreciate working with you and look forward to helping again soon.${linkBlock}`;
  }
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message);
  if (digits.length >= 7) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
