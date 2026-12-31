# Quiz 4 – Payment Gateway Integration (Restaurant App)

**Student:** Shehroz Ahmad (9362) · CS375 Mobile Application Development · Dr. Sadaf Tanveer

## What was built
Online payment for restaurant orders, in **sandbox (test) mode** – no real money moves.

- **Gateway used for the demo:** Braintree (PayPal) sandbox, merchant account in **PKR**
- **Also integrated:** JazzCash Mobile Wallet and Safepay hosted checkout (switch with `PAYMENT_GATEWAY` in `server/.env`).
  Their sandboxes could not be used: the JazzCash sandbox has been unreachable since 28 Dec 2026, and Safepay requires an NTN / FBR certificate for a dashboard account.

## Flow
1. Customer places an order in the app → opens the order → **Pay with Braintree**.
2. The server creates a **one-time checkout link** (random token, valid 15 minutes) and the phone's browser opens the card form (Braintree Drop-in).
3. The card is turned into a one-time nonce by Braintree; the server charges it for the **order total saved on the server** (never an amount sent by the phone).
4. The order is marked **Paid** with the Braintree transaction ID; the app shows it on the next refresh.

## Security
- Amount always comes from the database, not from the client.
- Checkout link is single-use and expires; the login token is never put in a URL.
- Only the order's owner can start a payment; paid / cancelled orders cannot be paid again.
- API keys live only in `server/.env` (not on GitHub).

## Test result
| | |
|---|---|
| Order | #4E4577 – Rs 1,704 |
| Transaction ID | `qyjk7kqj` |
| Amount in Braintree | Rs 1,704.00 PKR, Sale, Submitted For Settlement |
| Test card | Visa 4111 1111 1111 1111 (Braintree test card) |

## Screenshots
| # | Screen |
|---|---|
| 1 | `screenshots/01_card_form.png` – card form (Braintree sandbox) |
| 2 | `screenshots/02_payment_successful.png` – payment successful with transaction ID |
| 3 | `screenshots/03_app_order_paid.png` – order shows **Paid**, ref qyjk7kqj |
| 4 | `screenshots/04_braintree_dashboard_pkr.png` – transaction in the Braintree dashboard (PKR) |
| 5 | `screenshots/05_wrong_card_error.png` – error handling: non-test card rejected |
| 6 | `screenshots/06_app_payment_failed.png` – app shows the failed attempt and lets the customer retry |

## Code
- `server/services/braintree.js`, `server/controllers/paymentController.js`, `server/routes/paymentRoutes.js`
- `src/screens/OrderTrackingScreen.js`, `src/api/services.js`
