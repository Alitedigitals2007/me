import getPool from './db';
import { ensureCouponSchema } from './coupon-schema';

// Idempotent marketplace DDL. Runs at most once per process.
export const MARKETPLACE_DDL = `
-- Categories (admin-manageable, nestable)
CREATE TABLE IF NOT EXISTS marketplace_categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  parent_id INT REFERENCES marketplace_categories(id) ON DELETE SET NULL,
  image_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_categories_slug_key ON marketplace_categories (slug);
CREATE INDEX IF NOT EXISTS marketplace_categories_parent_idx ON marketplace_categories (parent_id);

-- Enhanced Listings (matches spec requirements)
CREATE TABLE IF NOT EXISTS marketplace_listings (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  category_id INT REFERENCES marketplace_categories(id) ON DELETE SET NULL,
  subcategory_id INT REFERENCES marketplace_categories(id) ON DELETE SET NULL,
  short_description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  images TEXT[] NOT NULL DEFAULT '{}',
  listing_type TEXT NOT NULL DEFAULT 'product', -- product, digital, physical, service, course, package, other
  normal_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  discounted_price NUMERIC(12,2),
  cost NUMERIC(12,2), -- internal cost for admin reporting
  quantity_settings JSONB NOT NULL DEFAULT '{"min": 1, "max": null, "step": 1}'::jsonb,
  stock INT, -- null = unlimited
  addons JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{title, price, required: boolean}]
  required_fields JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{key, label, type, options, required}]
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{name, url, size, type}]
  links JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{label, url}]
  instructions TEXT NOT NULL DEFAULT '',
  delivery_method TEXT NOT NULL DEFAULT 'link', -- link, file, external, manual
  delivery_config JSONB NOT NULL DEFAULT '{}'::jsonb, -- {link, file_id, expiry_days, max_downloads, instructions}
  featured BOOLEAN NOT NULL DEFAULT false,
  offer BOOLEAN NOT NULL DEFAULT false,
  offer_starts_at TIMESTAMPTZ,
  offer_ends_at TIMESTAMPTZ,
  commission_eligible BOOLEAN NOT NULL DEFAULT true,
  commission_rate NUMERIC(5,2), -- override percentage, null = use category/global default
  packages JSONB NOT NULL DEFAULT '[]'::jsonb, -- product/package setup wizard options
  type_config JSONB NOT NULL DEFAULT '{}'::jsonb, -- per-listing-type configuration
  quote_required BOOLEAN NOT NULL DEFAULT false,
  coupon_eligible BOOLEAN NOT NULL DEFAULT true,
  billing_interval TEXT NOT NULL DEFAULT 'one-time',
  status TEXT NOT NULL DEFAULT 'draft', -- draft, published, scheduled, archived
  sort_order INT NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_listings_slug_key ON marketplace_listings (slug);
CREATE INDEX IF NOT EXISTS marketplace_listings_category_idx ON marketplace_listings (category_id);
CREATE INDEX IF NOT EXISTS marketplace_listings_status_idx ON marketplace_listings (status);
CREATE INDEX IF NOT EXISTS marketplace_listings_featured_idx ON marketplace_listings (featured);
CREATE INDEX IF NOT EXISTS marketplace_listings_offer_idx ON marketplace_listings (offer);

-- Ensure columns exist on pre-existing marketplace_listings tables (legacy schema)
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS slug TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS category_id INT REFERENCES marketplace_categories(id) ON DELETE SET NULL;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS subcategory_id INT REFERENCES marketplace_categories(id) ON DELETE SET NULL;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS short_description TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS full_description TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS images TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS listing_type TEXT NOT NULL DEFAULT 'product';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS normal_price NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS discounted_price NUMERIC(12,2);
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS cost NUMERIC(12,2);
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS quantity_settings JSONB NOT NULL DEFAULT '{"min": 1, "max": null, "step": 1}'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS stock INT;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS addons JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS required_fields JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS links JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS instructions TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS delivery_method TEXT NOT NULL DEFAULT 'link';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS delivery_config JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS offer BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS offer_starts_at TIMESTAMPTZ;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS offer_ends_at TIMESTAMPTZ;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS commission_eligible BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS commission_rate NUMERIC(5,2);
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS sku TEXT;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS price_tiers JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS show_on_rate_card BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS rate_card_note TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS negotiation_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS packages JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS type_config JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS quote_required BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS coupon_eligible BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS billing_interval TEXT NOT NULL DEFAULT 'one-time';

-- Normalize legacy listing types to the canonical marketplace listing types
UPDATE marketplace_listings SET listing_type = 'simple_product' WHERE listing_type IN ('product', 'physical', 'other');
UPDATE marketplace_listings SET listing_type = 'digital_product' WHERE listing_type = 'digital';
UPDATE marketplace_listings SET listing_type = 'quantity_service' WHERE listing_type = 'service';
UPDATE marketplace_listings SET listing_type = 'configurable_package' WHERE listing_type = 'package';

ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS negotiation_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS negotiation_id UUID;
ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS negotiated_price NUMERIC(12,2);

-- Negotiations between customers and admin (pre-payment)
CREATE TABLE IF NOT EXISTS marketplace_negotiations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id INT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  customer_name TEXT,
  customer_phone TEXT,
  proposed_price NUMERIC(12,2) NOT NULL,
  base_unit_price NUMERIC(12,2),
  proposed_quantity INT NOT NULL DEFAULT 1,
  package_id TEXT,
  ad_type_id TEXT,
  ad_days INT,
  customer_message TEXT,
  admin_response TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, coupon_created, closed, expired
  coupon_id INT,
  coupon_code TEXT,
  admin_closed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE INDEX IF NOT EXISTS marketplace_negotiations_listing_idx ON marketplace_negotiations (listing_id);
ALTER TABLE marketplace_negotiations ADD COLUMN IF NOT EXISTS package_id TEXT;
ALTER TABLE marketplace_negotiations ADD COLUMN IF NOT EXISTS ad_type_id TEXT;
ALTER TABLE marketplace_negotiations ADD COLUMN IF NOT EXISTS ad_days INT;
ALTER TABLE marketplace_negotiations ADD COLUMN IF NOT EXISTS base_unit_price NUMERIC(12,2);
ALTER TABLE marketplace_negotiations ADD COLUMN IF NOT EXISTS coupon_id INT;
ALTER TABLE marketplace_negotiations ADD COLUMN IF NOT EXISTS coupon_code TEXT;
CREATE INDEX IF NOT EXISTS marketplace_negotiations_customer_idx ON marketplace_negotiations (customer_email);
CREATE INDEX IF NOT EXISTS marketplace_negotiations_status_idx ON marketplace_negotiations (status);
ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS commission_rate NUMERIC(5,2);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_listings_sku_key ON marketplace_listings (LOWER(sku)) WHERE sku IS NOT NULL AND sku <> '';

UPDATE marketplace_listings SET slug = lower(regexp_replace(COALESCE(title,'listing'), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || id WHERE slug IS NULL OR slug = '';
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_listings_slug_key ON marketplace_listings (slug);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='marketplace_listings' AND column_name='price') THEN
    EXECUTE 'UPDATE marketplace_listings SET normal_price = COALESCE(NULLIF(normal_price,0), NULLIF(price::numeric,0), 0) WHERE normal_price = 0';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='marketplace_listings' AND column_name='description') THEN
    EXECUTE 'UPDATE marketplace_listings SET full_description = description WHERE full_description = '''' AND description <> ''''';
    EXECUTE 'UPDATE marketplace_listings SET short_description = LEFT(description, 160) WHERE short_description = '''' AND description <> ''''';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='marketplace_listings' AND column_name='image_url') THEN
    EXECUTE 'UPDATE marketplace_listings SET images = ARRAY[image_url] WHERE (images IS NULL OR images = ''{}'') AND image_url <> ''''';
  END IF;
END $$;

UPDATE marketplace_listings SET status = CASE status WHEN 'active' THEN 'published' WHEN 'pending' THEN 'draft' WHEN 'sold' THEN 'archived' WHEN 'rejected' THEN 'archived' ELSE status END WHERE status IN ('active','pending','sold','rejected');

-- Cart (server-side for persistence, client-side for UX)
CREATE TABLE IF NOT EXISTS marketplace_carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  customer_email TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  coupon_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days')
);

CREATE INDEX IF NOT EXISTS marketplace_carts_session_idx ON marketplace_carts (session_id);
CREATE INDEX IF NOT EXISTS marketplace_carts_email_idx ON marketplace_carts (customer_email);

ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS discount NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS total NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS customer_name TEXT;
ALTER TABLE marketplace_carts ADD COLUMN IF NOT EXISTS customer_phone TEXT;

-- Orders
CREATE TABLE IF NOT EXISTS marketplace_orders (
  id SERIAL PRIMARY KEY,
  tracking_id TEXT NOT NULL, -- unpredictable, public-facing
  session_id TEXT,
  customer_email TEXT NOT NULL,
  customer_name TEXT,
  customer_phone TEXT,
  customer_data JSONB NOT NULL DEFAULT '{}'::jsonb, -- custom fields from required_fields
  items JSONB NOT NULL DEFAULT '[]'::jsonb, -- snapshot of listing data at purchase
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  coupon_code TEXT,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_total NUMERIC(12,2) NOT NULL DEFAULT 0, -- total commission across items
  payment_ref TEXT,
  payment_status TEXT NOT NULL DEFAULT 'pending', -- pending, completed, failed, refunded
  payment_method TEXT NOT NULL DEFAULT 'paystack',
  payment_data JSONB, -- Paystack transaction data
  processing_status TEXT NOT NULL DEFAULT 'received', -- received, confirmed, processing, awaiting_info, completed, cancelled, refunded, on_hold
  expected_completion_date DATE,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_orders_tracking_key ON marketplace_orders (tracking_id);
CREATE INDEX IF NOT EXISTS marketplace_orders_email_idx ON marketplace_orders (customer_email);
CREATE INDEX IF NOT EXISTS marketplace_orders_ref_idx ON marketplace_orders (payment_ref);
CREATE INDEX IF NOT EXISTS marketplace_orders_status_idx ON marketplace_orders (payment_status, processing_status);

ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS affiliate_id INT;
ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS affiliate_code TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS commission_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS negotiation_id UUID;

-- Order timeline events (for public tracker)
CREATE TABLE IF NOT EXISTS marketplace_order_events (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL, -- matches processing_status values
  title TEXT NOT NULL,
  description TEXT,
  is_customer_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketplace_order_events_order_idx ON marketplace_order_events (order_id);

-- Digital delivery / access links
CREATE TABLE IF NOT EXISTS marketplace_deliveries (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  listing_id INT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  delivery_type TEXT NOT NULL, -- link, file, external
  access_token TEXT NOT NULL, -- unique token for access
  access_url TEXT, -- pre-signed or direct URL
  expires_at TIMESTAMPTZ,
  max_downloads INT,
  download_count INT NOT NULL DEFAULT 0,
  revoked BOOLEAN NOT NULL DEFAULT false,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_deliveries_token_key ON marketplace_deliveries (access_token);
CREATE INDEX IF NOT EXISTS marketplace_deliveries_order_idx ON marketplace_deliveries (order_id);

ALTER TABLE marketplace_deliveries ADD COLUMN IF NOT EXISTS order_item_id INT;
ALTER TABLE marketplace_deliveries ADD COLUMN IF NOT EXISTS listing_title TEXT NOT NULL DEFAULT '';
ALTER TABLE marketplace_deliveries ADD COLUMN IF NOT EXISTS delivery_config JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Central reusable domain & hosting inventory (non-commissionable customer prices)
CREATE TABLE IF NOT EXISTS marketplace_domain_hosting (
  id SERIAL PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'domain', -- domain | hosting
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  new_price NUMERIC(12,2) NOT NULL DEFAULT 0, -- price when buying new
  renewal_price NUMERIC(12,2) NOT NULL DEFAULT 0, -- price when renewing
  billing_interval TEXT NOT NULL DEFAULT 'one-time',
  status TEXT NOT NULL DEFAULT 'available', -- available | unavailable
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketplace_domain_hosting_kind_idx ON marketplace_domain_hosting (kind, is_active);

ALTER TABLE marketplace_domain_hosting ADD COLUMN IF NOT EXISTS new_price NUMERIC(12,2);
ALTER TABLE marketplace_domain_hosting ADD COLUMN IF NOT EXISTS renewal_price NUMERIC(12,2);
UPDATE marketplace_domain_hosting
SET new_price = COALESCE(new_price, price, 0),
    renewal_price = COALESCE(renewal_price, price, 0)
WHERE new_price IS NULL OR renewal_price IS NULL;

-- Structured order line items (snapshot of every purchased component)
CREATE TABLE IF NOT EXISTS marketplace_order_items (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  line_key TEXT NOT NULL DEFAULT '',
  listing_id INT,
  listing_title TEXT NOT NULL DEFAULT '',
  listing_type TEXT NOT NULL DEFAULT '',
  component_type TEXT NOT NULL DEFAULT 'item', -- package, domain, hosting, addon, item
  component_id TEXT,
  component_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  package_id TEXT,
  package_name TEXT,
  quantity INT NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  billing_interval TEXT NOT NULL DEFAULT 'one-time',
  commission_eligible BOOLEAN NOT NULL DEFAULT true,
  commission_rate NUMERIC(5,2),
  commission_base NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  delivery_method TEXT NOT NULL DEFAULT 'manual',
  delivery_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  negotiation_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketplace_order_items_order_idx ON marketplace_order_items (order_id);
ALTER TABLE marketplace_order_items ADD COLUMN IF NOT EXISTS negotiation_id UUID;
CREATE INDEX IF NOT EXISTS marketplace_order_items_listing_idx ON marketplace_order_items (listing_id);

-- Every checkout question answer saved against its exact order line item
CREATE TABLE IF NOT EXISTS marketplace_order_item_answers (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  order_item_id INT NOT NULL REFERENCES marketplace_order_items(id) ON DELETE CASCADE,
  listing_id INT,
  question_key TEXT NOT NULL DEFAULT '',
  question_label TEXT NOT NULL DEFAULT '',
  question_type TEXT NOT NULL DEFAULT 'text',
  answer TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketplace_order_item_answers_order_idx ON marketplace_order_item_answers (order_id);
CREATE INDEX IF NOT EXISTS marketplace_order_item_answers_item_idx ON marketplace_order_item_answers (order_item_id);

-- Import history
CREATE TABLE IF NOT EXISTS marketplace_imports (
  id SERIAL PRIMARY KEY,
  filename TEXT NOT NULL,
  imported_by TEXT, -- admin identifier
  mode TEXT NOT NULL, -- create, update, upsert
  total_rows INT NOT NULL DEFAULT 0,
  imported_count INT NOT NULL DEFAULT 0,
  updated_count INT NOT NULL DEFAULT 0,
  skipped_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  error_log JSONB, -- row-level errors
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure updated_at trigger function exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_marketplace_categories_updated_at ON marketplace_categories;
CREATE TRIGGER update_marketplace_categories_updated_at
  BEFORE UPDATE ON marketplace_categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_marketplace_listings_updated_at ON marketplace_listings;
CREATE TRIGGER update_marketplace_listings_updated_at
  BEFORE UPDATE ON marketplace_listings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_marketplace_carts_updated_at ON marketplace_carts;
CREATE TRIGGER update_marketplace_carts_updated_at
  BEFORE UPDATE ON marketplace_carts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_marketplace_orders_updated_at ON marketplace_orders;
CREATE TRIGGER update_marketplace_orders_updated_at
  BEFORE UPDATE ON marketplace_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_marketplace_domain_hosting_updated_at ON marketplace_domain_hosting;
CREATE TRIGGER update_marketplace_domain_hosting_updated_at
  BEFORE UPDATE ON marketplace_domain_hosting
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Business expenses ledger (for financial reporting)
CREATE TABLE IF NOT EXISTS business_expenses (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  incurred_on DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(12,2);
ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS refund_reason TEXT;
ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS refund_reference TEXT;
ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;

-- Advertising can be sold as a marketplace listing type (with ad types and duration pricing).
-- The separate /advertise platform remains available independently.
UPDATE marketplace_categories
SET is_active = true, updated_at = now()
WHERE slug IN ('advertising', 'whatsapp-status-ads', 'whatsapp-channel-ads', 'status-channel-ads', 'other-ad-placements');
`;

let ensured = false;

async function schemaReady(): Promise<boolean> {
  try {
    const { rows } = await getPool().query(
      `SELECT to_regclass('public.marketplace_categories') IS NOT NULL AS cats,
              to_regclass('public.marketplace_listings') IS NOT NULL AS listings,
              to_regclass('public.marketplace_carts') IS NOT NULL AS carts,
              to_regclass('public.marketplace_orders') IS NOT NULL AS orders,
              to_regclass('public.marketplace_order_events') IS NOT NULL AS events,
              to_regclass('public.marketplace_deliveries') IS NOT NULL AS deliveries,
              to_regclass('public.marketplace_imports') IS NOT NULL AS imports,
              to_regclass('public.marketplace_domain_hosting') IS NOT NULL AS inventory,
              to_regclass('public.marketplace_order_items') IS NOT NULL AS order_items,
              to_regclass('public.marketplace_order_item_answers') IS NOT NULL AS order_answers`
    );
    return Object.values(rows[0]).every(Boolean);
  } catch {
    return false;
  }
}

export async function ensureMarketplaceSchema(): Promise<void> {
  if (ensured) return;
  try {
    await ensureCouponSchema(); // coupons reference marketplace_listings
    const statements = MARKETPLACE_DDL.split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => `${s};`);
    for (const stmt of statements) {
      try {
        await getPool().query(stmt);
      } catch (e) {
        console.error('marketplace ddl statement failed:', (e as Error).message, '->', stmt.slice(0, 100));
      }
    }
    ensured = await schemaReady();
  } catch (e) {
    console.error('marketplace schema', e);
  }
}

// Seed default categories from spec
export async function seedDefaultCategories(): Promise<void> {
  await ensureMarketplaceSchema();
  const defaults = [
    { name: 'Website Solutions', slug: 'website-solutions', sort_order: 1 },
    { name: 'Academic Services', slug: 'academic-services', sort_order: 2 },
    { name: 'Digital Products & Services', slug: 'digital-products', sort_order: 3 },
    { name: 'Courses', slug: 'courses', sort_order: 4 },
    { name: 'Offers', slug: 'offers', sort_order: 5 },
    { name: 'Advertising', slug: 'advertising', sort_order: 6 },
  ];
  for (const cat of defaults) {
    try {
      await getPool().query(
        `INSERT INTO marketplace_categories (name, slug, sort_order) VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, sort_order=EXCLUDED.sort_order`,
        [cat.name, cat.slug, cat.sort_order]
      );
    } catch (e) {
      console.error('seed category failed:', e);
    }
  }

  const children: { parent: string; name: string; slug: string; sort_order: number }[] = [
    { parent: 'website-solutions', name: 'School Websites', slug: 'school-websites', sort_order: 1 },
    { parent: 'website-solutions', name: 'Faculty Websites', slug: 'faculty-websites', sort_order: 2 },
    { parent: 'website-solutions', name: 'Association Websites', slug: 'association-websites', sort_order: 3 },
    { parent: 'website-solutions', name: 'Business Websites', slug: 'business-websites', sort_order: 4 },
    { parent: 'website-solutions', name: 'Hosting Plans', slug: 'hosting-plans', sort_order: 5 },
    { parent: 'website-solutions', name: 'Domain Registration', slug: 'domain-registration', sort_order: 6 },
    { parent: 'website-solutions', name: 'Website Add-ons', slug: 'website-addons', sort_order: 7 },
    { parent: 'academic-services', name: 'COS Assignments', slug: 'cos-assignments', sort_order: 1 },
    { parent: 'digital-products', name: 'NECO Token Checks', slug: 'neco-token-checks', sort_order: 1 },
    { parent: 'digital-products', name: 'WordPress Themes', slug: 'wordpress-themes', sort_order: 2 },
    { parent: 'digital-products', name: 'Plugins', slug: 'plugins', sort_order: 3 },
    { parent: 'digital-products', name: 'PowerPoint Resources', slug: 'powerpoint-resources', sort_order: 4 },
    { parent: 'advertising', name: 'WhatsApp Status Ads', slug: 'whatsapp-status-ads', sort_order: 1 },
    { parent: 'advertising', name: 'WhatsApp Channel Ads', slug: 'whatsapp-channel-ads', sort_order: 2 },
    { parent: 'advertising', name: 'WhatsApp Status + Channel', slug: 'status-channel-ads', sort_order: 3 },
    { parent: 'advertising', name: 'Other Ad Placements', slug: 'other-ad-placements', sort_order: 4 },
  ];
  for (const child of children) {
    try {
      await getPool().query(
        `INSERT INTO marketplace_categories (name, slug, sort_order, parent_id)
         SELECT $1, $2, $3, id FROM marketplace_categories WHERE slug = $4
         ON CONFLICT (slug) DO NOTHING`,
        [child.name, child.slug, child.sort_order, child.parent]
      );
    } catch (e) {
      console.error('seed subcategory failed:', e);
    }
  }
}