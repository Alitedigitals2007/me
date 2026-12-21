# Alite Marketplace: Product and Service Builder Specification

## 1. Project goal

Build a flexible marketplace where the administrator can create and manage different types of digital products, courses, services and configurable packages from one compact admin dashboard.

The marketplace must not be a rigid online shop. It should use one flexible marketplace engine with different listing types, configurable options, pricing rules, custom checkout questions and digital delivery.

Customers should be able to browse listings, configure what they want, see an accurate price, provide the required information, add items to cart and check out.

## 2. Marketplace listing types

When the administrator selects **Add New Listing**, first ask them to choose a listing type:

1. Course
2. Digital Product
3. Configurable Package
4. Quantity-Based Service
5. Token / Scratch Card
6. Simple Product

Show only the fields relevant to the selected type. Do not overwhelm the administrator with every possible field at once.

All listing types should share common fields where relevant:

- Name and description
- Category
- Cover image, gallery and media
- Price or quote-required setting
- Availability and stock where applicable
- Offers and coupon eligibility
- Custom checkout questions
- Delivery instructions
- Affiliate commission settings
- Publish, unpublish and archive controls

Categories and subcategories must be configurable by the administrator rather than hardcoded.

## 3. Courses

Allow the administrator to create a course with:

- Course name and description
- Cover image
- Price
- Category
- Duration
- Learning outcomes
- Requirements
- Course materials and delivery instructions

Support three delivery methods:

- Upload course files
- Provide an external course link
- Upload files and provide external links

Support common file formats such as PDF, ZIP, documents and video files, subject to configured upload limits and secure storage.

For links, show actual fields for the URL and its display name. For files, show a real file picker/upload interface. Allow the administrator to edit, replace and remove uploaded files and saved links.

After successful payment, provide the customer with the purchased course materials or access link. Protect paid files and links so they are not exposed to unauthorised users.

## 4. WordPress themes, plugins and other digital products

Allow the administrator to list themes, plugins, templates, scripts and other digital products for sale.

Each listing can include:

- Product name and description
- Price
- Screenshots and preview images
- Features
- Version
- ZIP or other downloadable file
- Demo or preview URL
- Documentation URL
- Installation instructions

The administrator must be able to upload the actual product file or provide a link, or use both. Display real upload and URL input fields when those options are selected.

After payment, customers should receive secure access to the purchased file or download link. The system should support replacing product files for future purchases without silently changing the historical delivery record for existing orders.

## 5. Configurable packages: Association Website Solutions

Create a configurable package listing such as **Association Website Solutions**. This should be one marketplace listing containing all package choices and optional extras, not many disconnected products.

### Customer selection flow

**Step 1: Choose a package**

The administrator can create package options such as:

- Premium
- Elite
- Exclusive

Each package has its own configurable price, description, features and deliverables.

**Step 2: Select a domain**

Show customers the domains that the administrator has added to the domain inventory and made available for this package.

Each domain should have its own configurable price and availability. The customer can select a domain or choose not to add one if that is permitted.

**Step 3: Select hosting**

Allow the customer to include hosting or indicate that they already have hosting. Hosting options and prices must be configurable by the administrator.

**Step 4: Select additional services and add-ons**

Examples include:

- Press and media integration
- Online payment integration
- Election system
- Monthly maintenance
- Other services created by the administrator

Each add-on should have its own description, price and applicable billing type, such as one-time or recurring.

**Step 5: Customer details and checkout**

Collect the customer's contact and organisation details, display any package-specific questions, show the full price breakdown, and allow the customer to add the configured package to cart or proceed to checkout.

### Admin configuration

The administrator should be able to manage all of the following within the association package listing:

- Package names, descriptions, prices and features
- Available domains and their prices
- Hosting options and prices
- Optional services and add-ons
- Recurring maintenance options
- Required customer questions
- Which options are available with each package

Do not require the administrator to create separate marketplace listings for every package component.

### Domain and hosting inventory

Manage domains and hosting centrally so the administrator can reuse the same inventory across multiple website packages.

Each domain or hosting option should have a name, description, price, availability/status and any relevant notes. The administrator should be able to add, edit, disable and remove options.

A domain or hosting option selected within a package must be stored as a distinct order line or clearly identifiable order component.

**Affiliate commission on hosting and domains must be zero.** Do not calculate referral commission on hosting or domain amounts. This does not mean the customer price is zero.

## 6. Quantity-based services: COS and assignments

Support services priced by quantity, such as COS assignments or other group-based academic services.

The administrator should be able to configure:

- Service name and description
- Price per person or unit
- Minimum and maximum quantity, if applicable
- Optional quantity pricing tiers
- Required customer information
- Required files and instructions

For a per-person model, calculate:

**Total = quantity × price per person**

For example, if the administrator sets a price of ₦500 per person and the customer selects 10 people, the displayed total is ₦5,000. These are illustrative figures, not fixed marketplace prices.

The customer should be able to provide the participant list, names, matriculation numbers, departments and assignment instructions as required.

Support custom questions and spreadsheet uploads for larger groups, so customers do not have to enter every participant individually. Allow the administrator to specify accepted file types and required columns where spreadsheet uploads are used.

The system must validate quantity, price and required information on the server before payment.

## 7. NECO scratch cards and examination tokens

Allow the administrator to create a simple listing for NECO scratch cards, examination tokens and similar products.

The listing should support:

- Product name
- Description
- Image
- Price
- Stock or availability
- Quantity selection
- Delivery method
- Optional offers
- Custom customer questions, if required

The customer selects the required quantity and proceeds to checkout. The administrator must be able to configure the price and delivery process.

## 8. Coupons and offers

Provide a central coupon and offer management area.

Support:

- Percentage discounts
- Fixed-amount discounts
- Product-specific coupons
- Category-specific coupons
- Minimum order values
- Expiry dates
- Usage limits
- Promotional and campaign codes

Customers should be able to enter a coupon during checkout and see the recalculated total immediately.

The server must validate coupons and calculate the final discount. Prevent invalid, expired or overused coupons from being applied.

## 9. Custom questions and checkout forms

Allow the administrator to create questions for each individual listing or configurable package.

Supported field types should include:

- Short text
- Long text
- Number
- Email
- Phone
- Dropdown
- Radio buttons
- Checkboxes
- Date
- File upload

Each question should support required/optional status, label, help text, validation rules, selectable options and display order.

Only show questions relevant to the listing or options selected by the customer. Save every answer against the correct order item so the administrator can clearly identify which answers belong to which purchased service or product.

## 10. Pricing engine

Build a reusable pricing engine that supports:

- Fixed prices
- Per-unit pricing
- Per-person pricing
- Quantity-based pricing tiers
- Duration-based pricing
- Package pricing
- Add-on pricing
- One-time and recurring charges
- Custom quotations

The administrator must be able to configure the pricing model and amounts for each listing or option.

The frontend should update estimates when customers change their selections. However, the server must independently validate all selected options and recalculate the final amount before payment. Never trust a price submitted by the browser.

Show customers a clear breakdown of the package price, domain, hosting, add-ons, quantity, discounts and final total.

## 11. Digital files and links in the admin interface

This requirement applies throughout the admin dashboard wherever files, images or links are relevant.

- Selecting **Add Link** must reveal an actual URL field and a title/label field.
- Selecting **Add File** must reveal a real file picker and upload interface.
- Selecting **Add Image** must reveal an image upload or media selection interface.
- Selecting **Add Multiple Files** must allow multiple files where supported.

These must be functional controls, not decorative buttons. The administrator must be able to view, edit, replace and remove saved links and uploaded files.

Show upload progress, validation errors and success/failure messages. Validate file type and size, use secure storage and prevent unauthorised access to private or paid files.

Apply this consistently to course materials, digital products, service deliverables, order delivery and other relevant content sections.

## 12. Compact admin dashboard

Keep marketplace administration compact and easy to navigate. Do not make the administrator scroll through one long page to find basic functions.

Use a collapsible sidebar, grouped sections, tabs, drawers or modals where appropriate.

Suggested marketplace navigation:

- Listings: Courses, Digital Products, Packages, Services, Tokens
- Categories
- Domains & Hosting
- Pricing & Add-ons
- Coupons & Offers
- Orders

The listing editor should use a clear step-by-step or tabbed layout. Show fields dynamically based on listing type and selected options. Keep advanced settings collapsible without hiding essential actions.

The dashboard must be responsive and usable on mobile devices.

## 13. Marketplace customer experience

The public Marketplace should display all published and available listings with:

- Clear categories
- Search and filtering
- Product or service images
- Descriptions
- Prices or quote-required labels
- Available package options
- Offers where applicable
- Clear purchase or enquiry actions

Customers should be able to configure packages, choose quantities, select add-ons, answer required questions, upload requested files, add items to cart and check out.

The marketplace should show a clear price breakdown before payment. Do not display unpublished, unavailable or admin-only options.

## 14. Orders and fulfilment

Store the exact customer selections and transaction details for every order, including:

- Listing and selected package
- Domain and hosting selections
- Add-ons
- Quantity and pricing model
- Custom question answers
- Customer-uploaded files
- Coupon and discount
- Payment reference and status
- Delivery method and delivery records
- Affiliate attribution and commission eligibility

Provide the administrator with a clear order view and tools to process, update and fulfil orders.

Support secure digital delivery for courses, themes, plugins and other downloadable products.

## 15. Payments and affiliate commission

Continue using the existing Paystack checkout integration.

Validate the order and calculate its price on the server before initiating payment. Verify payment through trusted server-side verification and validated webhooks. Only mark an order as paid after successful verification.

Use the existing affiliate programme and its configurable commission rules. The default commission can be 10% where applicable, but the administrator must be able to configure global, category and individual listing rates.

**Hosting and domain amounts are non-commissionable and must receive zero affiliate commission.** Calculate commission only on eligible order components and preserve the rate and calculation used for each transaction.

## 16. Technical implementation

Before changing the existing website, inspect the current codebase, WordPress setup, authentication and Paystack integration.

Build this as a modular system with:

- Listing-type configuration
- Product and package options
- Pricing engine
- Custom form builder
- Domain and hosting inventory
- Cart and checkout
- Order management
- Digital delivery

Use AJAX or Fetch for smooth listing creation, editing, search, filtering, cart updates, checkout interactions, uploads and dashboard operations. Provide loading states, validation messages, empty states and success/error notifications.

AJAX is not a security boundary. Enforce authentication, permissions, validation, price calculations and payment checks on the server.

Use appropriate database structures for transactional records. Avoid storing the entire order, payment and commission system as unstructured generic metadata.

## 17. Design and quality expectations

Act as an exceptional senior software developer, product architect, UI/UX designer and animator.

Create a premium, modern and coherent experience across the Marketplace and admin dashboard. Use thoughtful typography, spacing, hierarchy, responsive layouts, purposeful animations and smooth micro-interactions.

Animations should enhance the experience without slowing down the website or distracting users.

Inspect and preserve existing working features unless explicitly instructed otherwise. Do not use fake data, dead buttons or controls that only look functional. Test the complete journey from creating a listing in the admin dashboard to customer selection, checkout, payment verification and delivery.

## 18. Core architectural recommendation

Do not build a separate marketplace system for every product category. Build **one flexible marketplace engine with different listing types**.

Use:

1. **Listing types** to determine the appropriate creation form.
2. **Configurable options** for packages, domains, hosting and add-ons.
3. **A pricing engine** for fixed, per-person, quantity and option-based pricing.
4. **A custom form builder** for customer questions and uploads.
5. **A digital delivery system** for uploaded files and external links.
6. **An order engine** to preserve the customer's exact selections and answers.

This structure should make it possible to add new courses, plugins, themes, services and packages through the admin dashboard without rebuilding the Marketplace each time.
