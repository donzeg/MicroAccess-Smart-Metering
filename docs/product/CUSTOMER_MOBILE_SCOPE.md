# MicroAccess Smart Metering customer app

Proposed first release for Android and iOS using one Flutter project. The customer portal defines the feature set. The app adds dark mode, secure device unlock and mobile navigation. The checklist below describes planned work.

## 1. Navigation and appearance

- [ ] Provide five bottom tabs for Meters, Buy credit, History, Reports and More. Keep a notification bell with an unread count in the header.
- [ ] Place Settings, Support, About, Privacy, Terms, version information and sign-out under More. Include CodeNova developer information and the configured customer support contact.
- [ ] Use the existing MicroAccess logo, navy and blue colours, typography, spacing and meter cards. Load the company name and logo from the backend, with the existing fallback.
- [ ] Support Light, Dark and Follow device. Remember the choice across restarts and apply it to sign-in, the lock screen, charts, forms, dialogs and status indicators.
- [ ] Support larger text, screen readers, accessible chart descriptions and status labels that remain readable without colour. Format amounts in naira, energy in kWh and timestamps in WAT.

## 2. Sign-in and device access

- [ ] Sign in with the registered email address. For first-time registration, also accept the issued meter number.
- [ ] Request and verify the six-digit email code, show the 10-minute expiry, allow resending or changing the address, and provide sign-in help.
- [ ] After verification, set and confirm a six-digit app PIN. Offer fingerprint or face unlock where available, with the app PIN as fallback.
- [ ] Lock on reopening and after the agreed background timeout. Protect the app preview in the phone's recent-apps screen. Limit repeated PIN attempts.
- [ ] Add a renewable device session to the backend. The current customer token expires after six hours. Store the device credential securely and renew the short-lived token without asking for a new code during normal use.
- [ ] Reverify after sign-out, a forgotten PIN, an unrecognised device or revoked access. Support changing the PIN, turning biometrics on or off, and signing out this device.
- [ ] Honour account suspension and the existing administrator action to sign out all sessions. Check revocation during renewal and authenticated requests.
- [ ] Resume the requested meter, purchase, report or support case after sign-in or unlock, subject to account access.

## 3. Meters

- [ ] List assigned meters and switch between them. Add another issued meter linked to the account. Show ended assignments and their history, with top-ups restricted to active meters.
- [ ] Show account name, issued meter number, latest balance, available energy, tariff, last reading, last top-up and retrieval time.
- [ ] Distinguish provider-reported kWh from calculations based on credit and tariff. Identify stale balances, unavailable data and partial readings.
- [ ] Display the seven-day usage chart with gaps for missing readings. Link to detailed usage, low-balance alerts, support and purchases.
- [ ] Allow refresh and display the current order when a top-up needs attention. Offer Buy again when eligible.

## 4. Buy credit and track payments

- [ ] Select an eligible meter. Offer ₦5,000, ₦7,000, ₦10,000 and custom amounts. Show the current tariff and estimated units.
- [ ] Review the meter, customer, amount, tariff and estimated kWh before submitting. Allow amount changes and enforce current server limits and tariff checks.
- [ ] Show the payment method and availability supplied by the server. The current deployment offers manual bank transfers.
- [ ] Display bank, account name, number and amount. Let the customer copy the details and report the sender name and transfer reference. Support corrections when requested.
- [ ] Support hosted Paystack checkout when enabled. Return to the correct purchase after checkout, with a web fallback. Verify payment and credit on the server.
- [ ] Keep one order ID for a purchase across retries. Recover pending orders when the app restarts or the connection drops.
- [ ] Show awaiting payment, reported, review, closed, confirmed with credit pending, credit review, credited and refund states. Show payment and credit timestamps, balance after credit when available, refunds and meter reversals.
- [ ] Refresh pending orders while visible. Allow customers to resume a transfer, track payment, download a completed receipt and open a support case for the order.

## 5. Purchase history, reports and receipts

- [ ] Search by order reference and filter by meter, status and date range. Clear filters and page through results.
- [ ] Open purchase details and repeat an eligible purchase with the previous amount prefilled for review.
- [ ] Show daily, weekly and monthly consumption for the selected meter and date range. Indicate partial periods and missing readings.
- [ ] Display meter statements with transaction dates, descriptions, references, amounts and balances. Respect the account's assignment period.
- [ ] List completed receipts by meter and period. Preview, download, share and print the server-generated usage reports, statements and receipts as PDFs.

## 6. Notifications and customer preferences

- [ ] Show unread and all notifications, timestamps, unread count and links to the relevant item. Mark individual messages or all messages as read.
- [ ] Configure a low-balance amount for each active meter or disable the alert.
- [ ] Preserve optional emails for low balances, delayed readings and site notices, monthly usage summaries, purchase receipts and support replies.
- [ ] Proposed mobile addition for the first release is opt-in push notifications for low balances, payment and credit updates, site notices and support replies. Add device registration, notification preferences and links into the app. Keep sensitive data out of lock-screen previews.

## 7. Support

- [ ] List support cases and their status. Open a case for a meter or a specific purchase and display the conversation.
- [ ] Let the customer reply where allowed and download attachments. Accept photos, screenshots, receipts and PDFs from the phone.
- [ ] Validate JPEG, PNG and PDF attachments against the current 480 KB limit. Offer image compression and clear feedback for oversize files.

## 8. Private testing over Tailscale

- [ ] Use a configurable test API address for both platforms. The customer web portal runs on port 4273, while the customer API is under /api/v1/customer-portal on port 3000.
- [ ] Provide a private HTTPS route for the customer API. The current Tailscale Serve root already has a proxy, so preserve it and use a separate route or port. Limit the mobile route to customer endpoints.
- [ ] Verify the route from both test phones on mobile data with Tailscale connected. Check sign-in, reports, PDF downloads, uploads and payment tracking.
- [ ] Show a clear connection message and Retry when the server is unavailable. Preserve pending purchase references and check their status after reconnection. Keep the sign-in state on a connectivity failure.
- [ ] Test with Tailscale disconnected, with the home server offline and after restarting the app. Confirm a retry cannot duplicate a top-up.
- [ ] Use a separate test account and controlled payment data. Confirm the intended payment and meter-credit environment before testing a real transfer.
- [ ] Keep the web portal, administrative controls and provider credentials on the server. Set up a separate production API address before onboarding customers outside the private network.
- [ ] If Paystack is enabled, provide a reachable webhook endpoint for Paystack and a verified payment-return route for customers. Test both independently of the private phone connection.

## 9. Device testing and release

- [ ] Build a signed Android test package and an iOS test build using macOS and Xcode. Test on real devices with and without biometric enrolment.
- [ ] Test revoked sessions, PIN recovery, background locking, multiple meters, changed tariffs, pending payments, partial readings and support attachments.
- [ ] Check every screen in light and dark modes and compare results against the web portal for the same test account.
- [ ] Prepare app icons, launch screen, release version, privacy disclosures, support information, store listings and distribution accounts.

## Recommended build sequence

1. Private HTTPS API, device sessions, PIN and biometric unlock, navigation and both themes.
2. Meters, manual transfer, payment tracking and receipts on both phones.
3. History, reports, notifications, preferences, support and conditional Paystack checkout.
4. Device testing, parity review and release preparation.

## References

- [Tailscale Serve](https://tailscale.com/docs/reference/tailscale-cli/serve)
- [Flutter local authentication](https://pub.dev/packages/local_auth)
- [Flutter deep links](https://docs.flutter.dev/ui/navigation/deep-linking)
- [Flutter iOS builds](https://docs.flutter.dev/deployment/ios)
- [Paystack payment verification](https://paystack.com/docs/payments/verify-payments/)
- [Paystack webhooks](https://paystack.com/docs/payments/webhooks/)
