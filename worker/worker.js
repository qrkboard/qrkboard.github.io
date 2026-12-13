// Cloudflare Worker: turns a feedback form post into a GitHub issue.
// Secrets: GITHUB_TOKEN (fine-grained, Issues: read/write on the feedback repo).
// Variables: REPO (owner/repo), ORIGIN (the site, e.g. https://qrkboard.github.io).
// Optional secret: TURNSTILE_SECRET (Cloudflare Turnstile) to block bots.
// Support reports: the board posts its masked log to /report and gets a code back.
// KV namespace REPORTS holds them for 14 days. Secret ADMIN_TOKEN reads one:
//   curl -H "Authorization: Bearer $TOKEN" https://<worker>/report/QRK-7F3K
const LABELS = { bug: 'bug', feature: 'enhancement' };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0 O 1 I
const REPORT_TTL = 14 * 24 * 3600;
const REPORT_MAX = 60000;
const DAILY_MAX = 20; // reports per address per day

async function report(req, env, url) {
  // The board's web page is on the owner's LAN, so any origin may post.
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET', 'Access-Control-Allow-Headers': 'Content-Type' };
  const out = (status, o) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (!env.REPORTS) return out(503, { error: 'Reports are not set up' });

  if (req.method === 'GET') { // support only: /report/QRK-XXXX with the admin token
    if (!env.ADMIN_TOKEN || req.headers.get('Authorization') !== `Bearer ${env.ADMIN_TOKEN}`) return out(403, { error: 'Not allowed' });
    const text = await env.REPORTS.get('r:' + url.pathname.split('/').pop().toUpperCase());
    return text === null ? out(404, { error: 'No such report' })
      : new Response(text, { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  if (req.method !== 'POST') return out(405, { error: 'POST only' });

  let f;
  try { f = await req.json(); } catch { return out(400, { error: 'Bad request' }); }
  const text = String(f.report || '');
  if (text.length < 20 || text.length > REPORT_MAX) return out(400, { error: 'Report too short or too long' });

  const day = new Date().toISOString().slice(0, 10), ip = req.headers.get('CF-Connecting-IP') || 'x';
  const rk = `n:${day}:${ip}`, n = parseInt((await env.REPORTS.get(rk)) || '0', 10);
  if (n >= DAILY_MAX) return out(429, { error: 'Too many reports today' });
  await env.REPORTS.put(rk, String(n + 1), { expirationTtl: 2 * 24 * 3600 });

  let code = '';
  for (let tries = 0; tries < 5; tries++) {
    const b = crypto.getRandomValues(new Uint8Array(4));
    code = 'QRK-' + Array.from(b, (x) => CODE_CHARS[x % 32]).join('');
    if ((await env.REPORTS.get('r:' + code)) === null) break;
    code = '';
  }
  if (!code) return out(503, { error: 'Try again' });
  const head = `Support code ${code}\nReceived ${new Date().toISOString()}\nApp ${String(f.version || '').slice(0, 40)} on ${String(f.platform || '').slice(0, 60)}\n\n`;
  await env.REPORTS.put('r:' + code, head + text, { expirationTtl: REPORT_TTL });
  return out(200, { code });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/report' || url.pathname.startsWith('/report/')) return report(req, env, url);
    const cors = {
      'Access-Control-Allow-Origin': env.ORIGIN,
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    const reply = (status, msg) => new Response(JSON.stringify({ ok: status === 200, message: msg }),
      { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return reply(405, 'POST only');
    if (req.headers.get('Origin') !== env.ORIGIN) return reply(403, 'Not allowed');

    let f;
    try { f = await req.json(); } catch { return reply(400, 'Bad request'); }
    if (f.website) return reply(200, 'Thanks'); // honeypot: bots fill it in
    const type = LABELS[f.type] ? f.type : 'bug';
    const title = String(f.title || '').trim().slice(0, 120);
    const a = String(f.a || '').trim().slice(0, 4000);
    const b = String(f.b || '').trim().slice(0, 4000);
    const device = String(f.device || '').trim().slice(0, 200);
    const code = (String(f.code || '').toUpperCase().match(/QRK-[A-Z2-9]{4}/) || [''])[0];
    if (!title || !a) return reply(400, 'Add a summary and details');

    if (env.TURNSTILE_SECRET) {
      const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(f.token || '') }),
      });
      if (!(await r.json()).success) return reply(400, 'Check failed, try again');
    }

    const labels = type === 'bug' ? ['bug', 'from-website'] : ['enhancement', 'from-website'];
    if (code) labels.push('has-report');
    const body = `### ${type === 'bug' ? 'What happened?' : 'What would you like?'}\n${a}\n\n` +
      `### ${type === 'bug' ? 'What did you expect?' : 'Why would it help?'}\n${b || '-'}\n\n` +
      `### Device and app version\n${device || '-'}\n` + (code ? `\n### Support code\n${code}\n` : '');
    const r = await fetch(`https://api.github.com/repos/${env.REPO}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'qrk-board-feedback',
      },
      body: JSON.stringify({ title, body, labels }),
    });
    return r.ok ? reply(200, 'Thanks, we got it') : reply(502, `Could not send, try again later (GitHub ${r.status})`);
  },
};
