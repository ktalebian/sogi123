import { parse as parseRange } from 'range-parser';
import files from '../dist/server/manifest.json';

function decodePath(request) {
  const parts = new URL(request.url).pathname.split('/');
  try {
    const segments = parts.map(part => decodeURIComponent(part));
    if (segments.some(part => part === '.' || part === '..' || /[/\\\u0000-\u001f\u007f]/.test(part))) return null;
    return segments.join('/');
  } catch {
    return null;
  }
}
function findFile(path) {
  if (path === null) return undefined;
  if (Object.hasOwn(files, path)) return files[path];
  const index = path.replace(/\/?$/, '/index.html');
  return Object.hasOwn(files, index) ? files[index] : undefined;
}
async function serveFile(request, bucket, file, status) {
  const key = 'archive/' + file.sha256;
  const etag = '"' + file.sha256 + '"';
  const headers = new Headers({
    'Content-Type': file.mime, 'ETag': etag, 'Accept-Ranges':'bytes',
    'Cache-Control':'private, max-age=0, must-revalidate',
    'X-Content-Type-Options':'nosniff',
    'X-Robots-Tag':'noindex, nofollow'
  });
  if (status === 200 && (request.headers.get('If-None-Match') || '').split(',').some(t => t.trim().replace(/^W\//, '') === etag || t.trim() === '*')) {
    return new Response(null, {status:304, headers});
  }
  const rangeHeader = request.headers.get('Range');
  let range;
  const ifRange = request.headers.get('If-Range');
  if (status === 200 && rangeHeader && (!ifRange || ifRange === etag)) {
    const parsed = parseRange(file.size, rangeHeader.trim());
    if (parsed.type !== 'bytes' || parsed.code !== 0 || parsed.ranges.length !== 1 || rangeHeader.includes(',')) {
      headers.set('Content-Range','bytes */' + file.size);
      return new Response(null, {status:416, headers});
    }
    const { start, end } = parsed.ranges[0];
    range = { offset: start, length: end - start + 1 };
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + file.size);
    status = 206;
  }
  const object = request.method === 'HEAD' ? await bucket.head(key) : await bucket.get(key, range ? {range} : {});
  if (!object || object.size !== file.size) return new Response(null,{status:503, headers:{'Retry-After':'30','Cache-Control':'no-store'}});
  headers.set('Content-Length',String(range ? range.length : file.size));
  return new Response(request.method === 'HEAD' ? null : object.body, {status,headers});
}
export default {
  async fetch(request, env) {
    const path = decodePath(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const entry = findFile(path);
    return serveFile(request, env.BUCKET, entry || files['/404.html'], entry ? 200 : 404);
  }
};
