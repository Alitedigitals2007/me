# FAWK

## Overview

This document captures all prompts, requirements, and behavior for the product and package setup wizard, plus the purchase phase.

---

## Setup Wizard — Product and Packages

### Purpose
Guide the user through creating a product and configuring its associated packages before purchase.

### Steps

1. **Product Details**
   - Product name
   - Product description
   - Product category
   - Product image/media
   - SKU / identifier

2. **Package Configuration**
   - Add one or more packages
   - Package name
   - Package description
   - Package price
   - Billing interval (one-time, monthly, yearly, etc.)
   - Features included per package
   - Set a default package

3. **Review**
   - Summary of product and all packages
   - Edit or remove packages
   - Reorder packages

4. **Publish / Save**
   - Save as draft or publish live
   - Confirmation

### Prompts / UI Copy
- "Create your product"
- "Add package"
- "Package name"
- "Price"
- "Billing interval"
- "Set as default"
- "Review and publish"
- "Product published successfully"

---

## Purchase Phase

### Behavior
There is **no add to cart button** at the purchase phase.

### Flow
1. User selects a package from the product page.
2. User proceeds directly to checkout/purchase.
3. No intermediate cart step — selection goes straight to purchase.

### UI Copy
- "Buy now" / "Purchase" (in place of add to cart)
- "Proceed to checkout"
- "Complete purchase"

### Notes
- Remove/hide any "Add to cart" action on the product/package purchase screen.
- Package selection triggers immediate checkout flow.

---

## All Prompts (Captured)

| Area | Prompt / Copy |
|------|---------------|
| Product setup | Create your product |
| Product setup | Product name |
| Product setup | Product description |
| Product setup | Product category |
| Package setup | Add package |
| Package setup | Package name |
| Package setup | Package price |
| Package setup | Billing interval |
| Package setup | Set as default package |
| Review | Review and publish |
| Publish | Product published successfully |
| Purchase | No add to cart button at purchase phase |
| Purchase | Buy now / Proceed to checkout |
| Purchase | Complete purchase |
