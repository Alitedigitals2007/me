# Alite Marketplace --- Product & Development Specification

**Project:** Alite Personal Brand Website and Marketplace\
**Website:** https://myalite.vercel.app\
**Document type:** Product requirements and technical development brief\
**Status:** Planning specification

------------------------------------------------------------------------

## 1. Project vision

Transform the Alite website into a polished personal-brand website with
a complete, application-like marketplace for products, services,
courses, advertising, digital resources and academic services.

The marketplace must be fast, visually distinctive, responsive, secure
and easy for the administrator to manage. It must not feel like a
collection of generic WordPress pages or default admin forms.

The system will have four connected interfaces:

1.  Public website and marketplace.
2.  Customer order-tracking page.
3.  Affiliate dashboard.
4.  Comprehensive custom admin dashboard.

A separate public **Services Rate Card** page must display service
offerings and their rates.

## 2. Website navigation and restructuring

Remove Academy as a standalone main-navigation section.

Retain the personal-brand sections:

-   Home
-   About
-   Portfolio
-   Blog
-   Stories
-   Marketplace
-   Contact

The Marketplace becomes the central commercial area. Courses can still
be listed and sold inside Marketplace; removing Academy does not mean
removing courses as products.

Add a distinct **Services Rate Card** page. It is a separate public
page, not merely another marketplace category or a replacement for the
Marketplace.

## 3. Marketplace categories

The marketplace homepage should present attractive category cards in a
responsive grid. Selecting a category should load its listings
dynamically.

Initial categories:

### 3.1 Website Solutions

-   School websites
-   Faculty websites
-   Association websites
-   Business websites
-   Other custom website packages
-   Hosting plans
-   Domain registration
-   Optional website features and add-ons
-   Additional packages and services

Website order configuration should allow customers to select the website
type/package, hosting plan, domain option, add-ons and optional
services. Show a clear itemised price breakdown before checkout.

Hosting and domain charges must be separately identifiable in the order
and excluded from affiliate commission by default.

### 3.2 Advertising

-   WhatsApp Status advertising
-   WhatsApp Channel advertising
-   Status + Channel packages
-   Other advertising placements that may be added later

Each advertising listing should have its own description, placement
details, duration or quantity where relevant, rate and ordering
instructions.

### 3.3 Academic Services

-   COS assignments
-   Other academic assistance/services
-   Additional academic service types added by the administrator

COS assignment listings must support configurable quantity-based price
ranges, instructions, required and optional attachments, add-ons and
delivery requirements.

### 3.4 Digital Products and Services

Examples include:

-   NECO token checks
-   Other examination-related tokens or digital services
-   WordPress themes
-   Plugins
-   PowerPoint resources
-   Other downloadable or digitally delivered products

Listings must support quantity selection where applicable, normal price,
discounted price, offers and delivery instructions.

### 3.5 Courses

-   Mobile Coding Academy course
-   Other courses and learning resources

Courses are marketplace listings. They do not require a standalone
Academy section in the main website navigation.

### 3.6 Offers

Provide a dedicated area for featured offers, discounted products,
bundles and time-limited promotions. Offers should also be capable of
appearing as badges or featured placements on their underlying category
and listing cards.

Categories and listing types must be extensible. Do not hardcode the
initial list as the only categories the system can ever support.

## 4. Listing and product management

Every listing should support configurable fields, as appropriate to its
type:

-   Name/title
-   Slug
-   Category and optional subcategory
-   Short and full description
-   Images/gallery
-   Listing type (product, service, course, advertising, package or
    other configurable type)
-   Normal price
-   Discounted price
-   Cost/internal cost where required for private admin reporting
-   Quantity settings
-   Stock/availability or service availability
-   Optional add-ons
-   Required customer fields
-   Instructions
-   Delivery method
-   Featured status
-   Offer status and schedule
-   Affiliate commission eligibility and rate override
-   Publication status (draft, published, scheduled, archived)
-   Sort order

The administrator must be able to create, view, edit, duplicate,
publish, unpublish, archive and delete listings, subject to safe
deletion rules for listings referenced by existing orders.

Support bulk actions such as publish, unpublish, move category, feature,
archive and delete with confirmation.

## 5. Categories and bulk import/export

The admin must be able to add, edit, reorder, nest where appropriate,
activate/deactivate and delete categories and subcategories without
developer intervention.

### Bulk product/listing import

Provide a dedicated import page or workflow inside the admin dashboard.

Required capabilities:

-   Import products/listings in bulk using CSV.
-   Support XLSX import if practical in the selected implementation.
-   Provide a downloadable sample/template file.
-   Map spreadsheet columns to marketplace fields.
-   Validate rows before importing.
-   Show a preview of valid and invalid rows.
-   Explain row-level errors clearly.
-   Allow the administrator to correct the file and retry.
-   Support create-only and update-existing modes, using a stable SKU or
    listing identifier.
-   Avoid accidental duplicates.
-   Report imported, updated, skipped and failed row counts.
-   Process large imports in batches/background jobs to avoid request
    timeouts.
-   Preserve existing data if an import row is invalid.
-   Provide an import history with who imported, when, source filename
    and result.
-   Support bulk export of listings and relevant fields to CSV/XLSX.

Images should be supported through image URLs or a documented
media-import workflow. Do not silently claim that remote image URLs were
imported if the download failed. Validate image types and file sizes.

Bulk import must never bypass normal server-side validation, permission
checks or required fields.

## 6. Separate Services Rate Card page

Create a dedicated public page named **Services Rate Card**.

This page is separate from the Marketplace homepage and category grid.
It should provide a clear, attractive overview of Alite's services and
their rates.

Requirements:

-   Dedicated page and URL, linked from appropriate website navigation
    or Marketplace entry points.
-   Group services into clear sections/categories.
-   Show service name, concise description, starting price or fixed
    rate, package/rate options and relevant notes.
-   Support price ranges where the final price depends on scope or
    quantity.
-   Clearly identify custom-quote services.
-   Show optional add-ons and their prices where applicable.
-   Display offers or discounts when active.
-   Provide a clear enquiry/order action for each service.
-   Allow the administrator to manage which services and rates appear.
-   Allow the administrator to control display order and featured
    services.
-   Rates must be sourced from the same managed service/listing data
    where appropriate, to avoid inconsistent prices across pages.
-   If a service has no public price, display an honest "Request a
    quote" or equivalent label rather than inventing a price.

The Services Rate Card must be responsive, easy to scan and
printable/shareable where practical.

## 7. Website package configurator

For website solutions, provide a guided configuration/order flow.

Customer steps:

1.  Select website type.
2.  Select a website package.
3.  Select hosting plan, if required.
4.  Select a domain option or enter a preferred domain.
5.  Select additional packages.
6.  Select optional services/add-ons.
7.  Enter project details and required information.
8.  Review an itemised quote.
9.  Apply an eligible coupon.
10. Proceed to checkout and Paystack payment.

Admin controls:

-   Website package definitions and prices.
-   Hosting plans and renewal prices.
-   Domain extensions and prices.
-   Add-on packages.
-   Optional services.
-   Required fields and instructions.
-   Which components are commissionable.

Domain and hosting costs must be separately recorded and excluded from
affiliate commission by default. Website development charges may be
commissionable.

## 8. COS assignment and quantity-based service orders

The administrator must be able to configure assignment/service listings
with:

-   Title and description.
-   Detailed instructions.
-   Quantity-based pricing tiers.
-   Minimum and maximum quantities for each tier.
-   Optional custom pricing for quantities outside configured ranges.
-   Required customer uploads.
-   Optional attachments/materials.
-   Flash drive or other physical-material options and prices.
-   Other additional services and prices.
-   Delivery requirements and estimated completion information.
-   Commission eligibility and rate.

Example pricing structure (illustrative only):

  Quantity                                Price
  ---------- ----------------------------------
  1--2                            Admin-defined
  3--5                            Admin-defined
  6--10                           Admin-defined
  11+          Admin-defined or request a quote

The system must calculate the correct tier and total on the server. The
frontend may update the estimate instantly, but the server must
recalculate and validate the final amount at checkout.

## 9. Coupons and offers

### Coupons

Support:

-   Unique coupon codes.
-   Fixed-amount or percentage discounts.
-   Start and expiry dates.
-   Usage limits and per-customer limits.
-   Minimum order value.
-   Eligible categories and individual listings.
-   Excluded categories/listings.
-   Active/inactive status.
-   Optional first-order restrictions.
-   Clear validation and error messages.

### Offers

Support:

-   Featured listings.
-   Sale prices.
-   Bundles.
-   Scheduled promotions.
-   Start and end dates.
-   Offer badges.
-   Offer landing/display areas.

Coupons and offers are distinct features. Define how they interact and
prevent unintended stacking unless the administrator explicitly permits
it.

## 10. Customer experience and digital delivery

Customers should be able to browse and purchase without being forced to
register or log in.

Customer-facing pages/features:

-   Marketplace homepage.
-   Category and subcategory pages.
-   Listing details.
-   Search and filters.
-   Cart.
-   Checkout.
-   Coupon application.
-   Payment result/confirmation.
-   Order confirmation.
-   Public order tracker.
-   Digital delivery/access page.

Customer accounts may be optional if useful later, but they must not be
required for a basic purchase or order-tracking workflow.

### Digital delivery

Support per-listing delivery configuration:

-   External URL.
-   Private file delivery.
-   Recipient-specific download/access link.
-   One-time or limited-use link where appropriate.
-   Expiring links.
-   Revocation.
-   Download limits.
-   Delivery instructions.

A normal shareable Google Drive URL is not inherently private or
non-forwardable. Where access control matters, use protected application
download endpoints or a properly configured provider permission
workflow. Never expose private storage credentials or unrestricted file
paths.

## 11. Public order tracker

Create a dedicated public page, for example:

`/track-order`

The customer enters their unique tracking ID to check the order.

Display only the information needed to identify and track the order:

-   Order/tracking reference.
-   Order date.
-   Purchased service/product summary.
-   Payment status.
-   Processing status.
-   Delivery status.
-   Configured expected completion date, if available.
-   Progress timeline.
-   Customer action required, if applicable.
-   Relevant delivery instructions.
-   Support/contact route.

Suggested statuses:

1.  Order received.
2.  Payment confirmed.
3.  Processing.
4.  Awaiting customer information.
5.  Completed.

Cancelled, refunded, on-hold and failed-payment states must also be
supported.

Tracking IDs must be unpredictable. Do not expose private customer data,
full addresses, bank details, uploaded private files or internal admin
notes through the public tracker. Apply rate limiting and abuse
protection.

## 12. Affiliate marketing

Affiliate registration should be open and automatic.

On successful registration:

-   Create the affiliate account.
-   Generate a unique referral code/link.
-   Make the affiliate dashboard available immediately.
-   Record the affiliate's referral attribution.

### Default commission

The default commission rate is **10%**.

Initial commission rules:

  Category/item                 Default commission
  --------------------------- --------------------
  Advertising                                  10%
  Academic services                            10%
  Digital products/services                    10%
  Courses                                      10%
  Website development                          10%
  Hosting                                       0%
  Domain registration                           0%

These are configurable defaults, not hardcoded values.

The admin must be able to set:

-   Global default commission.
-   Category-specific commission.
-   Individual listing-specific commission.
-   Commission disabled for a listing.
-   Commissionable amount rules.
-   Attribution window.
-   Commission holding period.
-   Minimum payout.
-   Automatic/manual payout mode.

Define precedence clearly: an individual listing override takes
precedence over its category rate, which takes precedence over the
global default.

For website orders, calculate commission only on eligible
development/service charges, excluding hosting and domain charges.
Discounts, refunds, cancelled orders and non-commissionable add-ons must
be handled consistently.

### Affiliate dashboard

-   Overview and earnings summary.
-   Unique referral link and copy action.
-   Click analytics.
-   Referred customer/order records with privacy protection.
-   Conversion statistics.
-   Pending commissions.
-   Available commissions.
-   Paid commissions.
-   Commission history and explanations.
-   Bank account details.
-   Withdrawal/transfer history.
-   Profile and security settings.

## 13. Paystack payments and Transfers

Use the existing Paystack integration for customer checkout and
**Paystack Transfers** for affiliate payouts.

### Customer payment flow

1.  Customer submits checkout.
2.  Server validates the cart, prices, coupons and order details.
3.  Server creates a pending order and payment reference.
4.  Customer completes payment through Paystack.
5.  Server verifies payment through Paystack and validates the webhook
    signature.
6.  Payment is marked successful only after trusted server-side
    verification.
7.  Order is updated and confirmation/delivery workflow begins.
8.  Commission is calculated and recorded once, subject to eligibility
    and holding rules.

Never trust a browser redirect alone as proof of payment.

### Affiliate transfer flow

1.  Affiliate submits bank details.
2.  Validate the bank and account details through supported Paystack
    endpoints.
3.  Create/store the Paystack transfer recipient code securely.
4.  Calculate eligible commission.
5.  Move commission through pending, approved/available and paid states.
6.  When eligible, initiate a Paystack Transfer from the platform's
    funded Paystack balance.
7.  Process transfer status using verified webhooks.
8.  Record transfer reference, amount, recipient, status and timestamps.
9.  Reconcile successful, pending, failed and reversed transfers.
10. Retry safely without creating duplicate payments.

The system must account for Paystack transfer activation/approval
requirements, transfer limits, fees and sufficient available balance.
Automatic transfer execution depends on the merchant's Paystack
configuration and approval settings.

### Admin payout controls

-   Enable/disable automatic transfers.
-   Manual approval fallback.
-   Minimum payout amount.
-   Commission holding period.
-   Transfer status and history.
-   Failed-transfer handling.
-   Safe retry controls.
-   Reconciliation reports.

Do not mark a commission as paid merely because a transfer request was
submitted. Mark it paid only after the trusted transfer-success
confirmation. Use idempotency and unique transaction references to
prevent duplicate payouts.

## 14. AJAX-first application experience

All major customer, affiliate and admin interactions must use
AJAX/asynchronous requests.

Expected AJAX behaviour:

-   Navigation/content transitions where appropriate without full page
    reload.
-   Dynamic category and listing loading.
-   Live search and filters.
-   AJAX pagination.
-   Cart updates.
-   Coupon validation.
-   Checkout submission and status updates.
-   Dashboard statistics and tables.
-   Add/edit/delete operations.
-   Bulk actions and imports with progress.
-   Order tracking lookup.
-   Attachment uploads with progress and validation.
-   Notifications and status changes.

Use a consistent request layer and response format. Avoid scattered,
duplicated or improvised JavaScript handlers.

Use Next.js Route Handlers under `app/api/*` consistently, with a shared
JSON request/response convention. Choose a clear architecture and
document it. Include session authentication, permission checks, input
validation, output escaping, rate limiting where appropriate and
parameterised SQL queries.

AJAX is for the user experience; it is not a security boundary. All
prices, permissions, commissions, coupon rules, payment status and
transfer decisions must be validated on the server.

Provide loading states, skeletons, empty states, success/error
notifications, retry handling and accessible feedback.

## 15. Custom admin dashboard

Build a complete custom admin application inside the Alite platform at
`/admin`. Do not fall back to generic CRUD screens or a third-party admin
panel as the primary management experience.

### Admin navigation

-   Overview
-   Categories and subcategories
-   Listings/products/services
-   Bulk import/export
-   Website solutions and packages
-   Hosting and domains
-   Advertising rates
-   Academic services and COS assignments
-   Digital products
-   Courses
-   Services Rate Card management
-   Offers
-   Coupons
-   Orders
-   Order tracking
-   Customers
-   Affiliates
-   Commission settings
-   Withdrawals and transfers
-   Payments and transactions
-   Reports and analytics
-   Digital delivery/files
-   General settings
-   Roles and permissions

### Admin capabilities

-   Add, edit, duplicate, publish, unpublish, archive and delete
    records.
-   Add and manage categories/subcategories.
-   Bulk import/export listings.
-   Search, filter, sort and paginate tables.
-   Perform bulk actions.
-   View full order/customer details according to role permissions.
-   Update order statuses and internal notes.
-   Manage uploaded attachments securely.
-   Manage affiliate commission rates and payout settings.
-   View payment and transfer records.
-   Manage the Services Rate Card independently.
-   Configure all relevant pricing and delivery rules.

### Admin visual design

-   Premium, cohesive visual identity.
-   Responsive sidebar and mobile navigation.
-   Clear dashboard overview.
-   Useful charts and data summaries.
-   Well-designed data tables.
-   Modal/drawer forms where suitable.
-   Confirmation dialogs for destructive actions.
-   Toast notifications.
-   Loading skeletons and empty states.
-   Consistent typography, spacing, icons and components.
-   No dead buttons or decorative controls that imply functionality but
    do nothing.

## 16. Affiliate dashboard design

The affiliate dashboard must be a first-class application interface, not
a basic profile page.

Navigation:

-   Overview
-   Referral link
-   Click analytics
-   Referred orders
-   Commissions
-   Wallet
-   Withdrawals
-   Bank accounts
-   Settings

All dashboard data and actions should load/update asynchronously.
Display clear commission states and explain why a commission is pending,
available, paid, reversed or rejected.

## 17. Technical architecture

The existing website is a custom **Next.js 15** application with a
PostgreSQL database — not WordPress. The implementation must stay within
this stack and be modular and maintainable.

Suggested separation:

1.  **Public site:** Next.js App Router pages and shared components
    (portfolio, blog, stories, marketplace).
2.  **Marketplace module:** listing/category logic in `lib/marketplace*.ts`
    with API routes under `app/api/marketplace/*` (categories, listings,
    cart, checkout, coupons).
3.  **Order module:** orders, order items, tracking (`/track-order`,
    `/api/track`), fulfilment and customer records.
4.  **Affiliate module:** attribution, commissions, affiliate accounts,
    ledger and transfers.
5.  **Admin application:** the custom `/admin` dashboard (server
    components plus client-side fetches to `/api/admin/*`).
6.  **Delivery module:** protected downloads (`/api/download`), uploads
    (`/api/upload`) and delivery controls.

Suggested technology:

  -----------------------------------------------------------------------
  Layer                               Approach
  ----------------------------------- -----------------------------------
  App framework                       Next.js 15 App Router + TypeScript

  Styling/UI                          Tailwind CSS v4, custom components,
                                      Framer Motion where useful

  Asynchronous requests               Fetch API to Next.js Route Handlers

  API                                 Route Handlers under `app/api/*`
                                      with a consistent JSON contract

  Data                                PostgreSQL (Neon) via `pg`; SQL
                                      schema in `db/schema.sql`, with
                                      purpose-built tables for
                                      transactional data

  Auth                                Signed JWT session cookies (`jose`)
                                      enforced in `middleware.ts`

  Payments                            Paystack (`lib/paystack.ts`,
                                      verified webhook route)

  Affiliate payouts                   Paystack Transfers

  Security                            Server-side validation, HTTP-only
                                      cookies, rate limiting, parameterised
                                      queries

  Files                               Cloudinary uploads plus protected
                                      application download endpoints
  -----------------------------------------------------------------------

Use purpose-built database tables for high-volume transactional data such
as orders, order items, payment events, commission ledger entries,
transfer records and referral events where appropriate. Use proper
indexes, migrations and database constraints. Do not store the entire
financial system as loosely structured JSON or metadata.

## 18. Financial reporting and reconciliation

Admin reports should distinguish:

-   Gross sales.
-   Discounts.
-   Refunds.
-   Paystack fees.
-   Net collections.
-   Hosting/domain costs.
-   Affiliate commissions pending.
-   Affiliate commissions payable.
-   Affiliate transfers completed.
-   Other recorded expenses.
-   Estimated and realised business profit.

Keep an auditable ledger. Do not overwrite financial history when an
admin changes a commission rate. New settings should apply according to
an explicitly defined effective date/order rule; existing order
commission snapshots must remain explainable.

## 19. Security, reliability and quality requirements

-   Never expose Paystack secret keys in frontend code.
-   Verify Paystack webhooks server-side.
-   Recalculate all amounts on the server.
-   Prevent duplicate order creation and duplicate commission credit.
-   Prevent duplicate affiliate transfers.
-   Enforce admin and affiliate permissions.
-   Validate and safely store uploads.
-   Protect private downloads.
-   Rate-limit public tracking and sensitive endpoints.
-   Keep audit logs for important admin and financial actions.
-   Handle failed requests and network interruptions gracefully.
-   Make the interface accessible and keyboard-friendly.
-   Test mobile, tablet and desktop layouts.
-   Test empty, loading, success and failure states.
-   Include backups and a safe migration/rollback strategy.

## 20. AI development agent role and creative direction

The AI agent working on this project must operate as a **highly
creative, senior-level developer, animator and digital product
designer**.

It should bring the combined thinking of:

-   A senior full-stack developer.
-   A creative UI/UX designer.
-   A professional web animator and interaction designer.
-   A product architect.
-   A database and API engineer.
-   A security-conscious payment systems developer.
-   A quality assurance engineer.

### Creative expectations

The agent must:

-   Produce original, polished and memorable visual concepts.
-   Design a coherent visual system across the public marketplace, admin
    dashboard, affiliate dashboard and tracker.
-   Use purposeful animations, transitions, micro-interactions and
    feedback.
-   Create attractive product cards, category cards, dashboards, charts,
    tables, forms, modals and responsive navigation.
-   Make the experience feel premium, modern, fluid and carefully
    art-directed.
-   Use animation to improve clarity and delight, not to distract or
    slow down the system.
-   Pay attention to typography, spacing, hierarchy, contrast,
    iconography and responsive behaviour.
-   Design mobile experiences intentionally rather than merely shrinking
    desktop layouts.
-   Be creative with layouts and interactions while preserving usability
    and accessibility.

### Engineering expectations

Creativity must be matched by sound engineering.

The agent must:

-   Understand the existing codebase before modifying it.
-   Preserve working functionality unless a change is explicitly
    required.
-   Plan modular implementation before writing large amounts of code.
-   Avoid random, duplicated or disconnected code.
-   Use reusable components, consistent naming and clear architecture.
-   Implement real working functionality behind every visible control.
-   Use secure server-side validation and reliable database operations.
-   Test features and fix errors rather than merely reporting that code
    was written.
-   Avoid fake data in production interfaces.
-   Explain assumptions and flag missing requirements rather than
    inventing business rules.
-   Keep documentation updated as the implementation evolves.

**Creative standard:** Think like an exceptional product designer and
animator; build like an experienced software architect; verify like a
rigorous QA engineer.

## 21. Development acceptance checklist

The project is not complete merely because the pages look attractive.

-   [ ] Academy removed from standalone navigation.
-   [ ] Marketplace categories are admin-manageable.
-   [ ] Admin can create/edit/delete listings.
-   [ ] Admin can bulk import and export listings.
-   [ ] Import validation, preview and error reporting work.
-   [ ] Services Rate Card exists as a separate public page.
-   [ ] Website package configurator calculates correctly.
-   [ ] COS quantity-based pricing works.
-   [ ] Coupons and offers work.
-   [ ] Guest checkout works.
-   [ ] Paystack payment verification works server-side.
-   [ ] Customer receives a unique tracking ID.
-   [ ] Public order tracker works securely.
-   [ ] Affiliate registration and referral links work.
-   [ ] Commission rules are configurable from admin.
-   [ ] Hosting and domain commission exclusions work.
-   [ ] Commission ledger is accurate and auditable.
-   [ ] Paystack Transfers are integrated safely.
-   [ ] Transfer success/failure/reversal handling works.
-   [ ] Affiliate dashboard works with AJAX.
-   [ ] Admin dashboard works with AJAX.
-   [ ] Customer marketplace interactions work with AJAX.
-   [ ] Digital delivery permissions and expiry work.
-   [ ] Responsive design works across screen sizes.
-   [ ] No dead controls, fake data or unresolved critical errors.
-   [ ] Security, duplicate-event and financial reconciliation tests
    pass.

------------------------------------------------------------------------

## 22. Important implementation principles

1.  Build one connected platform with clear modules, not disconnected
    mini-projects.
2.  Treat the admin dashboard as a complete product in its own right.
3.  Make categories, listings, prices, packages, coupons, offers and
    commission rules configurable.
4.  Use AJAX consistently for the application experience.
5.  Keep payment, commission and transfer calculations
    server-authoritative.
6.  Keep the public Services Rate Card separate from the Marketplace
    shopping interface.
7.  Keep customer access simple; do not force registration without a
    real need.
8.  Prioritise maintainability, security, performance and visual quality
    equally.
9.  Do not remove existing website functionality outside the agreed
    restructuring without checking first.
10. Build, test and verify each module before moving to the next.

**Final product objective:** Alite should feel like a premium, modern
digital business platform: creatively designed, beautifully animated,
fast to use, straightforward to manage and dependable for real customer
payments and affiliate earnings.
