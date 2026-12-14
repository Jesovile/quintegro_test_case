# Checkout design

Approved 2026-12-14 · [Implementation and verification plan](../plans/2026-12-14-checkout.md)

## Goal and scope

A signed-in shopper can review an existing order, select delivery and payment, and explicitly confirm the displayed amount once. Checkout starts on `/runtime/order` and ends with a receipt that survives a reload. The React client uses the GraphQL order repository. The legacy REST API, cart editing, quantity persistence and ordinary order totals stay unchanged. Refunds, real payments, fulfillment and saving new contacts to the profile are out of scope.

## Acceptance criteria

| ID | Observable result | Tasks |
| --- | --- | --- |
| AC1 | Checkout opens the selected created order with its local quantities. Opening it sends no payment. | 1, 3, 4 |
| AC2 | Free costs $0. Express uses the current address rate. No pickup option appears. | 1, 3, 5, 7 |
| AC3 | The only payment choices are Card and PayPal. | 2, 3, 5 |
| AC4 | Applying a valid percentage code twice gives the original discount once. | 1, 3, 5 |
| AC5 | Valid contacts, delivery and payment suffice without a promo code. | 1–3, 5, 6 |
| AC6 | Confirmation charges the reviewed amount and preserves the chosen contacts, methods and paid lines on the selected order. | 1–3, 6, 7 |
| AC7 | Cancel leaves the order created. Only success sets the existing status spelling `submited`. | 2–4, 6 |
| AC8 | $100 with SAVE10 costs $90 on Free or $97.50 with a $7.50 Express rate. | 1, 3, 5–7 |
| AC9 | Unknown and expired codes show distinct reasons and the undiscounted total. Payment stays blocked until correction or removal. | 1, 3, 5, 6 |
| AC10 | Both delivery methods require valid contacts. The latest address and phone are selected independently and can be replaced or entered manually. | 1–3, 5–7 |
| AC11 | Double clicks and lost replies cannot cause a second charge. A definite decline retains contacts and permits a new card and attempt. | 2–4, 6 |
| AC12 | A saved or new test card and active or signed-out test PayPal sessions require separate confirmation. | 2, 3, 5–7 |

## User experience

The Delivery step shows the selected destination and phone, their source, searchable saved choices and separate change and add actions. Address changes invalidate rates. Loading, validation errors and retry actions explain why progress is blocked. The Payment step keeps the destination and amount visible. Back preserves edits. The summary sits beside the form on wide screens and stacks on narrow screens. Only successful orders show a receipt. All shopper-facing text is English.

## Contracts and invariants

See the [GraphQL schema](../../../backend/src/graphql/schema.ts) and [checkout service](../../../backend/src/services/checkoutService.ts). Operations require authentication and order access is owner-scoped.

| Operation | Input and outcome |
| --- | --- |
| checkoutProfile | Returns US states, recent addresses and phones, masked cards and PayPal session state. |
| deliveryOptions | AddressInput yields Free and Express prices in cents or field errors. A provider outage permits retry. |
| checkoutQuote | QuoteInput contains orderId, products, address, phone, delivery and optional promo. Returns a quote and checkId or a typed error. |
| prepareCard / authorizePayPal | A test card identifier or approval yields a short-lived token bound to the user and provider. Editing, switching or cancelling clears readiness. |
| checkout | CheckoutInput contains the reviewed quote input, checkId, expectedTotalCents, payment with method and token, and attemptId. Returns a receipt or error. |
| reconcileCheckout | orderId and attemptId retrieve the original outcome or query the same provider for status. |
| order / orders | Return receipt and pendingAttemptId. A paid order exposes an empty products list and independent receipt.items. |

**Input.** Require first and last names, line 1, city, a two-letter US state, country US and a five-digit ZIP or ZIP+4. Line 2 is optional. Preserve leading zeros. Normalize ten phone digits to +1. The delivery mock validates known routes and supports all 50 states. It cannot verify physical addresses.

**Pricing.** Match the exact nonempty set of order product IDs and prices, reject duplicates, and take integer quantities from 1 to 10 from the client snapshot. Reject fractional cents and totals outside GraphQL Int. A blank trimmed code means no promo. Codes expire after dueDate. Round the percentage discount once on merchandise, then add full delivery. For order-2, 149998 − 15000 + 1000 = 135998 cents.

**Review.** Ignore superseded responses. Recheck on Continue and before charging. The process-local HMAC binds the user, order, sorted lines, normalized contacts, delivery, code and breakdown. PRICE_CHANGED or ORDER_CHANGED requires a fresh review. An invalid promo triggers a display-only quote without the code.

**Recovery.** Lock per order before awaiting payment. A concurrent call returns BUSY. Save the attempt, provider key, input fingerprint and snapshot before calling pay. Replaying identical input returns its outcome. Reject changed input under the same attemptId. A decline allows a new attempt. Unknown outcomes remain pending and block deletion and new payments. After HTTP loss, read the order without cache. Display a receipt, reconcile a pending attempt, or retry the original input if no attempt is visible. Keep raw payment details and tokens out of receipts and attempt records.

**Durability.** Success records the receipt, status and outcome together. Each item stores title, amount and priceCents. The receipt also preserves address, phone, delivery, payment method, promo and quote. Guarantees last for one in-memory process until reset. The test server retains its 1500 ms delay and planned HTTP 500 every fifth request.

## Decision History

| Review | Decision and rationale |
| --- | --- |
| S1 | Copy paid lines into receipt.items. Rebuilding from the catalog loses local quantities and hiding lines prevents verification. |
| S2 | Reject 1.5 locally before requesting a sum or quote. Range clamping alone allows fractional GraphQL Int input. |
| S3 | Remove GraphQL submitOrder and guard deletion during execution, pending and success. A checkout-only lock left a bypass. |
| S4 | Order reset leaves promo expiry unchanged. Use fresh test data when SAVE10 expires. |
| S5 | Include structured address and phone in quoting and persistence. UI-only contacts could not be validated or recovered. |
| S6 | Replace a payment enum alone with method and token. Card and PayPal have separate preparation and payment providers. |
| S7 | Persist pending attempts before pay. A key written only after success cannot resolve a lost provider response. |
| S8 | Requote without a rejected code for display while retaining the error. Hiding the total prevented review. |
| S9 | Check the snapshot and breakdown twice. Equal totals can conceal changed quantities or prices. |

## Open questions

No unresolved design decisions at acceptance. Persistent storage, real provider integrations and recovery across restarts remain outside this test application.
