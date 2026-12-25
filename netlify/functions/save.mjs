import { news } from './feed.mjs';
export default async () => { await news(); };
export const config = { schedule:'@hourly' };
