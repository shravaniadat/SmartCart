# UI checklist

Every element id, button, form and API call the pages depend on. Re-check it after any template or `app.js` change.
Baseline before this work (2026-12-17, `main` at 4535a5a): pytest 23 passed, `tests/e2e_browser.py` 22 of 22 steps.

## base.html

- [x] **Ids:** `live-dot`, `live-text`, `toast`

## login.html

- [x] **Ids:** `login-error`
- [x] **Form** `/login`: fields `csrf`, `password`
- [x] **Buttons:** Sign in

## customer.html

- [x] **Ids:** `cart-code`, `your-location`, `item-count`, `cart-total-top`, `cart-title`, `cart-count-bubble`, `reader-chip`, `weight-banner`, `cart-items`, `subtotal`, `bill-total`, `cart-status`, `checkout-error`, `checkout-btn`, `clear-btn`, `map-title`, `customer-map`, `checkout-modal`, `close-modal`, `modal-title`, `demo-qr-label`, `payment-qr`, `payment-amount`, `payment-order`, `payment-message`, `payment-done`, `payment-close`
- [x] **Buttons:** Checkout & pay, Clear cart, Close (icon), Back to cart

## admin.html

- [x] **Ids:** `admin-carts`, `admin-scans`, `admin-pending`, `admin-unknown`, `devices`, `devices-title`, `mute-toggle`, `hw-grid`, `carts`, `admin-map`, `cart-rows`, `location-form`, `location-cart`, `location-zone`, `reader-status`, `reader-form`, `reader-cart`, `demo-scanner`, `demo-form`, `demo-uid`, `demo-chips`, `scale-panel`, `weight-tag`, `w-measured`, `w-expected`, `w-allowed`, `tare-btn`, `calibrate-form`, `cal-grams`, `demo-scale`, `demo-follow`, `demo-weight-form`, `demo-grams`, `demo-mismatch`, `tags`, `tags-title`, `register-form`, `register-uid`, `scan-register-btn`, `register-product`, `scan-register-status`, `tag-count`, `tag-search`, `tag-rows`, `alerts`, `admin-events`, `payments`, `pending-orders`
- [x] **Form** `/logout`: fields `csrf`
- [x] **Form** `#location-form`: fields `cart_id`, `zone`
- [x] **Form** `#reader-form`: fields `cart_id`
- [x] **Form** `#demo-form`
- [x] **Form** `#calibrate-form`
- [x] **Form** `#demo-weight-form`
- [x] **Form** `#register-form`: fields `uid`, `product_id`
- [x] **Buttons:** Sign out, Update position, Assign reader, Test scan, Tare (empty cart), Calibrate, Set weight, Simulate unscanned item (+500 g), Scan to register, Save tag

## dashboard.html

- [x] **Ids:** `dash-revenue`, `dash-orders`, `dash-items`, `dash-carts`, `dash-pending`, `dash-week-total`, `dash-chart`, `dash-top`, `dash-recent`, `dash-low`, `dash-alerts`, `hw-grid`
- [x] **Form** `/logout`: fields `csrf`
- [x] **Buttons:** Sign out

## inventory.html

- [x] **Ids:** `inventory-skus`, `inventory-available`, `inventory-reserved`, `inventory-low`, `products-title`, `inventory-search`, `inventory-table-body`, `inventory-rowcount`, `add-product`, `product-form`, `product-zone`, `edit-panel`, `edit-form`, `edit-product`, `edit-price`, `edit-weight`, `edit-tol`, `restock`, `restock-form`, `restock-product`, `inventory-events`
- [x] **Form** `/logout`: fields `csrf`
- [x] **Form** `#product-form`: fields `name`, `sku`, `category`, `zone`, `price`, `stock`, `weight_g`, `tolerance_pct`, `emoji`
- [x] **Form** `#edit-form`: fields `product_id`, `price`, `weight_g`, `tolerance_pct`
- [x] **Form** `#restock-form`: fields `product_id`, `amount`
- [x] **Buttons:** Sign out, Add product, Save changes, Add to stock

## Buttons rendered by app.js

- [x] Demo product chips, Verify payment, Restock (dashboard), Re-activate (sold tag), Remove (tag), Register (unknown-tag alert), Edit (product row)

## API calls in app.js

- [x] `/api/admin/cart-location`
- [x] `/api/admin/confirm-payment`
- [x] `/api/admin/demo-scan`
- [x] `/api/admin/mute`
- [x] `/api/admin/reactivate`
- [x] `/api/admin/reader-cart`
- [x] `/api/admin/register`
- [x] `/api/admin/scale/calibrate`
- [x] `/api/admin/scale/demo`
- [x] `/api/admin/scale/tare`
- [x] `/api/admin/scan-register`
- [x] `/api/admin/scan-register/cancel`
- [x] `/api/admin/scan-register/start`
- [x] `/api/admin/state`
- [x] `/api/admin/unregister`
- [x] `/api/customer/<id>`
- [x] `/api/customer/<id>/checkout`
- [x] `/api/customer/<id>/clear`
- [x] `/api/dashboard/state`
- [x] `/api/inventory/product`
- [x] `/api/inventory/product/<id>`
- [x] `/api/inventory/restock`
- [x] `/api/inventory/state`
