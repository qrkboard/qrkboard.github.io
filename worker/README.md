# Feedback Worker

Receives the form on `feedback.html` and files a GitHub issue in `qrkboard/feedback`.

1. Create the public repo `qrkboard/feedback` (issues on).
2. Create a fine-grained token for that repo only: Issues, read and write.
3. In `worker/`: `npx wrangler deploy`, then `npx wrangler secret put GITHUB_TOKEN`.
4. Put the Worker's URL in `ENDPOINT` at the top of the script in `feedback.html`.
5. Optional: add Cloudflare Turnstile and `npx wrangler secret put TURNSTILE_SECRET`.

## Support reports

The board's Report a problem card posts its masked log to `/report` and shows a code like `QRK-7F3K`. The code is kept for 14 days.

1. `npx wrangler kv namespace create REPORTS`, paste the id into `wrangler.toml`.
2. `npx wrangler secret put ADMIN_TOKEN` (any long random string).
3. `npx wrangler deploy -c wrangler.toml`.
4. Read a report: `curl -H "Authorization: Bearer $TOKEN" https://qrk-feedback.qrk-feedback.workers.dev/report/QRK-7F3K`

The feedback form takes the code (`feedback.html?code=...` fills it in) and the issue gets a "Support code" section and a `has-report` label.
