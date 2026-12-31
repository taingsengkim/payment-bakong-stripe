# Payment Service · Bakong KHQR and Stripe

## Docker Compose

Start Docker Desktop and run the following commands in PowerShell.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --build --wait
```

Open http://127.0.0.1:8001/docs. Compose starts the API and a persistent PostgreSQL database. It uses the service name postgres inside the Docker network and connects to the host's Spring Order Service on port 9092. Set CONTAINER_ORDER_SERVICE_URL to override that address. The API uses port 8001 so it can run alongside the local Python server on port 8000.

Set the Bakong token, registered email and receiving account in .env. Keep this file private. After changes, run `docker compose up -d` to apply the new environment. The example database credentials are for local development.

## Run with uv on Windows

Use Python 3.13, uv and Node.js. PostgreSQL still runs in Docker. Only the payment service runs on Windows. From the project directory in PowerShell, prepare the project once:

```powershell
uv sync
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm --prefix checkout ci
npm --prefix checkout run build
```

Then start it on port 8001, which is the address IAM accepts for sign-in. Stop the payment container first, because both use this port.

```powershell
docker compose stop payment
docker compose up -d postgres
uv run python run.py --port 8001
```

Open http://127.0.0.1:8001/checkout/ for the store and http://127.0.0.1:8001/docs for Swagger. Press Ctrl+C to stop. Restart the command after editing Python code or .env, and run the npm build again after editing the website.

DATABASE_URL in .env.example points to the Compose database. To use another PostgreSQL server, change it and create the database first. FastAPI creates its tables on startup. If Windows blocks the bundled PostgreSQL driver, run.py uses the client from an installed PostgreSQL.

## Bakong Open API · Section A

Open [Swagger on port 8001](http://127.0.0.1:8001/docs) or [the local Python server](http://127.0.0.1:8000/docs). Expand **Bakong diagnostics** to try the ten POST operations. Each local `/api/bakong/<name>` calls the corresponding Bakong `/v1/<name>` through the async httpx client. The payment routes have their own group.

| # | POST under /api/bakong/ | Request body |
|---|---|---|
| 1 | renew_token | No body. Set BAKONG_EMAIL on the server. |
| 2 | generate_deeplink_by_qr | `{"qr":"<KHQR text>"}` with optional sourceInfo |
| 3 | check_transaction_by_md5 | `{"md5":"<32 hex digits>"}` |
| 4 | check_transaction_by_hash | `{"hash":"<64 hex digits>"}` |
| 5 | check_transaction_by_short_hash | `{"hash":"8465d722","amount":1.25,"currency":"USD"}` |
| 6 | check_bakong_account | `{"accountId":"shop@bank"}` |
| 7 | check_transaction_by_instruction_ref | `{"instructionRef":"00001234"}` |
| 8 | check_transaction_by_external_ref | `{"externalRef":"DEV123456ZTH"}` |
| 9 | check_transaction_by_md5_list | `["<MD5 1>","<MD5 2>"]` |
| 10 | check_transaction_by_hash_list | `["<full hash 1>","<full hash 2>"]` |

Use your own values. The list endpoints accept 1â€“50 strings per call. For a quick test, generate a QR, copy the `X-KHQR-MD5` response header and paste it into operation 3. A lookup before payment can return `responseCode: 1` with `errorCode: 1` for a missing transaction. The diagnostics only query Bakong. Use the payment status route to verify and record a payment.

The local launch commands enable diagnostics. Set `BAKONG_DIAGNOSTICS=false` in .env for Docker or in the shell before running `run.py` to disable the group. The registered email and access token stay on the server. An authenticated request that receives HTTP 401 triggers a renewal and one retry.

The service counts up to 100 outgoing Bakong requests per Cambodia calendar day, including retries and renewals. With PostgreSQL, the limit is shared by instances using that database. Without a database, the counter is local to each process and resets on restart. Bakong may also enforce its own limits.

## Test the QR generator

```powershell
$body = @{ account_id = "shop@bank"; currency = "KHR"; amount = 100; bill_number = "DEMO001" } | ConvertTo-Json
$response = Invoke-WebRequest http://127.0.0.1:8000/generate-qr -Method Post -ContentType application/json -Body $body -OutFile demo.png -PassThru
$response.Headers["X-KHQR-MD5"]
```

For the Compose API, use port 8001 in the example above. Use a registered receiving account for a real bank test. Each QR expires after five minutes. USD supports two decimal places and KHR requires a whole number. The generator encodes TLV fields, appends CRC-16/CCITT-FALSE and computes MD5 over the complete string. The MD5 identifies the lookup. A successful payment also requires the correct receiver, currency and amount.

## Payment requests

Run the Spring Order Service on port 9092 or set ORDER_SERVICE_URL. Its GET /api/orders/{id} returns price, currency and orderStatus. The order must already exist and be PENDING. Set orders.currency on Spring for the shop's currency. It defaults to USD.

```http
POST /api/payments
Content-Type: application/json

{"order_id":"<order UUID>","method":"BAKONG"}

GET /api/payments/<payment id>/qr
GET /api/payments/<payment id>

POST /api/payments/check-batch
Content-Type: application/json

{"payment_ids":["<payment id>","<another payment id>"]}
```

The service checks pending payments at most once per minute until expiry. The first status request at or after expiry performs a final check. Use batches of up to 50 to conserve the 100 daily requests. The diagnostic GET /check-md5?md5=<digest> calls Bakong directly and does not change stored payments.

## Project structure

- `app/main.py` starts the service, manages shared resources and registers routers.
- `app/routers/` defines the HTTP endpoints and PNG responses.
- `app/schemas/` contains Pydantic models for API requests, responses and upstream data.
- `app/services/payments.py` creates payments and checks their status, including batch verification.
- `app/clients/` contains separate Bakong, Stripe and Spring Order Service clients.
- `app/models/payments.py` defines the PostgreSQL table. `app/database.py` manages the engine and session factory.
- `app/config.py` reads environment settings. `app/dependencies.py` supplies request-scoped sessions and shared clients.
- `khqr/` contains the QR encoder, CRC, MD5 and PNG generation.

The ten Bakong methods are in `app/clients/bakong.py`. The storefront uses the Spring services from [micro-project](https://github.com/taingsengkim/micro-project).

## Full storefront

Start the Spring checkout services using the companion project's instructions. Set ORDER_PAYMENT_SECRET to the same private value in both .env files. For order-based checkout, start the payment service with Docker Compose and go to [the storefront](http://127.0.0.1:8001/checkout/). Sign in using the account registered with the running IAM service. The current my-iam service listens on port 9000. For the earlier class-code profile on port 39000, set IAM_ISSUER=http://localhost:39000 and CONTAINER_IAM_URL=http://host.docker.internal:39000 in .env. Choose the USD 0.50 ISTAD sticker for a small payment test.

The website uses OAuth authorization code with PKCE. The payment service checks the JWT signature, issuer, audience, expiration and payments scope. Spring verifies order ownership. The browser submits product IDs and quantities. Spring calculates the total, saves the order and supplies the price to FastAPI. Verified payments update the order through the authenticated internal callback. The webhook itself uses Stripe's signature.

For an authenticated API request, send the IAM access token as a Bearer token. The order ID is the id returned by POST /api/shop/orders.

```http
POST /api/shop/orders
Content-Type: application/json
Authorization: Bearer <access token>

{"items":[{"productId":"f8a2d153-9b79-4e45-95d7-1b3e3c8e7edb","quantity":1}]}

POST /api/payments
Content-Type: application/json
Authorization: Bearer <access token>

{"order_id":"<order UUID>","method":"STRIPE","ui_mode":"elements"}
```

Set CHECKOUT_DEMO=false to require real Spring orders. For a public deployment also disable the local diagnostics and use a registered HTTPS callback. Bakong requires matching receiver credentials and API environment. The test server is for test accounts.

### Website structure

The website in `checkout/` uses React with React Router for pages, TanStack Query for server data and Vite for builds.

| Page | Address |
|---|---|
| Products and cart | /checkout/ |
| Product details | /checkout/products/{product_id} |
| Checkout and result | /checkout/orders/{order_id} |

- `src/router.jsx` lists the routes. IAM and Stripe return to `/checkout/`, and its loader opens the right page.
- `src/pages/` has one component per page and `src/components/` has the shared parts.
- `src/hooks/` loads products, the profile and the checkout. `src/context/` holds the cart.
- `src/lib/` has the API client, sign-in, session and formatting helpers.
- `src/locales/` has the English and Khmer texts. Khmer uses the Kantumruy Pro font. Add new text to both files.
- `public/images/products/` has the default product images. Spring links to them until an admin uploads a photo. Photo sources and licenses are in `public/images/credits.txt`.

**View profile** in the account menu opens the profile page in the IAM dashboard.

To work on the website, start the payment service, then run these commands in `checkout/`. Sign-in returns to port 8001, so test signed-in pages there after `docker compose up -d --build`.

```powershell
npm install
npm run dev
npm run lint
```

### Add a product

Sign in with an account that has the `ADMIN` role and choose **Add product** in the store, or call the API. The payment service checks the role and forwards the request to `POST /api/products` in the Spring Business Service, which checks it again and saves the product. `businessId` is optional.

```http
POST /api/shop/products
Content-Type: application/json
Authorization: Bearer <access token>

{"name":"AirPods Pro","price":"249.00"}
```

Stripe needs an order total of at least USD 0.50.

### Product photos

Sign in with an account that has the `ADMIN` role in IAM and choose **Add photo** on a product. JPG, PNG and WebP files up to 5 MB are accepted. The service checks the role in the access token, resizes the photo to at most 1200 pixels, removes camera metadata and stores it as WebP in the payment database. It then saves the link in Business Service (`PUT /api/products/{id}/image-url`), which returns it as `imageUrl` with the product. Set `PRODUCT_ADMIN_ROLE` when running locally to use a different role.

| Method | Route | Access |
|---|---|---|
| GET | /api/shop/products/{product_id}/image | Public |
| PUT | /api/shop/products/{product_id}/image | Admin. Send the file as the request body. |
| DELETE | /api/shop/products/{product_id}/image | Admin |

```powershell
Invoke-RestMethod http://127.0.0.1:8001/api/shop/products/<product id>/image -Method Put -InFile photo.jpg -ContentType image/jpeg -Headers @{ Authorization = "Bearer <access token>" }
```

### Local webhook forwarding with Docker

Start the payment service on port 8001, then run the following from this project's directory. Stripe's Docker CLI is useful when the Windows executable is unavailable.

```powershell
uv run python stripe_listener.py
```

The script uses your Stripe test key and forwards events to port 8001, so it works with uv and with Docker. It updates the private signing secret when required. After stopping the listener, run the script again to restore forwarding.


## Stripe test checkout

Use [the local checkout](http://127.0.0.1:8001/checkout/?order_id=demo-order) after running `docker compose up -d --build --wait`. The demo order uses a server-side total of USD 12.50. Use a fresh ID such as `demo-order-2` for a second test. Set `CHECKOUT_DEMO=false` for real Spring orders. The browser sends the order ID and payment method only.

Set `STRIPE_SECRET_KEY` (sk_test_ or rk_test_), `STRIPE_PUBLISHABLE_KEY` (pk_test_) and `STRIPE_WEBHOOK_SECRET` (whsec_) in the private .env file, then recreate the payment container. Use the same sandbox for all three. The signing secret must match the webhook delivery source. Keep the secret key and signing secret on the server.

```http
POST /api/payments
Content-Type: application/json

{"order_id":"demo-order","method":"STRIPE","ui_mode":"elements"}
```

The Stripe client uses API version 2026-03-25.dahlia. For local webhook forwarding, run the following with an authenticated Stripe CLI and use the signing secret from its output.

```powershell
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired --forward-to http://127.0.0.1:8001/api/payments/webhooks/stripe
```

The webhook checks the signature over the raw request body and matches the session, order, currency and amount. Only a paid event settles a payment. Use GET /api/payments/{id} to read its status. A declined card can retry in the open session. POST /api/payments/{id}/cancel expires an open Stripe session before permitting another attempt.

| Mode | Page owner | Customization | Use |
|---|---|---|---|
| hosted_page | Stripe | Branding and settings | Redirect to a ready-made checkout |
| embedded_page | Your website embeds Stripe Checkout | Branding and surrounding page | Show the full checkout within the site |
| form | Your website embeds CheckoutForm | Form appearance and surrounding page | Place the payment form next to your own summary |
| elements | Your website arranges individual Stripe Elements | Layout, styling and submit flow | Combine Bakong and Stripe on one custom page |

The last three modes are available from the checkout selector. Elements is the default. Use Stripe test cards with a future expiration date and any three-digit CVC.

- 4242 4242 4242 4242 for success.
- 4000 0000 0000 0002 for a decline.
- 4000 0025 0000 3155 for authentication.

[Stripe test cards](https://docs.stripe.com/testing) · [Checkout modes](https://docs.stripe.com/changelog/dahlia/2026-03-25/updates-available-checkout-session-ui-modes)

## Stripe sandbox endpoints

In [Swagger](http://127.0.0.1:8001/docs), expand **Stripe sandbox**. The local launch commands enable these endpoints. Set `STRIPE_DIAGNOSTICS=false` in Compose or the shell before starting the service to hide the group. Only Stripe test keys are accepted.

```http
POST /stripe/checkout-sessions
Content-Type: application/json

{"order_id":"demo-order-2","ui_mode":"elements"}
```

This uses the same order lookup and duplicate-payment protection as POST /api/payments. It returns a local payment `id`, a Stripe `stripe_session_id` beginning with `cs_test_`, and the client secret for mounting the checkout. Use a fresh demo order ID to try another mode.

| Method | Route | Purpose |
|---|---|---|
| GET | /stripe/checkout-sessions | List sessions |
| GET | /stripe/checkout-sessions/{session_id} | Inspect the Stripe session and payment status |
| GET | /stripe/checkout-sessions/{session_id}/line-items | List the items in that session |
| GET | /stripe/payment-intents | List Payment Intents, optionally by customer |
| GET | /stripe/payment-intents/{payment_intent_id} | Inspect a Payment Intent |
| GET | /stripe/payment-intents/{payment_intent_id}/refunds | List refunds |
| GET | /stripe/customers/{customer_id} | Inspect a customer |
| GET | /stripe/customers/{customer_id}/payment-methods | List saved card brands and last four digits |
| GET | /stripe/products | List products |
| GET | /stripe/prices | List prices |
| GET | /stripe/setup-intents/{setup_intent_id} | Inspect a Setup Intent |

List routes accept `limit` (1–100) and `starting_after`. Stripe amounts use minor units, so USD 12.50 appears as 1250. Use the local ID with GET /api/payments/{id} to see the status recorded by the webhook. Stripe lookup responses omit client secrets and never update the stored payment.
