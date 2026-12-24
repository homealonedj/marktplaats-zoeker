// Pure logica, los te testen
const MND = { jan:0, feb:1, mrt:2, apr:3, mei:4, jun:5, jul:6, aug:7, sep:8, okt:9, nov:10, dec:11 };
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const plat = s => norm(s).replace(/[^a-z0-9]/g, '');

function zoekUrl(term) {
  const q = term.trim().split(/\s+/).map(encodeURIComponent).join('+');
  return `https://www.marktplaats.nl/q/${q}/#sortBy:SORT_INDEX|sortOrder:DECREASING`;
}
function dagVan(tekst, nu = new Date()) {
  const d = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate());
  const t = norm(tekst).trim();
  if (t === 'vandaag') return d;
  if (t === 'gisteren') { d.setDate(d.getDate() - 1); return d; }
  if (t === 'eergisteren') { d.setDate(d.getDate() - 2); return d; }
  const m = t.match(/^(\d{1,2}) ([a-z]{3})[a-z.]* '?(\d{2,4})$/);
  if (!m || !(m[2] in MND)) return null;
  return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], MND[m[2]], +m[1]);
}
function centen(prijs) {
  const m = String(prijs || '').match(/€\s*([\d.]+)(?:,(\d{2}))?/);
  return m ? parseInt(m[1].replace(/\./g, ''), 10) * 100 + (+m[2] || 0) : null;
}
function past(item, z) {
  if (z.alleenParticulier && item.id[0] === 'a') return false;
  if (z.exact) { const t = plat(item.titel); if (!z.term.split(/\s+/).map(plat).every(w => t.includes(w))) return false; }
  const c = centen(item.prijs);
  if (z.maxPrijs && c !== null && c > z.maxPrijs * 100) return false;
  return true;
}
const fotoId = i => (String(i.foto || '').match(/[0-9a-f]{8}-[0-9a-f-]{27}/) || [''])[0];
// Een advertentie is nieuw als hij niet eerder gezien is EN geplaatst is sinds (de dag voor) de vorige controle.
function bepaalNieuw(items, z, nu = new Date()) {
  if (!z.laatsteCheck) return [];
  const gezien = new Set(z.gezien), v = new Date(z.laatsteCheck);
  const grens = new Date(v.getFullYear(), v.getMonth(), v.getDate() - 1);
  return items.filter(i => { if (gezien.has(i.id) || (fotoId(i) && gezien.has(fotoId(i)))) return false; const d = dagVan(i.datum, nu); return !d || d >= grens; });
}
// Draait IN de Marktplaats-pagina
function leesPagina() {
  const uit = new Map(); let ok = false;
  const abs = u => !u ? '' : u.startsWith('//') ? 'https:' + u : u;
  const uuid = u => (String(u).match(/[0-9a-f]{8}-[0-9a-f-]{27}/) || [''])[0];
  const prijs = p => {
    if (!p) return '';
    const g = '€ ' + ((p.priceCents || 0) / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2 });
    return ({ FREE:'Gratis', FAST_BID:'Bieden', SEE_DESCRIPTION:'Zie omschrijving', ON_REQUEST:'Op aanvraag', EXCHANGE:'Ruilen', RESERVED:'Gereserveerd', NOTK:'N.o.t.k.' })[p.priceType] || (p.priceCents ? g : 'Bieden');
  };
  document.querySelectorAll('li[class*="hz-Listing"]').forEach(li => {
    const a = li.querySelector('a[href*="/v/"]');
    const pad = (a?.getAttribute('href') || '').split('?')[0].replace(/^https:\/\/www\.marktplaats\.nl/, '');
    const t = c => (li.querySelector(`[class*="${c}"]`)?.textContent || '').trim();
    const img = li.querySelector('img');
    const titel = t('Listing-title'); if (!titel) return;
    const foto = abs(img?.dataset.src || img?.getAttribute('src'));
    // sommige advertenties staan zonder eigen link in de lijst: herken die aan hun foto
    const id = pad.match(/\/([am]\d+)-/)?.[1] || 'x' + (uuid(foto) || titel + '|' + t('location-label'));
    if (uit.has(id)) return;
    ok = true;
    uit.set(id, { id, titel, prijs:t('Listing-price'), plaats:t('location-label'), datum:t('Listing-date'), foto, pad });
  });
  // staat de lijst echt op nieuwste eerst? (betaalde advertenties tellen niet mee)
  const MM = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'], nu = new Date();
  const ouder = t => { t = t.toLowerCase(); const v = ['vandaag','gisteren','eergisteren'].indexOf(t); if (v >= 0) return v; const m = t.match(/^(\d+) (\w{3})\w* (\d+)$/); return m ? Math.floor((nu - new Date(+m[3] % 100 + 2000, MM.indexOf(m[2]), +m[1])) / 864e5) : null; };
  const dg = [...uit.values()].filter(i => i.id[0] !== 'a').map(i => ouder(i.datum)).filter(d => d !== null);
  let fout = 0; for (let i = 1; i < dg.length; i++) if (dg[i] < dg[i - 1]) fout++;
  const gesorteerd = uit.size > 0 && fout <= dg.length * 0.12;
  try {
    const r = JSON.parse(document.getElementById('__NEXT_DATA__').textContent).props.pageProps.searchRequestAndResponse;
    if (Array.isArray(r.listings)) {
      ok = true;
      for (const l of r.listings) if (!uit.has(l.itemId) && l.vipUrl) {
        const f = uuid(l.pictures?.[0]?.mediumUrl || l.imageUrls?.[0]), d = f && uit.get('x' + f);
        if (d) { d.id = l.itemId; d.pad = l.vipUrl.split('?')[0]; continue; }
        uit.set(l.itemId, { id:l.itemId, titel:l.title, prijs:prijs(l.priceInfo), plaats:l.location?.cityName || '', datum:l.date || '', foto:abs(l.pictures?.[0]?.mediumUrl || l.imageUrls?.[0]), pad:l.vipUrl.split('?')[0] }); }
    }
  } catch {}
  return { ok, gesorteerd, items:[...uit.values()] };
}
module.exports = { zoekUrl, dagVan, centen, past, bepaalNieuw, leesPagina, fotoId };
