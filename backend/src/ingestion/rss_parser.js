// Dependency-light RSS 2.0 / Atom parser (also tolerates RSS 1.0/RDF item layout).
// Deliberately small: regex/block extraction over well-formed feed XML, CDATA +
// entity decoding, HTML stripping for description text. Not a general XML parser.

function decodeEntities(s) {
  if (s == null) return '';
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}
function stripHtml(s) {
  return decodeEntities(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
// First occurrence of a (possibly namespaced) tag inside a block. Returns raw inner text or null.
function tag(block, names) {
  for (const name of names) {
    const re = new RegExp(`<${name.replace(':', '\\:')}(\\s[^>]*)?>([\\s\\S]*?)</${name.replace(':', '\\:')}>`, 'i');
    const m = block.match(re);
    if (m) return decodeEntities(m[2]).trim();
    const selfClose = new RegExp(`<${name.replace(':', '\\:')}([^>]*?)\\/>`, 'i');
    const sm = block.match(selfClose);
    if (sm) { const href = sm[1].match(/href\s*=\s*"([^"]+)"/i) || sm[1].match(/href\s*=\s*'([^']+)'/i); if (href) return decodeEntities(href[1]); }
  }
  return null;
}
function allTags(block, name) {
  const re = new RegExp(`<${name.replace(':', '\\:')}(\\s[^>]*)?>([\\s\\S]*?)</${name.replace(':', '\\:')}>`, 'gi');
  const out = []; let m; while ((m = re.exec(block))) out.push(decodeEntities(m[2]).trim());
  return out;
}
function atomLink(block) {
  const re = /<link([^>]*?)>/gi; let m; let fallback = null;
  while ((m = re.exec(block))) {
    const attrs = m[1];
    const href = (attrs.match(/href\s*=\s*"([^"]+)"/i) || attrs.match(/href\s*=\s*'([^']+)'/i) || [])[1];
    if (!href) continue;
    if (/rel\s*=\s*"alternate"/i.test(attrs) || !/rel\s*=/.test(attrs)) return decodeEntities(href);
    if (!fallback) fallback = decodeEntities(href);
  }
  return fallback;
}
function toISO(d) { if (!d) return null; const t = Date.parse(d); return Number.isNaN(t) ? null : new Date(t).toISOString(); }

function parseItem(block, isAtom) {
  const title = tag(block, ['title']) || '';
  const link = isAtom ? (atomLink(block) || tag(block, ['link'])) : (tag(block, ['link']) || atomLink(block));
  const guid = tag(block, ['guid', 'id']) || link || null;
  const published = tag(block, ['pubDate', 'published', 'dc:date', 'date']);
  const updated = tag(block, ['updated', 'lastBuildDate']);
  const descriptionRaw = tag(block, ['description', 'summary']) || '';
  const contentRaw = tag(block, ['content:encoded', 'content']) || '';
  const author = tag(block, ['dc:creator', 'author', 'creator']) || (block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/i) || [])[1] || null;
  return {
    title: stripHtml(title),
    link: link ? link.trim() : null,
    guid: guid ? guid.trim() : null,
    published_at: toISO(published),
    updated_at: toISO(updated || published),
    published_raw: published || null,
    description: stripHtml(descriptionRaw),
    content: stripHtml(contentRaw),
    author: author ? stripHtml(author) : null,
    categories: allTags(block, 'category').map(stripHtml).filter(Boolean),
  };
}

function parseFeed(xml) {
  const text = String(xml || '');
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(text)) throw new Error('not a feed document (no <rss>/<feed>/<rdf:RDF> root)');
  const isAtom = /<feed[\s>]/i.test(text) && !/<rss[\s>]/i.test(text);
  const itemTag = isAtom ? 'entry' : 'item';
  const chanMatch = text.match(isAtom ? /<feed[\s\S]*?(?=<entry[\s>])/i : /<channel>[\s\S]*?(?=<item[\s>])/i);
  const chanBlock = chanMatch ? chanMatch[0] : '';
  const channel = {
    title: stripHtml(tag(chanBlock, ['title']) || ''),
    link: isAtom ? atomLink(chanBlock) : tag(chanBlock, ['link']),
    description: stripHtml(tag(chanBlock, ['description', 'subtitle']) || ''),
  };
  const re = new RegExp(`<${itemTag}(\\s[^>]*)?>([\\s\\S]*?)</${itemTag}>`, 'gi');
  const items = []; let m;
  while ((m = re.exec(text))) items.push(parseItem(m[2], isAtom));
  return { format: isAtom ? 'atom' : (/<rdf:RDF/i.test(text) ? 'rss1' : 'rss2'), channel, items };
}

module.exports = { parseFeed, decodeEntities, stripHtml, toISO };
