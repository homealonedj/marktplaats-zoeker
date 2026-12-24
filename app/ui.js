const $ = i => document.getElementById(i), doe = zoeker.doe;
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x != null && x !== '')); return e; };
let S = { zoek: [] }, keuze = null;
const tijd = t => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
function teken() {
  if (!S.zoek.some(z => z.id === keuze)) keuze = S.zoek[0]?.id || null;
  $('int').value = S.interval; $('gel').checked = S.geluid; $('ops').checked = S.opstart;
  $('lijst').replaceChildren(...S.zoek.map(z => {
    const b = el('button', { className: 'z', onclick: () => { keuze = z.id; teken(); } }, el('span', {}, el('b', { textContent: z.naam || z.term }), el('small', { textContent: S.bezig === z.id ? 'Bezig met zoeken…' : !z.aan ? 'Gepauzeerd' : z.fout || (z.naam ? z.term : `${z.items.length} gevonden`) })), z.nieuw ? el('span', { className: 'tel', textContent: z.nieuw }) : null);
    b.setAttribute('aria-current', z.id === keuze); return b;
  }));
  const z = S.zoek.find(z => z.id === keuze), r = $('r');
  if (!z) return r.replaceChildren(el('div', { className: 'leeg' }, el('h2', { textContent: 'Typ hierboven wat je zoekt' }), el('p', { textContent: 'De app houdt Marktplaats in de gaten. Komt er iets nieuws online, dan verschijnt er rechtsboven op je scherm een melding.' })));
  if (r.contains(document.activeElement) && document.activeElement.matches('input')) return;
  const bezig = S.bezig === z.id, top = r.dataset.z === z.id ? r.scrollTop : 0; r.dataset.z = z.id;
  const st = bezig ? 'Bezig met zoeken…' : z.fout ? z.fout : z.laatsteCheck ? `Laatst gecontroleerd om ${tijd(z.laatsteCheck)}` : 'Wacht op eerste controle';
  const knop = (t, f, p = {}) => el('button', { className: 'stil', textContent: t, onclick: f, ...p });
  const vink = (t, k) => el('label', {}, el('input', { type: 'checkbox', checked: z[k], onchange: e => { const v = e.target.checked; e.target.blur(); doe('wijzig', { id: z.id, [k]: v }); } }), t);
  const veld = (k, c, ph, lab) => { const i = el('input', { className: 'veld ' + c, value: z[k] || '', placeholder: ph, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); }, onblur: e => { if (e.target.value !== String(z[k] || '')) doe('wijzig', { id: z.id, [k]: e.target.value }); } }); i.setAttribute('aria-label', lab); return i; };
  r.replaceChildren(
    el('div', { className: 'kop' }, el('div', {}, el('h1', { textContent: z.naam || z.term }), el('p', { className: 'sub' + (z.fout && !bezig ? ' fout' : ''), textContent: st })),
      z.nieuw ? knop('Alles gezien', () => doe('gelezen', { id: z.id })) : null, knop('Nu zoeken', () => doe('check', { id: z.id }), { disabled: bezig }), knop('Naar de site', () => doe('site', { id: z.id })), knop(z.aan ? 'Pauzeer' : 'Hervat', () => doe('wijzig', { id: z.id, aan: !z.aan })),
      knop('Verwijder', e => { if (e.target.dataset.zeker) doe('weg', { id: z.id }); else { e.target.dataset.zeker = 1; e.target.textContent = 'Zeker weten?'; } })),
    el('div', { className: 'opt filters' }, veld('naam', 'naam', 'Eigen naam', 'Eigen naam'), el('label', {}, 'Max. € ', veld('maxPrijs', 'prijs', '', 'Maximale prijs')), vink('Alle woorden in de titel', 'exact'), vink('Betaalde advertenties overslaan', 'alleenParticulier')),
    el('div', { id: 'adv' }, ...z.items.map(i => el('button', { className: 'adv', onclick: () => doe('open', { id: z.id, item: i.id }) }, i.foto ? el('img', { src: i.foto, alt: '', loading: 'lazy' }) : el('span', { className: 'leegfoto' }), el('span', {}, el('b', { textContent: i.titel }), el('span', { className: 'sub' }, i.nieuw ? el('span', { className: 'n', textContent: 'Nieuw' }) : null, [i.plaats, i.datum].filter(Boolean).join(', '))), el('span', { className: 'p', textContent: i.prijs })))),
    !z.items.length && z.laatsteCheck && !bezig ? el('div', { className: 'leeg' }, el('h2', { textContent: 'Nog niets gevonden' }), el('p', { textContent: 'Zodra er iets online komt, krijg je een melding.' })) : null || '',
    z.verborgen ? el('p', { className: 'sub', style: 'padding:14px 10px', textContent: `${z.verborgen} verborgen door je filters` }) : '');
  r.scrollTop = top;
}
$('f').onsubmit = async e => { e.preventDefault(); const t = $('term').value.trim(); if (!t) return $('term').focus();
  const id = await doe('nieuw', { term: t, naam: $('naam').value, maxPrijs: $('max').value.replace(/[.\s]|,.*$/g, ''), exact: $('exact').checked, alleenParticulier: $('part').checked });
  $('term').value = $('naam').value = $('max').value = ''; keuze = id; teken(); };
$('int').onchange = e => doe('interval', { waarde: e.target.value }); $('gel').onchange = e => doe('geluid', { waarde: e.target.checked }); $('ops').onchange = e => doe('opstart', { waarde: e.target.checked }); $('proef').onclick = () => doe('proef');
zoeker.op('stand', s => { S = s; teken(); }); zoeker.op('kies', id => { keuze = id; teken(); });
teken(); doe('stand');
