const w = document.getElementById('w'), al = new Map(); let boven = false;
w.onmouseenter = () => { boven = true; }; w.onmouseleave = () => { boven = false; al.forEach((v, k) => al.set(k, Math.max(v, Date.now() + 5000))); };
const el = (t, c, x = '') => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; };
function ping() { const c = new AudioContext(); [[880, 0], [1318, .13]].forEach(([f, d]) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + d; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .55); }); setTimeout(() => c.close(), 1200); }
zoeker.op('kaarten', (ks, geluid) => {
  w.replaceChildren(...ks.map(k => {
    const d = el('div', 'k' + (al.has(k.sleutel) ? '' : ' in')); if (!al.has(k.sleutel)) al.set(k.sleutel, Date.now() + 20000);
    let f; if (k.foto) { f = el('img', ''); f.src = k.foto; } else f = el('div', 'g', k.meer ? '+' + k.meer : '!');
    const t = el('div', 't'); t.append(el('div', 'a', (k.meer ? '' : 'Nieuw: ') + k.naam), el('b', '', k.meer ? `Nog ${k.meer} nieuwe advertenties` : k.titel), el('div', 's', k.meer ? 'Klik om ze te bekijken' : [k.prijs, k.plaats].filter(Boolean).join(', ')));
    const x = el('button', 'x', '×'); x.setAttribute('aria-label', 'Sluit melding'); x.onclick = e => { e.stopPropagation(); zoeker.doe('sluit', { sleutel: k.sleutel }); };
    d.onclick = () => zoeker.doe('klik', { sleutel: k.sleutel }); d.append(f, t, x); return d;
  }));
  const nu = new Set(ks.map(k => k.sleutel)); for (const k of al.keys()) if (!nu.has(k)) al.delete(k);
  if (!ks.length) boven = false; if (geluid) ping();
});
setInterval(() => { if (boven) return; for (const [k, t] of al) if (Date.now() > t) { zoeker.doe('sluit', { sleutel: k }); break; } }, 400);
