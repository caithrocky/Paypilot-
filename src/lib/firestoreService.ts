import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AuditEvent,
  BillingCycle,
  Business,
  Customer,
  Invoice,
  InvoiceStatus,
  Payment,
  PaymentReminder,
  PlanId,
  Referral,
  SharedInvoice,
  Subscription,
  SubscriptionConfig,
  SupportRequest,
  UserProfile,
} from '../types';
import { computeEffectiveStatus, DEFAULT_PLANS } from './currency';
import { db, handleFirestoreError, OperationType } from './firebase';

function makeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== '') {
      clean[k] = v;
    } else if (v === '' && (k === 'email' || k === 'ownerId')) {
      clean[k] = v;
    }
  }
  return clean as T;
}

export async function logAuditEvent(
  ownerId: string,
  action: string,
  summary: string,
  businessId?: string
): Promise<void> {
  const path = 'auditEvents';
  try {
    const id = makeId('evt');
    const payload: Record<string, unknown> = {
      ownerId,
      action: action.slice(0, 80),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    };
    if (businessId) payload.businessId = businessId;
    await setDoc(doc(db, path, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
  referredBy?: string
): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  let profile: UserProfile;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
    } else {
      const referralCode = `PP-${uid.slice(0, 6).toUpperCase()}`;
      profile = {
        uid,
        displayName: (displayName || 'PAYPILOT User').slice(0, 120),
        email: (email || '').slice(0, 200),
        referralCode,
        ...(referredBy ? { referredBy: referredBy.slice(0, 64) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, profile);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // Ensure initial free subscription record exists
  const subPath = `subscriptions/sub_${uid}`;
  try {
    const subRef = doc(db, 'subscriptions', `sub_${uid}`);
    const subSnap = await getDoc(subRef);
    if (!subSnap.exists()) {
      await setDoc(subRef, {
        ownerId: uid,
        planId: 'free',
        billingCycle: 'monthly',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subPath);
  }

  if (referredBy && referredBy !== uid && /^[a-zA-Z0-9_\-]+$/.test(referredBy)) {
    try {
      await setDoc(doc(db, 'referrals', makeId('ref')), {
        referrerUid: referredBy,
        referredUid: uid,
        referredEmail: (email || '').slice(0, 200),
        status: 'registered',
        createdAt: serverTimestamp(),
      });
    } catch {
      // Ignore invalid referral codes gracefully
    }
  }

  return profile;
}

export async function getUserBusinesses(uid: string): Promise<Business[]> {
  const path = 'businesses';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Business));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBusiness(
  uid: string,
  input: Omit<Business, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<Business> {
  const path = 'businesses';
  try {
    const id = makeId('biz');
    const payload = stripUndefined({
      ownerId: uid,
      businessName: input.businessName.trim().slice(0, 160),
      displayName: input.displayName.trim().slice(0, 120),
      country: input.country.trim().slice(0, 80),
      currency: input.currency.trim().slice(0, 8),
      email: input.email.trim().slice(0, 200),
      phone: input.phone?.trim().slice(0, 40),
      businessType: input.businessType.trim().slice(0, 80),
      logoUrl: input.logoUrl?.slice(0, 180000),
      paymentInstructions: input.paymentInstructions?.trim().slice(0, 1200),
      defaultTaxRate: Math.max(0, Math.min(100, Number(input.defaultTaxRate) || 0)),
      invoicePrefix: (input.invoicePrefix || 'INV').trim().slice(0, 16),
      nextInvoiceNumber: Math.max(1, Math.floor(Number(input.nextInvoiceNumber) || 1)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, path, id), payload);
    await updateDoc(doc(db, 'users', uid), {
      activeBusinessId: id,
      displayName: payload.displayName,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(uid, 'business_created', `Created business workspace "${payload.businessName}"`, id);
    return { id, ...payload } as Business;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBusiness(
  uid: string,
  businessId: string,
  updates: Partial<Omit<Business, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.businessName !== undefined) cleanUpdates.businessName = updates.businessName.trim().slice(0, 160);
    if (updates.displayName !== undefined) cleanUpdates.displayName = updates.displayName.trim().slice(0, 120);
    if (updates.country !== undefined) cleanUpdates.country = updates.country.trim().slice(0, 80);
    if (updates.currency !== undefined) cleanUpdates.currency = updates.currency.trim().slice(0, 8);
    if (updates.email !== undefined) cleanUpdates.email = updates.email.trim().slice(0, 200);
    if (updates.phone !== undefined) cleanUpdates.phone = updates.phone.trim().slice(0, 40);
    if (updates.businessType !== undefined) cleanUpdates.businessType = updates.businessType.trim().slice(0, 80);
    if (updates.logoUrl !== undefined) cleanUpdates.logoUrl = updates.logoUrl.slice(0, 180000);
    if (updates.paymentInstructions !== undefined) {
      cleanUpdates.paymentInstructions = updates.paymentInstructions.trim().slice(0, 1200);
    }
    if (updates.defaultTaxRate !== undefined) {
      cleanUpdates.defaultTaxRate = Math.max(0, Math.min(100, Number(updates.defaultTaxRate) || 0));
    }
    if (updates.invoicePrefix !== undefined) {
      cleanUpdates.invoicePrefix = (updates.invoicePrefix.trim() || 'INV').slice(0, 16);
    }
    if (updates.nextInvoiceNumber !== undefined) {
      cleanUpdates.nextInvoiceNumber = Math.max(1, Math.floor(Number(updates.nextInvoiceNumber) || 1));
    }
    await updateDoc(doc(db, 'businesses', businessId), cleanUpdates);
    await logAuditEvent(uid, 'business_updated', 'Updated business profile settings', businessId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setActiveBusinessId(uid: string, businessId: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeBusinessId: businessId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCustomer(
  uid: string,
  businessId: string,
  input: { name: string; email?: string; phone?: string; address?: string; notes?: string }
): Promise<Customer> {
  const path = 'customers';
  try {
    const id = makeId('cust');
    const payload = stripUndefined({
      ownerId: uid,
      businessId,
      name: input.name.trim().slice(0, 160),
      email: input.email?.trim().slice(0, 200),
      phone: input.phone?.trim().slice(0, 40),
      address: input.address?.trim().slice(0, 300),
      notes: input.notes?.trim().slice(0, 1000),
      archived: false,
      totalInvoiced: 0,
      totalPaid: 0,
      outstandingBalance: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, path, id), payload);
    await logAuditEvent(uid, 'customer_created', `Added customer "${payload.name}"`, businessId);
    return { id, ...payload } as Customer;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomer(
  uid: string,
  customerId: string,
  updates: { name: string; email?: string; phone?: string; address?: string; notes?: string; archived: boolean }
): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    const payload: Record<string, unknown> = {
      name: updates.name.trim().slice(0, 160),
      email: (updates.email || '').trim().slice(0, 200),
      phone: (updates.phone || '').trim().slice(0, 40),
      address: (updates.address || '').trim().slice(0, 300),
      notes: (updates.notes || '').trim().slice(0, 1000),
      archived: Boolean(updates.archived),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'customers', customerId), payload);
    await logAuditEvent(uid, 'customer_updated', `Updated customer "${payload.name}"`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function syncSharedInvoice(invoice: Invoice, business: Business): Promise<void> {
  const sharePath = `sharedInvoices/${invoice.shareToken}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: invoice.ownerId,
      invoiceId: invoice.id,
      businessName: business.businessName.slice(0, 160),
      customerLabel: invoice.customerName.slice(0, 160),
      invoiceNumber: invoice.invoiceNumber.slice(0, 40),
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      currency: invoice.currency,
      items: invoice.items.slice(0, 30),
      subtotal: invoice.subtotal,
      discountAmount: invoice.discountAmount,
      taxAmount: invoice.taxAmount,
      total: invoice.total,
      amountPaid: invoice.amountPaid,
      balanceDue: invoice.balanceDue,
      status: invoice.status,
      updatedAt: serverTimestamp(),
    };
    if (business.logoUrl) payload.logoUrl = business.logoUrl.slice(0, 180000);
    if (invoice.notes) payload.notes = invoice.notes.slice(0, 1500);
    if (invoice.paymentInstructions) payload.paymentInstructions = invoice.paymentInstructions.slice(0, 1200);
    await setDoc(doc(db, 'sharedInvoices', invoice.shareToken), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sharePath);
  }
}

export async function recalculateCustomerTotals(
  uid: string,
  customerId: string
): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    const invQ = query(
      collection(db, 'invoices'),
      where('ownerId', '==', uid),
      where('customerId', '==', customerId),
      limit(100)
    );
    const invSnap = await getDocs(invQ);
    let totalInvoiced = 0;
    let totalPaid = 0;
    let outstandingBalance = 0;
    invSnap.forEach((d) => {
      const inv = d.data() as Invoice;
      if (inv.status !== 'draft' && inv.status !== 'cancelled') {
        totalInvoiced += Number(inv.total) || 0;
        totalPaid += Number(inv.amountPaid) || 0;
        outstandingBalance += Math.max(0, Number(inv.balanceDue) || 0);
      }
    });

    const payQ = query(
      collection(db, 'payments'),
      where('ownerId', '==', uid),
      where('customerId', '==', customerId),
      limit(50)
    );
    const paySnap = await getDocs(payQ);
    let lastPaymentDate = '';
    paySnap.forEach((d) => {
      const p = d.data() as Payment;
      if (p.paymentDate && p.paymentDate > lastPaymentDate) {
        lastPaymentDate = p.paymentDate;
      }
    });

    const updates: Record<string, unknown> = {
      totalInvoiced: Number(totalInvoiced.toFixed(2)),
      totalPaid: Number(totalPaid.toFixed(2)),
      outstandingBalance: Number(outstandingBalance.toFixed(2)),
      updatedAt: serverTimestamp(),
    };
    if (lastPaymentDate) {
      updates.lastPaymentDate = lastPaymentDate;
    }
    await updateDoc(doc(db, 'customers', customerId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveInvoice(
  uid: string,
  business: Business,
  input: Omit<Invoice, 'id' | 'ownerId' | 'shareToken' | 'createdAt' | 'updatedAt'>,
  existingInvoice?: Invoice
): Promise<Invoice> {
  const path = existingInvoice ? `invoices/${existingInvoice.id}` : 'invoices';
  try {
    const id = existingInvoice ? existingInvoice.id : makeId('inv');
    const shareToken = existingInvoice ? existingInvoice.shareToken : makeId('shr');
    const effectiveStatus: InvoiceStatus = computeEffectiveStatus({
      status: input.status,
      dueDate: input.dueDate,
      balanceDue: input.balanceDue,
      amountPaid: input.amountPaid,
      total: input.total,
    });

    const cleanItems = input.items.slice(0, 30).map((it) => ({
      id: it.id || makeId('item'),
      description: it.description.trim().slice(0, 240) || 'Service item',
      quantity: Math.max(0, Number(it.quantity) || 0),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      total: Math.max(0, Number(it.total) || 0),
    }));

    if (existingInvoice) {
      const updates: Record<string, unknown> = {
        customerId: input.customerId,
        customerName: input.customerName.trim().slice(0, 160),
        customerEmail: (input.customerEmail || '').trim().slice(0, 200),
        customerPhone: (input.customerPhone || '').trim().slice(0, 40),
        customerAddress: (input.customerAddress || '').trim().slice(0, 300),
        invoiceNumber: input.invoiceNumber.trim().slice(0, 40),
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        currency: input.currency,
        items: cleanItems,
        subtotal: Math.max(0, input.subtotal),
        discountType: input.discountType,
        discountValue: Math.max(0, input.discountValue),
        discountAmount: Math.max(0, input.discountAmount),
        taxRate: Math.max(0, Math.min(100, input.taxRate)),
        taxAmount: Math.max(0, input.taxAmount),
        total: Math.max(0, input.total),
        balanceDue: Math.max(0, Number((input.total - existingInvoice.amountPaid).toFixed(2))),
        status: effectiveStatus,
        notes: (input.notes || '').trim().slice(0, 1500),
        paymentInstructions: (input.paymentInstructions || '').trim().slice(0, 1200),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'invoices', id), updates);
      const saved: Invoice = {
        ...existingInvoice,
        ...input,
        items: cleanItems,
        status: effectiveStatus,
        balanceDue: updates.balanceDue as number,
      };
      await syncSharedInvoice(saved, business);
      await recalculateCustomerTotals(uid, input.customerId);
      await logAuditEvent(uid, 'invoice_updated', `Updated invoice ${saved.invoiceNumber}`, business.id);
      return saved;
    }

    const payload = stripUndefined({
      ownerId: uid,
      businessId: business.id,
      customerId: input.customerId,
      customerName: input.customerName.trim().slice(0, 160),
      customerEmail: input.customerEmail?.trim().slice(0, 200),
      customerPhone: input.customerPhone?.trim().slice(0, 40),
      customerAddress: input.customerAddress?.trim().slice(0, 300),
      invoiceNumber: input.invoiceNumber.trim().slice(0, 40),
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      currency: input.currency,
      items: cleanItems,
      subtotal: Math.max(0, input.subtotal),
      discountType: input.discountType,
      discountValue: Math.max(0, input.discountValue),
      discountAmount: Math.max(0, input.discountAmount),
      taxRate: Math.max(0, Math.min(100, input.taxRate)),
      taxAmount: Math.max(0, input.taxAmount),
      total: Math.max(0, input.total),
      amountPaid: 0,
      balanceDue: Math.max(0, input.total),
      status: effectiveStatus,
      notes: input.notes?.trim().slice(0, 1500),
      paymentInstructions: input.paymentInstructions?.trim().slice(0, 1200),
      shareToken,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'invoices', id), payload);
    // Increment invoice number counter on business
    await updateDoc(doc(db, 'businesses', business.id), {
      nextInvoiceNumber: business.nextInvoiceNumber + 1,
      updatedAt: serverTimestamp(),
    });

    const saved: Invoice = { id, ...payload } as Invoice;
    await syncSharedInvoice(saved, business);
    await recalculateCustomerTotals(uid, input.customerId);
    await logAuditEvent(uid, 'invoice_created', `Created invoice ${saved.invoiceNumber} (${saved.status})`, business.id);
    return saved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateInvoiceStatus(
  uid: string,
  business: Business,
  invoice: Invoice,
  newStatus: InvoiceStatus
): Promise<void> {
  const path = `invoices/${invoice.id}`;
  try {
    await updateDoc(doc(db, 'invoices', invoice.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    await syncSharedInvoice({ ...invoice, status: newStatus }, business);
    await recalculateCustomerTotals(uid, invoice.customerId);
    await logAuditEvent(uid, 'invoice_status', `Marked ${invoice.invoiceNumber} as ${newStatus}`, business.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInvoiceRecord(uid: string, invoice: Invoice): Promise<void> {
  const path = `invoices/${invoice.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'invoices', invoice.id));
    if (invoice.shareToken) {
      batch.delete(doc(db, 'sharedInvoices', invoice.shareToken));
    }
    await batch.commit();
    await recalculateCustomerTotals(uid, invoice.customerId);
    await logAuditEvent(uid, 'invoice_deleted', `Deleted invoice ${invoice.invoiceNumber}`, invoice.businessId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordPayment(
  uid: string,
  business: Business,
  invoice: Invoice,
  input: {
    amount: number;
    paymentDate: string;
    method: Payment['method'];
    reference?: string;
    notes?: string;
  }
): Promise<Payment> {
  const path = 'payments';
  try {
    const safeAmount = Number(input.amount);
    if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }

    const paymentId = makeId('pay');
    const paymentPayload = stripUndefined({
      ownerId: uid,
      businessId: business.id,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      customerId: invoice.customerId,
      customerName: invoice.customerName,
      amount: Number(safeAmount.toFixed(2)),
      currency: invoice.currency,
      paymentDate: input.paymentDate,
      method: input.method,
      reference: input.reference?.trim().slice(0, 120),
      notes: input.notes?.trim().slice(0, 500),
      createdAt: serverTimestamp(),
    });

    const newAmountPaid = Number((invoice.amountPaid + safeAmount).toFixed(2));
    const newBalanceDue = Number(Math.max(0, invoice.total - newAmountPaid).toFixed(2));
    const nextStatus = computeEffectiveStatus({
      status: invoice.status === 'draft' ? 'unpaid' : invoice.status,
      dueDate: invoice.dueDate,
      balanceDue: newBalanceDue,
      amountPaid: newAmountPaid,
      total: invoice.total,
    });

    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', paymentId), paymentPayload);
    batch.update(doc(db, 'invoices', invoice.id), {
      amountPaid: newAmountPaid,
      balanceDue: newBalanceDue,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await syncSharedInvoice(
      {
        ...invoice,
        amountPaid: newAmountPaid,
        balanceDue: newBalanceDue,
        status: nextStatus,
      },
      business
    );
    await recalculateCustomerTotals(uid, invoice.customerId);
    await logAuditEvent(
      uid,
      'payment_recorded',
      `Recorded ${invoice.currency} ${safeAmount} on ${invoice.invoiceNumber}`,
      business.id
    );
    return { id: paymentId, ...paymentPayload } as Payment;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function logReminder(
  uid: string,
  businessId: string,
  invoice: Invoice,
  input: {
    style: PaymentReminder['style'];
    channel: PaymentReminder['channel'];
    message: string;
    markedSent: boolean;
  }
): Promise<PaymentReminder> {
  const path = 'reminders';
  try {
    const id = makeId('rem');
    const payload = stripUndefined({
      ownerId: uid,
      businessId,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      customerId: invoice.customerId,
      customerName: invoice.customerName,
      style: input.style,
      channel: input.channel,
      message: input.message.slice(0, 2500),
      markedSent: Boolean(input.markedSent),
      sentAt: input.markedSent ? new Date().toISOString() : undefined,
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'reminders', id), payload);
    if (input.markedSent && invoice.status === 'draft') {
      await updateDoc(doc(db, 'invoices', invoice.id), {
        status: 'sent',
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditEvent(uid, 'reminder_generated', `Generated ${input.style} reminder for ${invoice.invoiceNumber}`, businessId);
    return { id, ...payload } as PaymentReminder;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markReminderSent(reminderId: string, markedSent: boolean): Promise<void> {
  const path = `reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'reminders', reminderId), {
      markedSent,
      sentAt: markedSent ? new Date().toISOString() : '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getSharedInvoiceByToken(shareToken: string): Promise<SharedInvoice | null> {
  const path = `sharedInvoices/${shareToken}`;
  try {
    if (!/^[a-zA-Z0-9_\-]+$/.test(shareToken)) return null;
    const snap = await getDoc(doc(db, 'sharedInvoices', shareToken));
    if (!snap.exists()) return null;
    return snap.data() as SharedInvoice;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getSubscriptionConfig(): Promise<SubscriptionConfig> {
  const path = 'subscriptionConfig/plans';
  try {
    const snap = await getDoc(doc(db, 'subscriptionConfig', 'plans'));
    if (snap.exists()) {
      return snap.data() as SubscriptionConfig;
    }
    return {
      plans: DEFAULT_PLANS,
      announcementBanner: '',
      promoCode: '',
      promoDescription: '',
    };
  } catch {
    return {
      plans: DEFAULT_PLANS,
      announcementBanner: '',
    };
  }
}

export async function saveSubscriptionConfig(config: SubscriptionConfig): Promise<void> {
  const path = 'subscriptionConfig/plans';
  try {
    await setDoc(
      doc(db, 'subscriptionConfig', 'plans'),
      stripUndefined({
        plans: config.plans,
        announcementBanner: config.announcementBanner?.slice(0, 300),
        promoCode: config.promoCode?.slice(0, 40),
        promoDescription: config.promoDescription?.slice(0, 200),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function requestSubscriptionUpgrade(
  uid: string,
  requestedPlanId: PlanId,
  billingCycle: BillingCycle,
  paymentReference: string
): Promise<void> {
  const path = `subscriptions/sub_${uid}`;
  try {
    const ref = doc(db, 'subscriptions', `sub_${uid}`);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        planId: 'free',
        requestedPlanId,
        billingCycle,
        status: 'pending_payment',
        paymentReference: paymentReference.trim().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        requestedPlanId,
        billingCycle,
        status: 'pending_payment',
        paymentReference: paymentReference.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditEvent(uid, 'subscription_requested', `Requested ${requestedPlanId} (${billingCycle}) verification`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelOrDowngradeSubscription(uid: string): Promise<void> {
  const path = `subscriptions/sub_${uid}`;
  try {
    await updateDoc(doc(db, 'subscriptions', `sub_${uid}`), {
      planId: 'free',
      requestedPlanId: 'free',
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(uid, 'subscription_cancelled', 'Cancelled paid plan / reverted to Free');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateSubscription(
  subId: string,
  planId: PlanId,
  status: Subscription['status']
): Promise<void> {
  const path = `subscriptions/${subId}`;
  try {
    await updateDoc(doc(db, 'subscriptions', subId), {
      planId,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitSupportRequest(input: {
  ownerId?: string;
  name: string;
  email: string;
  category: SupportRequest['category'];
  message: string;
}): Promise<void> {
  const path = 'supportRequests';
  try {
    const id = makeId('sup');
    const payload: Record<string, unknown> = {
      name: input.name.trim().slice(0, 120),
      email: input.email.trim().slice(0, 200),
      category: input.category,
      message: input.message.trim().slice(0, 2000),
      status: 'open',
      createdAt: serverTimestamp(),
    };
    if (input.ownerId) {
      payload.ownerId = input.ownerId;
    } else {
      payload.ownerId = '';
    }
    await setDoc(doc(db, 'supportRequests', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function resolveSupportRequest(requestId: string, status: 'open' | 'resolved'): Promise<void> {
  const path = `supportRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'supportRequests', requestId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadAdminPlatformData(): Promise<{
  users: UserProfile[];
  businesses: Business[];
  subscriptions: Subscription[];
  supportRequests: SupportRequest[];
  referrals: Referral[];
  auditEvents: AuditEvent[];
}> {
  try {
    const [uSnap, bSnap, sSnap, supSnap, rSnap, aSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'businesses'), limit(100))),
      getDocs(query(collection(db, 'subscriptions'), limit(100))),
      getDocs(query(collection(db, 'supportRequests'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'referrals'), limit(100))),
      getDocs(query(collection(db, 'auditEvents'), orderBy('createdAt', 'desc'), limit(100))),
    ]);
    return {
      users: uSnap.docs.map((d) => d.data() as UserProfile),
      businesses: bSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Business)),
      subscriptions: sSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Subscription)),
      supportRequests: supSnap.docs.map((d) => ({ id: d.id, ...d.data() } as SupportRequest)),
      referrals: rSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Referral)),
      auditEvents: aSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditEvent)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_platform_data');
  }
}
