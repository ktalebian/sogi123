import { PostHog } from 'posthog-node';

const publicOrigin = 'https://sogi123archive.org';
const eventNames = new Set(['page_view', 'resource_download_click', 'search_submitted']);
const sections = new Set(['home', 'resources', 'resource', 'faq', 'updates', 'search', 'references', 'podcast', 'general']);

export default async function usage(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const headers = req.headers;
  if (headers['sec-gpc'] === '1' || headers.dnt === '1') return res.status(204).end();

  // Some browsers send a null Origin for a same-origin POST with no-referrer.
  const origin = headers.origin;
  const browserIsLocal = (origin == null || origin === 'null') && headers['sec-fetch-site'] === 'same-origin';
  if (headers.host !== 'sogi123archive.org' || (origin !== publicOrigin && !browserIsLocal) ||
      (headers['sec-fetch-site'] && headers['sec-fetch-site'] !== 'same-origin')) {
    return res.status(403).end();
  }
  if (headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return res.status(415).end();
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return res.status(400).end();
  const dailyBrowser = body.event === 'daily_browser';
  const keys = Object.keys(body);
  if (dailyBrowser ? keys.length !== 1 :
      keys.length !== 3 || !eventNames.has(body.event) ||
      !['en', 'fr'].includes(body.language) || !sections.has(body.section) ||
      (body.event === 'search_submitted' && body.section !== 'search')) {
    return res.status(400).end();
  }

  const { POSTHOG_PROJECT_TOKEN, POSTHOG_HOST, VERCEL_ENV } = process.env;
  if (VERCEL_ENV !== 'production' || !POSTHOG_PROJECT_TOKEN || !POSTHOG_HOST) {
    return res.status(dailyBrowser ? 503 : 204).end();
  }
  try {
    const analytics = new PostHog(POSTHOG_PROJECT_TOKEN, {
      host: POSTHOG_HOST,
      disableGeoip: true,
      disableRemoteConfig: true,
      fetchRetryCount: 0,
      requestTimeout: 3000,
    });
    // The SDK reports delivery failures to listeners. Scope the result to this request.
    let deliveryFailed = false;
    analytics.on('error', () => { deliveryFailed = true; });
    // Without a distinctId the SDK generates an unrelated ID for each event.
    await analytics.captureImmediate({
      event: 'sogi_archive_' + body.event,
      properties: dailyBrowser ? {} : {language: body.language, section: body.section},
      options: {process_person_profile: false},
    });
    return res.status(deliveryFailed ? 502 : 204).end();
  } catch {
    return res.status(502).end();
  }
}
