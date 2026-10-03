# MSN email setup

MSN forwards messages to **cosanatlas@gmail.com** using the server-side Vercel function at `/api/contact`. There is no visitor account, stored conversation, or live chat. The visitor's email is the message's reply address. Secrets stay on the server, and missing credentials return an honest unavailable state.

## Free accounts and domain configuration

1. Create a free [Resend account](https://resend.com/pricing). As checked October 3, 2026, its transactional free plan includes 3,000 emails per month and 100 per day. Stay on Free; no paid subscription is required.
2. [Add a sending domain in Resend](https://resend.com/docs/dashboard/domains/introduction), such as `atlascosan.com` or a sending subdomain. Add the exact SPF/DKIM DNS records displayed by Resend at your existing domain provider. Do not replace unrelated DNS records or existing receiving-mail settings. Wait until Resend reports the domain as verified.
3. Create an API key with sending access to that domain. Set these server-side environment variables in your existing Vercel project's settings:

   | Variable | Value |
   | --- | --- |
   | `RESEND_API_KEY` | Your private Resend sending key |
   | `CONTACT_FROM` | A sender on the verified domain, e.g. `Atlas Portfolio <portfolio@atlascosan.com>` |

4. Redeploy to make new environment variables available. For a custom preview alias, set `CONTACT_ALLOWED_ORIGINS` to that full HTTPS origin; separate multiple origins with commas. Your production domain and Vercel's deployment/production URL environment variables are allowed automatically.

The default `resend.dev` test sender has account restrictions and is not a public production setup. Verify your own domain before relying on the form.

## Spam protection and persistent limits

The endpoint accepts only POST JSON from the allowed portfolio origins. It validates field types, message length, request size, a hidden `website` honeypot, and minimum form completion time. Those browser-facing checks reduce casual abuse; they are not a CAPTCHA or proof of identity. IP, email, and overall daily limits provide additional protection.

Without Redis credentials, the limits are **best effort, per warm function process**. They reset on cold starts and are not shared across Vercel instances. This mode is useful for development, but cannot guarantee a site-wide cap.

For shared limits, create one [Upstash Redis Free database](https://upstash.com/pricing/redis) and set:

| Variable | Value |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` | The database's HTTPS REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Its private read/write REST token |
| `CONTACT_REQUIRE_PERSISTENT_LIMIT` | `true` for production |

As checked October 3, 2026, the free plan includes 256 MB and 500,000 commands per month. Keep the database on Free and do not enable a paid upgrade. The implementation uses the [REST API](https://upstash.com/docs/redis/features/restapi) directly, with no Redis SDK or paid dependency. It stores only SHA-256 hashes in expiring counter keys, not message contents or raw email/IP addresses.

Limits count valid submission attempts, including failures, rather than only successful emails: 5 per IP per hour, 3 per email per hour, and 80 total per UTC calendar day. The daily cap leaves space below Resend's free daily quota when this site is the account's only sender. Resend's own account limits still apply, and quota use by other applications can make delivery fail sooner. The function trusts Vercel's overwritten forwarding headers only when running on Vercel; see [Vercel request headers](https://vercel.com/docs/headers/request-headers).

If a configured Redis service fails or exceeds its quota, sending fails closed with a temporary-unavailable response. It does not silently switch to weaker limits. An incomplete Redis configuration also fails closed. No persistent database is mandatory for the interface itself, and direct email remains available.

## Submission and retry contract

Send `POST /api/contact` with `Content-Type: application/json` and:

```json
{
  "name": "Visitor Name",
  "email": "visitor@example.com",
  "message": "I would like to discuss a backend engineering role.",
  "website": "",
  "startedAt": 1791000000000,
  "requestId": "795cf2fa-505d-4ffb-bcf5-e11689c3ce6f"
}
```

`startedAt` is `Date.now()` when the form opens, not the send-button time. Allow at least 1.5 seconds; submissions expire after 24 hours. `requestId` is `crypto.randomUUID()` for that message. Keep the same request ID and exact payload if retrying an uncertain send. Generate a new ID when the visitor changes the message or starts another one.

Resend uses the request ID as an [idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys), preventing repeated delivery of the same request within its 24-hour retention window. A retry with changed contents and the same ID fails rather than sending a different email. Rate limits still apply to retries. The function has a 10-second provider-request timeout; a timeout can mean acceptance is unknown, so the UI must preserve the message and request ID.

Successful API responses mean Resend accepted the message for delivery, **not that Gmail has confirmed arrival**. The application reports success only after receiving a successful provider response with an email receipt. There are no fake success paths. Failures return `{ "ok": false, "error": "..." }` with 400, 403, 405, 415, 429, 502, or 503, and rate limits include `Retry-After`.

## Local verification and deployment

Copy `.env.example` to an untracked `.env.local` and fill in server settings only when testing real delivery. Do not commit keys or expose them using a `VITE_` prefix. `npm run dev` installs a local `/api/contact` middleware through `dev/contact-plugin.ts`; it loads server settings without placing them in the browser bundle. Restart the dev server after editing `.env.local`. Without credentials, submitting locally returns the same honest unavailable message as production. `npm run preview` serves the built static site without API functions; full production delivery runs on Vercel.

Automated endpoint tests mock outbound requests and send no email. To verify real delivery after configuration, send one message through MSN on a Vercel deployment, inspect the Resend status, confirm it arrives in the Gmail inbox, and confirm Reply targets the visitor. This live check requires configured accounts and DNS; it has not been performed as part of the local implementation.
