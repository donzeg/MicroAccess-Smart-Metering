# MicroAccess customer website

The customer site is a separate SvelteKit application. Its default port is 4273 when started through the repository's process configuration. It calls MSM's backend from the server. The existing management application holds the **Prepaid purchases** register and customer meter assignments.

## Registration

1. In MSM, open **Prepaid purchases → Customer meter assignments**. Issue the digital number against the physical SteamaCo meter and the customer's email. Both a valid SteamaCo assignment and control type AUTOC are required.
2. Give the digital number and customer website address to the customer. They register with that number and the assigned email, then enter their emailed code.
3. Registered customers sign in with their email and a fresh code. From **Your meters**, they can add another issued number assigned to their verified email.

## Manual bank transfers

When Paystack is inactive, customers select a meter and send a purchase from the customer website. The order displays the collection account and the requested amount. Customers use **Payment made** to submit the sender’s name and bank transfer reference.

In **Prepaid purchases**, open the order with **Awaiting confirmation**. Verify the sender, amount and reference against the collection account statement. Enter the exact amount and statement reference, then choose **Approve and credit meter**. MSM records who approved the transfer and uses each bank reference once. Purchase history shows the result after the SteamaCo ledger confirms the credit.

## Deployment settings

Install and build the customer site with `npm ci` and `npm run build` from this directory. Configure a dedicated HTTPS hostname for the customer site and forward it to the customer process on port 4273. The development environment example shows the loopback settings.

- In the backend environment, set `RESEND_API_KEY` and `MSM_CUSTOMER_EMAIL_FROM` using a verified Resend sender.
- For manual transfers, configure `MSM_CUSTOMER_TRANSFER_BANK`, `MSM_CUSTOMER_TRANSFER_ACCOUNT_NAME`, and `MSM_CUSTOMER_TRANSFER_ACCOUNT_NUMBER` in the backend.
- Set `MSM_CUSTOMER_ORIGIN` to the customer site's public HTTPS origin in the backend and when starting the customer process.
- Configure the Paystack online checkout for bank transfer and a reachable HTTPS webhook at `/api/v1/customer-portal/paystack/webhook` on the backend gateway. Use the signing secret from the live Paystack configuration. A legacy signature is accepted only when a separate webhook signing secret is absent and Paystack sends the legacy header.
- Configure a live `PAYSTACK_SECRET_KEY` in the backend. Set `MSM_CUSTOMER_PAYMENTS_ENABLED=true` when the account, webhook, and SteamaCo posting access are ready for a live purchase.
- The backend applies the customer portal and manual transfer migrations at startup. It stores customer assignments, email challenges, and purchase records independently of the earlier pilot tables.

Payment is verified by Paystack reference, amount, currency, channel, and live domain. The queue stores a posting attempt before sending a SteamaCo transaction. On an uncertain result, it checks the provider ledger for that reference and the MSM register shows the order for review. The receipt shows the confirmed naira credit and its kWh equivalent at the purchase tariff.
