export interface Settings {
  site_name: string;
  tagline: string;
  hero_name: string;
  hero_title: string;
  hero_bio: string;
  hero_photo: string;
  about_bio: string;
  social_twitter: string;
  social_github: string;
  social_linkedin: string;
  social_instagram: string;
  contact_email: string;
  contact_whatsapp: string;
  telegram_chat_id: string;
  og_image: string;
  marketplace_listing_fee: string;
  telegram_daily_report: string;
  telegram_weekly_digest: string;
  telegram_expiring_ads: string;
  telegram_event_reminders: string;
}

export interface Project {
  id: number;
  title: string;
  slug: string;
  description: string;
  stack: string;
  image_url: string;
  gallery_images: string;
  live_url: string;
  repo_url: string;
  featured: boolean;
  order_index: number;
  created_at: string;
}

/** Lean, serialisable project payload used by the portfolio explorer. */
export interface ProjectSummary {
  id: number;
  title: string;
  slug: string;
  summary: string;
  tags: string[];
  imageUrl: string;
  liveUrl: string;
  repoUrl: string;
  featured: boolean;
  orderIndex: number;
  createdAt: string;
  imageCount: number;
}

export interface EducationItem {
  id: number;
  institution: string;
  program: string;
  start_date: string;
  end_date: string;
  description: string;
  order_index: number;
  type: string;
}

export interface RoleItem {
  id: number;
  title: string;
  org: string;
  start_date: string;
  end_date: string;
  description: string;
  order_index: number;
}

export interface BlogPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string;
  tags: string;
  status: string;
  publish_at: string | null;
  created_at: string;
  updated_at: string;
  like_count: number;
  comment_count?: number;
}

export interface Listing {
  id: number;
  title: string;
  description: string;
  price: string;
  image_url: string;
  category: string;
  link: string;
  is_own: boolean;
  owner_name: string;
  owner_contact: string;
  listing_fee: string;
  fee_paid: boolean;
  paystack_ref: string;
  status: string;
  delivery_type: string;
  file_id: string | null;
  created_at: string;
}

export interface AdSlot {
  id: number;
  name: string;
  position: string;
  price_per_day: string;
  max_active: number;
  description: string;
  is_active: boolean;
}

export interface AdSubmission {
  id: number;
  slot_id: number | null;
  package_id: number | null;
  mediums: string;
  advertiser_name: string;
  contact: string;
  image_url: string;
  target_url: string;
  caption: string;
  duration_days: number;
  start_date: string;
  end_date: string;
  amount_paid: string;
  paystack_ref: string;
  status: string;
  created_at: string;
}

export interface Message {
  id: number;
  name: string;
  email: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AdminUser {
  id: number;
  email: string | null;
  username: string | null;
  role: string;
}

export interface Ad {
  id: number;
  image_url: string;
  target_url: string;
  caption: string;
  position: string;
}

export interface SocialAccount {
  id: number;
  platform: string;
  url: string;
  order_index: number;
  is_active: boolean;
  created_at: string;
}

export interface AdPackage {
  id: number;
  name: string;
  mediums: string;
  daily_rate: string;
  bundle_3_rate: string;
  description: string;
  is_active: boolean;
}

export interface WriterUser {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  status: 'pending' | 'approved' | 'rejected';
  bio: string;
  avatar_url: string;
  created_at: string;
  approved_at: string | null;
  approved_by: number | null;
}

export interface Story {
  id: number;
  writer_id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string;
  category: string;
  topic: string;
  tags: string;
  status: 'draft' | 'published' | 'scheduled';
  publish_at: string | null;
  published_at: string | null;
  views: number;
  reading_minutes: number;
  like_count: number;
  created_at: string;
  updated_at: string;
}

export interface StoryComment {
  id: number;
  story_id: number;
  name: string;
  content: string;
  created_at: string;
}

export interface StoryActivity {
  id: number;
  story_id: number;
  writer_id: number;
  action: 'created' | 'updated' | 'published' | 'deleted' | 'approved' | 'rejected';
  meta: Record<string, unknown>;
  created_at: string;
}

export interface Event {
  id: number;
  title: string;
  slug: string;
  description: string;
  cover_image: string;
  start_date: string;
  start_time: string;
  end_date: string;
  end_time: string;
  location: string;
  is_featured: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface EventRegistration {
  id: number;
  event_id: number;
  name: string;
  email: string;
  whatsapp: string;
  status: string;
  registered_at: string;
  attended_at: string | null;
  reminder_sent: boolean;
}

export interface CertItem {
  id: number;
  title: string;
  issuer: string;
  date: string;
  credential_id: string | null;
  image_url: string | null;
  type: 'certification' | 'award';
  order_index: number;
}

// ==================== MARKETPLACE TYPES ====================

export type ListingType =
  | 'course'
  | 'digital_product'
  | 'configurable_package'
  | 'quantity_service'
  | 'token'
  | 'simple_product'
  | 'advertising'
  // legacy aliases (normalized to canonical types on write)
  | 'product'
  | 'digital'
  | 'physical'
  | 'service'
  | 'package'
  | 'other';
export type DeliveryMethod = 'link' | 'file' | 'external' | 'manual';
export type ListingStatus = 'draft' | 'published' | 'scheduled' | 'archived';
export type BillingInterval = 'one-time' | 'monthly' | 'quarterly' | 'yearly' | 'weekly' | 'daily';
export type OrderPaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';
export type OrderProcessingStatus = 'received' | 'confirmed' | 'processing' | 'awaiting_info' | 'completed' | 'cancelled' | 'refunded' | 'on_hold';

export interface MarketplaceCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  parent_id: number | null;
  image_url: string;
  is_active: boolean;
  commission_rate: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
  children?: MarketplaceCategory[];
}

export interface MarketplaceNegotiation {
  id: string;
  listing_id: number;
  customer_email: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  proposed_price: number;
  base_unit_price?: number | null;
  proposed_quantity: number;
  package_id?: string | null;
  ad_type_id?: string | null;
  ad_days?: number | null;
  customer_message?: string | null;
  admin_response?: string | null;
  status: 'pending' | 'coupon_created' | 'accepted' | 'declined' | 'closed' | 'expired';
  coupon_id?: number | null;
  coupon_code?: string | null;
  admin_closed: boolean;
  created_at: string;
  responded_at?: string | null;
  expires_at: string;
}

export interface MarketplaceListing {
  id: number;
  title: string;
  slug: string;
  category_id: number | null;
  subcategory_id: number | null;
  category?: MarketplaceCategory;
  subcategory?: MarketplaceCategory;
  category_name?: string | null;
  category_slug?: string | null;
  subcategory_name?: string | null;
  subcategory_slug?: string | null;
  short_description: string;
  full_description: string;
  images: string[];
  listing_type: ListingType;
  normal_price: number;
  discounted_price: number | null;
  cost: number | null;
  quantity_settings: { min: number; max: number | null; step: number };
  stock: number | null;
  addons: MarketplaceAddon[];
  required_fields: MarketplaceRequiredField[];
  attachments?: MarketplaceAttachment[];
  links?: MarketplaceLink[];
  instructions: string;
  delivery_method: DeliveryMethod;
  delivery_config: Record<string, unknown>;
  featured: boolean;
  offer: boolean;
  offer_starts_at: string | null;
  offer_ends_at: string | null;
  commission_eligible: boolean;
  commission_rate: number | null;
  sku: string | null;
  price_tiers: PriceTier[];
  show_on_rate_card: boolean;
  rate_card_note: string;
  status: ListingStatus;
  sort_order: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  negotiation_enabled: boolean;
  packages?: ListingPackage[];
  type_config?: ListingTypeConfig;
  quote_required?: boolean;
  coupon_eligible?: boolean;
  billing_interval?: BillingInterval;
  // Computed fields for display
  effective_price: number;
  is_on_offer: boolean;
  in_stock: boolean;
}

export interface ListingPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  billing_interval: BillingInterval;
  features: string[];
  is_default: boolean;
  sort_order: number;
  available_domain_ids?: number[];
  available_hosting_ids?: number[];
  available_addon_ids?: string[];
}

export interface AdDurationOption {
  days: number;
  price: number;
  label?: string;
}

export interface AdTypeOption {
  id: string;
  name: string;
  description?: string;
  durations: AdDurationOption[];
}

/** Dynamic per-listing-type configuration (course details, digital product metadata, package options, spreadsheet rules). */
export interface ListingTypeConfig {
  // Course
  duration?: string;
  learning_outcomes?: string[];
  requirements?: string[];
  // Digital product
  features?: string[];
  version?: string;
  demo_url?: string;
  documentation_url?: string;
  installation_instructions?: string;
  // Shared delivery mode for course / digital product: files | link | both
  delivery_mode?: 'files' | 'link' | 'both';
  // Configurable package (Association Website Solutions)
  domain_ids?: number[];
  hosting_ids?: number[];
  allow_no_domain?: boolean;
  allow_no_hosting?: boolean;
  // Quantity-based service (COS assignments, etc.)
  pricing_model?: 'per_person' | 'per_unit';
  participant_label?: string;
  allow_spreadsheet?: boolean;
  spreadsheet_required?: boolean;
  spreadsheet_field_key?: string;
  accepted_types?: string[];
  required_columns?: string[];
  // Token / simple product notes
  delivery_note?: string;
  // Advertising: buyer selects an ad type and a duration; each duration has its own price.
  ad_types?: AdTypeOption[];
  [key: string]: unknown;
}

export type DomainHostingServiceType = 'new' | 'renewal';

export interface DomainHostingItem {
  id: number;
  kind: 'domain' | 'hosting';
  name: string;
  description: string;
  /** Legacy alias for new_price, kept for older clients/snapshots. */
  price: number;
  new_price: number;
  renewal_price: number;
  billing_interval: BillingInterval;
  status: 'available' | 'unavailable';
  is_active: boolean;
  notes: string;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface PriceTier {
  min: number;
  max: number | null;
  price: number;
}

export interface MarketplaceAddon {
  id: string;
  title: string;
  price: number;
  required: boolean;
  commissionable?: boolean;
  description?: string;
  billing_interval?: BillingInterval;
}

export interface MarketplaceAttachment {
  name: string;
  url: string;
  size?: number;
  type?: string;
}

export interface MarketplaceLink {
  label: string;
  url: string;
}

export interface MarketplaceRequiredField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'email' | 'phone' | 'select' | 'radio' | 'checkbox' | 'checkboxes' | 'date' | 'file' | 'image' | 'video';
  options?: string[]; // for select/radio/checkboxes
  required: boolean;
  help_text?: string;
  validation?: { min?: number; max?: number; pattern?: string };
  order?: number;
}

export interface CartItem {
  listing_id: number;
  quantity: number;
  addons: string[]; // addon IDs
  custom_data: Record<string, unknown>; // required_fields values
  unit_price: number; // snapshot at add time (recalculated server-side)
  listing_title: string;
  listing_image: string;
  listing_slug: string;
  addons_detail?: { id: string; title: string; price: number; required?: boolean }[];
  line_total?: number;
  negotiation_enabled?: boolean;
  package_id?: string | null;
  package_name?: string | null;
  domain_id?: number | null;
  domain_service_type?: DomainHostingServiceType;
  hosting_id?: number | null;
  hosting_service_type?: DomainHostingServiceType;
}

export interface Cart {
  id: string;
  session_id: string;
  customer_email: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  items: CartItem[];
  coupon_code: string | null;
  subtotal: number;
  discount: number;
  total: number;
  negotiation_status: 'none' | 'pending' | 'accepted' | 'declined' | 'closed';
  negotiation_id: string | null;
  negotiated_price: number | null;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceOrder {
  id: number;
  tracking_id: string;
  session_id: string | null;
  customer_email: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_data: Record<string, unknown>;
  items: OrderItem[];
  subtotal: number;
  discount_amount: number;
  coupon_code: string | null;
  total: number;
  commission_total: number;
  affiliate_id?: number | null;
  affiliate_code?: string;
  commission_status?: string;
  payment_ref: string | null;
  payment_status: OrderPaymentStatus;
  payment_method: string;
  payment_data: Record<string, unknown> | null;
  processing_status: OrderProcessingStatus;
  expected_completion_date: string | null;
  internal_notes: string | null;
  negotiation_id?: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface OrderItem {
  order_item_id?: number;
  line_key?: string;
  listing_id: number;
  listing_title: string;
  listing_slug: string;
  listing_image: string;
  listing_type: ListingType;
  quantity: number;
  unit_price: number;
  addons: { id: string; title: string; price: number }[];
  custom_data: Record<string, unknown>;
  total_price: number;
  commission_rate: number | null;
  commission_amount: number;
  commission_base?: number;
  delivery_method: DeliveryMethod;
  delivery_config: Record<string, unknown>;
  // Package / configurable-package component snapshot
  component_type?: 'package' | 'domain' | 'hosting' | 'addon' | 'item';
  component_id?: string | number | null;
  component_name?: string | null;
  description?: string | null;
  package_id?: string | null;
  package_name?: string | null;
  billing_interval?: BillingInterval;
  features?: string[];
  commission_eligible?: boolean;
  delivery_covered?: boolean;
  negotiation_id?: string | null;
}

export interface OrderEvent {
  id: number;
  order_id: number;
  status: OrderProcessingStatus;
  title: string;
  description: string | null;
  is_customer_visible: boolean;
  created_at: string;
}

export interface MarketplaceDelivery {
  id: number;
  order_id: number;
  listing_id: number;
  order_item_id?: number | null;
  listing_title?: string | null;
  delivery_type: DeliveryMethod;
  access_token: string;
  access_url: string | null;
  delivery_config?: Record<string, unknown>;
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
  revoked: boolean;
  revoked_at: string | null;
  created_at: string;
}

export interface MarketplaceImport {
  id: number;
  filename: string;
  imported_by: string | null;
  mode: 'create' | 'update' | 'upsert';
  total_rows: number;
  imported_count: number;
  updated_count: number;
  skipped_count: number;
  failed_count: number;
  error_log: unknown | null;
  created_at: string;
}

// API response types
export interface MarketplaceListingsResponse {
  listings: MarketplaceListing[];
  categories: MarketplaceCategory[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CartResponse {
  cart: Cart | null;
  error?: string;
}

export interface CheckoutResponse {
  success: boolean;
  authorization_url?: string;
  reference?: string;
  error?: string;
}

export interface OrderTrackerResponse {
  order: MarketplaceOrder | null;
  events: OrderEvent[];
  deliveries: MarketplaceDelivery[];
  error?: string;
}
