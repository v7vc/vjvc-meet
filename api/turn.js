// Vercel serverless function: GET /api/turn
// Returns STUN/TURN servers as JSON without exposing any secret to the browser.
// Configure at least one provider with environment variables in the Vercel dashboard:
//   Cloudflare Realtime TURN : CF_TURN_KEY_ID, CF_TURN_API_TOKEN
//   Metered (Open Relay)     : METERED_DOMAIN (e.g. yourapp.metered.live), METERED_API_KEY
// If both are set, both are returned and the browser picks the fastest path.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const env = process.env;
  const out = [];
  const jobs = [];

  if (env.CF_TURN_KEY_ID && env.CF_TURN_API_TOKEN) {
    jobs.push((async () => {
      const r = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.CF_TURN_KEY_ID)}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + env.CF_TURN_API_TOKEN, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ttl: 86400 })
        }
      );
      if (!r.ok) throw new Error('cloudflare ' + r.status);
      const j = await r.json();
      const list = Array.isArray(j.iceServers) ? j.iceServers : [j.iceServers];
      // Browsers block port 53, so drop those URLs to avoid timeouts.
      list.filter(Boolean).forEach(s => out.push({ ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) }));
    })());
  }

  if (env.METERED_DOMAIN && env.METERED_API_KEY) {
    jobs.push((async () => {
      const host = String(env.METERED_DOMAIN).replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      const r = await fetch(`https://${host}/api/v1/turn/credentials?apiKey=${encodeURIComponent(env.METERED_API_KEY)}`);
      if (!r.ok) throw new Error('metered ' + r.status);
      const j = await r.json();
      if (Array.isArray(j)) j.forEach(s => out.push(s));
    })());
  }

  await Promise.allSettled(jobs);
  res.status(200).json(out);
};
