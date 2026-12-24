export type UserRole = 'retailer_owner' | 'retailer_staff' | 'customer' | 'platform_admin';
export type SubscriptionPlan = 'free_trial' | 'starter' | 'growth' | 'volume';
export type AccountStatus = 'active' | 'suspended' | 'pending_verification';
export type PaymentMethod = 'cash' | 'mobile_money' | 'card' | 'bank_transfer' | 'other';
export type VerificationSource = 'retailer_recorded' | 'independently_verified';

export interface Profile {
 id: string;
 full_name: string | null;
 phone: string | null;
 avatar_path: string | null;
}
export interface Retailer {
 id: string;
 owner_id: string | null;
 owner_name: string | null;
 business_name: string;
 slug: string;
 category: string;
 country: string;
 address: string | null;
 email: string;
 phone: string;
 logo_url: string | null;
 currency: string;
 tax_rate_percent: number;
 receipt_prefix: string;
 next_receipt_seq: number;
 receipt_footer_message: string | null;
 default_warranty_months: number;
 subscription_plan: SubscriptionPlan;
 account_status: AccountStatus;
 terms_accepted_at: string;
 member_role?: string;
 onboarding_completed?: boolean;
}
export interface Product {
 id: string;
 business_id: string;
 name: string;
 brand: string | null;
 model: string | null;
 category: string | null;
 description: string | null;
 price: number;
 currency: string;
 image_path: string | null;
 sku_or_reference: string | null;
 warranty_duration_months: number | null;
 is_archived: boolean;
}
