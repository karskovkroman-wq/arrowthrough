import { getStore } from '@netlify/blobs';
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0,8).map(b => b.toString(16).padStart(2,'0')).join('');
const device = ua => (/iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Phone' : 'Computer') + ' · ' +
  (ua.match(/iPhone|iPad|Android|Windows|Mac OS|Linux/)?.[0] || 'Unknown') + ' · ' + (ua.match(/FBAN|FBAV|Instagram|Edg|Firefox|CriOS|Chrome|Safari/)?.[0] || 'Other');

export default async (req, context) => {
  const url = new URL(req.url), key = Netlify.env.get('ADMIN_KEY') || '';
  const id = await hash(context.ip + key), g = context.geo || {};
  if (url.pathname === '/api/geo') return Response.json({ city: g.city, lat: g.latitude, lon: g.longitude }, { headers: { 'Cache-Control': 'private, no-store' } });
  try {
    const store = getStore('gate');
    if (url.pathname === '/api/admin') {
      if (req.method !== 'POST' || key.length < 12 || req.headers.get('x-key') !== key) return new Response('No', { status: 401 });
      const { action, target } = await req.json();
      let bans = await store.get('bans', { type: 'json' }) || [];
      if (action === 'ban' && target !== id) bans = [...new Set([...bans, target])];
      if (action === 'unban') bans = bans.filter(b => b !== target);
      if (action !== 'list') await store.setJSON('bans', bans);
      const { blobs } = await store.list({ prefix: 'v/' });
      const keys = blobs.map(b => b.key).sort().slice(-60).reverse();
      const visits = (await Promise.all(keys.map(k => store.get(k, { type: 'json' })))).filter(Boolean);
      return Response.json({ you: id, bans, visits });
    }
    if ((await store.get('bans', { type: 'json' }) || []).includes(id)) return new Response('You are banned from this site.', { status: 403 });
    if (req.method === 'GET' && ['/', '/index.html'].includes(url.pathname)) {
      context.waitUntil(store.setJSON(`v/${Date.now()}-${id}`, { id, time: Date.now(),
        device: device(req.headers.get('user-agent') || ''),
        place: [g.city, g.country?.name].filter(Boolean).join(', ') || 'Unknown',
        from: url.searchParams.has('fbclid') ? 'Facebook' : (req.headers.get('referer') || 'Direct or hidden').slice(0, 100) }).catch(() => {}));
    }
  } catch (e) {
    console.error(e);
    if (url.pathname === '/api/admin') return new Response('Error', { status: 500 });
  }
};
export const config = { path: '/*', excludedPath: ['/*.png', '/*.js', '/*.webmanifest'] };
