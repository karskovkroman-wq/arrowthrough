import { getStore } from '@netlify/blobs';
const FEEDS = { BBC:'https://feeds.bbci.co.uk/news/world/rss.xml', 'The Guardian':'https://www.theguardian.com/world/rss',
  NPR:'https://feeds.npr.org/1004/rss.xml', 'Al Jazeera':'https://www.aljazeera.com/xml/rss/all.xml' };
const get = u => fetch(u, { signal: AbortSignal.timeout(6000) }).then(r => { if (!r.ok) throw new Error(r.status); return r; });
const clean = s => (s || '').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,'')
  .replace(/&#(x?)([0-9a-f]+);/gi,(m,x,n)=>String.fromCodePoint(parseInt(n,x?16:10))).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
const tag = (s,t) => clean(s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1]);
const words = t => new Set(t.toLowerCase().match(/[a-z]{4,}|\d+/g)?.filter(w => !/^(with|from|after|over|says|said|that|this|more|than|will|have|into|amid|news)$/.test(w)));
const same = (a,b) => { const A = words(a), B = words(b), n = [...A].filter(w => B.has(w)).length; return n >= 3 && n / Math.min(A.size,B.size) >= .4; };

export async function news() {
  const lists = await Promise.allSettled(Object.entries(FEEDS).map(async ([source,url]) =>
    (await (await get(url)).text()).split(/<item[\s>]/).slice(1,25).map(x => ({ source,
      title: tag(x,'title'), link: tag(x,'link'), summary: tag(x,'description').slice(0,180), time: Date.parse(tag(x,'pubDate')),
      image: clean(x.match(/<media:(?:thumbnail|content)[^>]*url="([^"]+)"/)?.[1] || x.match(/<img[^>]+src=['"]([^'"]+)/)?.[1]) }))));
  let all = lists.flatMap(l => l.value || []).filter(s => s.title && s.time && !/\/(sports?|football)\//.test(s.link));
  let store, old = [];
  try { store = getStore('news'); old = await store.get('week', { type:'json' }) || []; } catch {}
  const week = Date.now() - 7*864e5;
  all = [...new Map([...old, ...all].map(s => [s.link, s])).values()].filter(s => s.time > week).sort((a,b) => b.time - a.time);
  try { await store.setJSON('week', all); } catch {}
  const groups = [];
  for (const s of all) {
    const g = groups.find(g => Math.abs(g.time - s.time) < 864e5 && same(g.title, s.title));
    if (!g) groups.push({ ...s, sources:[s.source] });
    else { if (!g.sources.includes(s.source)) g.sources.push(s.source); g.image ||= s.image; }
  }
  return groups;
}

async function epic() {
  const d = await (await get('https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=PH&allowCountries=PH')).json();
  const now = Date.now(), out = { now:[], next:[] };
  for (const g of d.data.Catalog.searchStore.elements) {
    for (const [key,list] of [['promotionalOffers','now'],['upcomingPromotionalOffers','next']]) {
      const o = g.promotions?.[key]?.flatMap(p => p.promotionalOffers).find(o => o.discountSetting.discountPercentage === 0 && Date.parse(o.endDate) > now);
      if (!o) continue;
      const slug = g.catalogNs?.mappings?.[0]?.pageSlug || g.offerMappings?.[0]?.pageSlug || g.productSlug;
      out[list].push({ title:g.title, image:(g.keyImages.find(i => i.type === 'OfferImageWide') || g.keyImages[0])?.url,
        link: slug ? 'https://store.epicgames.com/p/' + slug : 'https://store.epicgames.com/free-games', until: list === 'now' ? o.endDate : o.startDate });
    }
  }
  return out;
}

export default async () => {
  const state = u => get(u).then(r => r.json()).then(d => d.status.indicator === 'none' ? 'ok' : 'bad').catch(() => 'unknown');
  const [n,e,discord,epicState] = await Promise.all([news().catch(() => null), epic().catch(() => null),
    state('https://discordstatus.com/api/v2/status.json'), state('https://status.epicgames.com/api/v2/status.json')]);
  return Response.json({ news:n, epic:e, status:{ Discord:discord, 'Epic Games':epicState } },
    { headers:{ 'Netlify-CDN-Cache-Control':'public, max-age=300', 'Cache-Control':'no-cache' } });
};
export const config = { path:'/api/feed' };
