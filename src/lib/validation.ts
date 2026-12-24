import { z } from 'zod';

export const registerRetailerSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required'),
  ownerName: z.string().trim().min(2, 'Owner full name is required'),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().min(7, 'Enter a valid phone number'),
  country: z.string().trim().min(2, 'Country is required'),
  address: z.string().trim().min(4, 'Business address is required'),
  category: z.string().trim().min(2, 'Select a business category'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the terms to continue' }),
  }),
});

export const businessSetupSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required'),
  phone: z.string().trim().min(7, 'Phone number is required'),
  email: z.string().trim().email('Valid contact email is required'),
  address: z.string().trim().min(4, 'Address is required'),
  currency: z.enum(['NGN', 'USD', 'GBP', 'EUR', 'KES', 'GHS']),
  taxRatePercent: z.coerce.number().min(0).max(100),
  receiptPrefix: z.string().trim().toUpperCase().regex(/^[A-Z]{2,6}$/, 'Use 2–6 letters (e.g., PM)'),
  defaultWarrantyMonths: z.coerce.number().int().min(0).max(120),
  receiptFooterMessage: z.string().trim().max(240),
  subscriptionPlan: z.enum(['free_trial', 'starter', 'growth', 'volume']),
});

export const calculateCheckoutTotals = (
  lines: Array<{ quantity: number; unitPrice: number; discountAmount?: number }>,
  orderDiscount = 0,
  taxRatePercent = 0
) => {
  const subtotal = Number(
    lines.reduce((sum, l) => sum + Math.max(0, l.quantity) * Math.max(0, l.unitPrice), 0).toFixed(2)
  );
  const lineDiscounts = Number(
    lines.reduce((sum, l) => sum + Math.max(0, l.discountAmount ?? 0), 0).toFixed(2)
  );
  const totalDiscount = Number((lineDiscounts + Math.max(0, orderDiscount)).toFixed(2));
  const taxableBase = Math.max(0, subtotal - totalDiscount);
  const taxAmount = Number(((taxableBase * Math.max(0, taxRatePercent)) / 100).toFixed(2));
  const total = Number((taxableBase + taxAmount).toFixed(2));
  return { subtotal, totalDiscount, taxAmount, total };
};

export type RegisterRetailerInput = z.infer<typeof registerRetailerSchema>;
export type BusinessSetupInput = z.infer<typeof businessSetupSchema>;
