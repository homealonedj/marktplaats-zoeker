const { app, BrowserWindow, Tray, Menu, ipcMain, shell, screen, nativeImage, session, powerMonitor } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const L = require('./logic');
// zelfde map als de eerste versie, zodat zoekopdrachten bewaard blijven
app.setPath('userData', process.env.ZOEKER_DATA || path.join(app.getPath('appData'), 'HomeAlone Zoeker'));
const enige = app.requestSingleInstanceLock();
if (!enige) app.exit(0);

const bestand = () => path.join(app.getPath('userData'), 'zoekopdrachten.json');
let pauzeTot = 0;
let data = { versie: 1, interval: 1, geluid: true, zoek: [] }, win, meld, tray, bezig = null, stoppen = false, kaarten = [], timer;
const wacht = ms => new Promise(r => setTimeout(r, ms));
function laad() {
  try { data = { ...data, ...JSON.parse(fs.readFileSync(bestand(), 'utf8')) }; }
  catch (e) { if (e.code !== 'ENOENT') try { fs.renameSync(bestand(), bestand() + '.kapot'); } catch {} }
}
function migreer() { if (data.versie !== 2) { data.versie = 2; data.interval = 1; } }
function bewaar() { const t = bestand() + '.tmp'; fs.writeFileSync(t, JSON.stringify(data)); fs.renameSync(t, bestand()); }
const zicht = () => ({
  interval: data.interval, geluid: data.geluid, bezig,
  opstart: process.platform === 'darwin' ? app.getLoginItemSettings().openAtLogin : false,
  zoek: data.zoek.map(z => { const items = z.items.filter(i => L.past(i, z)); return { ...z, gezien: undefined, items, verborgen: z.items.length - items.length, nieuw: items.filter(i => i.nieuw).length }; })
});
function ververs() {
  const v = zicht(), n = v.zoek.reduce((s, z) => s + z.nieuw, 0);
  if (win && !win.isDestroyed()) win.webContents.send('stand', v);
  if (process.platform === 'darwin') { app.dock?.setBadge(n ? String(n) : ''); tray?.setTitle(n ? ' ' + n : ''); }
}
const beveilig = w => { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); };
function openAdv(pad, term) { if (!pad) shell.openExternal(L.zoekUrl(term)); else if (/^\/v\/[^\s]+$/.test(pad)) shell.openExternal('https://www.marktplaats.nl' + pad); }

let klaar = false, wilVenster = false;
function toonVenster(id) {
  if (!klaar) { wilVenster = true; return; } // macOS kan dit al vragen tijdens het opstarten
  if (!win || win.isDestroyed()) {
    win = new BrowserWindow({ width: 1080, height: 740, minWidth: 780, minHeight: 520, title: 'Marktplaats Zoeker', titleBarStyle: 'hiddenInset', backgroundColor: '#ffffff', webPreferences: { preload: path.join(__dirname, 'preload.js') } });
    beveilig(win); win.loadFile(path.join(__dirname, 'index.html'));
    win.on('close', e => { if (!stoppen) { e.preventDefault(); win.hide(); } });
  }
  win.show(); win.focus();
  if (id) win.webContents.send('kies', id);
}

// --- melding die rechtsboven tevoorschijn komt ---
function plaatsMeld() {
  const n = kaarten.length; if (!n) { meld?.hide(); return; }
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, b = 400, h = n * 122 + 12;
  meld.setBounds({ x: a.x + a.width - b - 4, y: a.y + 4, width: b, height: h });
  meld.showInactive();
}
async function meldAan(nieuwe) {
  if (!meld || meld.isDestroyed()) {
    meld = new BrowserWindow({ width: 400, height: 134, show: false, frame: false, transparent: true, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false, type: process.platform === 'darwin' ? 'panel' : undefined, webPreferences: { preload: path.join(__dirname, 'preload.js'), autoplayPolicy: 'no-user-gesture-required' } });
    beveilig(meld); meld.setAlwaysOnTop(true, 'screen-saver');
    if (process.platform === 'darwin') meld.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    await meld.loadFile(path.join(__dirname, 'melding.html'));
  }
  const extra = nieuwe.length > 4;
  const toon = nieuwe.slice(0, extra ? 3 : 4).map(k => ({ ...k, sleutel: crypto.randomUUID() }));
  if (extra) toon.push({ sleutel: crypto.randomUUID(), meer: nieuwe.length - 3, zoekId: nieuwe[0].zoekId, naam: nieuwe[0].naam });
  kaarten = [...toon, ...kaarten].slice(0, 4);
  meld.webContents.send('kaarten', kaarten, data.geluid);
  plaatsMeld();
}

// --- Marktplaats: opent gewoon de openbare zoekpagina, zoals een browser ---
async function haalOp(term) {
  const w = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { partition: 'persist:marktplaats', sandbox: true, backgroundThrottling: false } });
  w.webContents.setAudioMuted(true); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    const url = process.env.ZOEKER_TEST_URL || L.zoekUrl(term);
    let status = 200; w.webContents.on('did-navigate', (e, u, code) => { status = code; });
    await Promise.race([w.loadURL(url).catch(e => { if (e.code !== 'ERR_ABORTED') throw e; }), wacht(30000).then(() => { throw new Error('TRAAG'); })]);
    if (status === 403 || status === 429) throw new Error('GEWEIGERD');
    let r = { ok: false, items: [] };
    const eind = Date.now() + 14000;
    await wacht(4000); // de pagina zet de lijst zelf op 'nieuwste eerst'
    do { r = await w.webContents.executeJavaScript(`(${L.leesPagina})()`); if (r.ok && (r.gesorteerd || !r.items.length)) break; await wacht(1000); } while (Date.now() < eind);
    if (!r.ok) throw new Error('ONLEESBAAR');
    return r;
  } finally { w.destroy(); }
}
const FOUT = { TRAAG: 'Marktplaats reageert te traag', GEWEIGERD: 'Marktplaats weigert nu even, over 30 min weer', ONLEESBAAR: 'Kon de zoekpagina niet lezen' };
async function controleer(z) {
  bezig = z.id; const start = Date.now(); ververs();
  try {
    const { items, gesorteerd } = await haalOp(z.term);
    if (!data.zoek.includes(z)) return;
    if (z.halfBegin && gesorteerd) { z.laatsteCheck = 0; z.halfBegin = false; }
    if (!z.laatsteCheck && items.length && !gesorteerd) z.halfBegin = true; // eerste lijst was nog niet op datum: volgende keer opnieuw als beginpunt nemen
    const nieuw = L.bepaalNieuw(items, z), ids = new Set(nieuw.map(i => i.id)), oud = new Map(z.items.flatMap(i => [[i.id, i], [L.fotoId(i) || i.id, i]]));
    const nu = Date.now();
    for (const i of items) { const o = oud.get(i.id) || oud.get(L.fotoId(i)); i.nieuw = ids.has(i.id) || !!o?.nieuw; i.gevonden = o?.gevonden || nu; }
    const bij = new Set(items.flatMap(i => [i.id, L.fotoId(i) || i.id]));
    z.items = [...items, ...z.items.filter(i => i.nieuw && !bij.has(i.id) && !bij.has(L.fotoId(i)))]
      .map((i, n) => [i, n]).sort((a, b) => (b[0].nieuw - a[0].nieuw) || ((L.dagVan(b[0].datum) || 0) - (L.dagVan(a[0].datum) || 0)) || a[1] - b[1]).map(x => x[0]).slice(0, 120);
    z.gezien = [...new Set([...items.flatMap(i => [i.id, L.fotoId(i)].filter(Boolean)), ...z.gezien])].slice(0, 3000);
    z.laatsteCheck = nu; z.fout = '';
    bewaar();
    const melden = nieuw.filter(i => L.past(i, z)).map(i => ({ ...i, zoekId: z.id, naam: z.naam || z.term }));
    if (melden.length) await meldAan(melden);
  } catch (e) { if (e.message === 'GEWEIGERD') pauzeTot = Date.now() + 30 * 60000; z.fout = FOUT[e.message] || 'Geen verbinding met Marktplaats'; }
  finally { z.geprobeerd = start; bezig = null; ververs(); }
}
const rij = []; let loopt = false;
async function plan(zs) {
  for (const z of zs) if (!rij.includes(z)) rij.push(z);
  if (loopt) return; loopt = true;
  while (rij.length) { const z = rij.shift(); if (data.zoek.includes(z)) { await controleer(z); if (rij.length) await wacht(5000); } }
  loopt = false;
}
function tik() { const nu = Date.now(); if (nu < pauzeTot) return; plan(data.zoek.filter(z => z.aan && z.id !== bezig && nu - (z.geprobeerd || 0) >= data.interval * 60000)); }

const opties = o => ({ naam: String(o.naam || '').trim().slice(0, 60), maxPrijs: Math.max(0, parseInt(o.maxPrijs, 10) || 0), exact: !!o.exact, alleenParticulier: !!o.alleenParticulier });
const vind = id => data.zoek.find(z => z.id === id);
ipcMain.handle('doe', (e, wat, a = {}) => {
  const z = a.id && vind(a.id);
  if (wat === 'nieuw') {
    const term = String(a.term || '').trim().replace(/\s+/g, ' ').slice(0, 80); if (!term) return;
    const n = { id: crypto.randomUUID(), term, ...opties(a), aan: true, items: [], gezien: [], laatsteCheck: 0, fout: '' };
    data.zoek.unshift(n); bewaar(); ververs(); plan([n]); return n.id;
  }
  if (wat === 'wijzig' && z) Object.assign(z, opties({ ...z, ...a }), 'aan' in a ? { aan: !!a.aan } : {});
  if (wat === 'weg' && z) data.zoek = data.zoek.filter(x => x !== z);
  if (wat === 'check' && z && Date.now() > pauzeTot && Date.now() - (z.geprobeerd || 0) > 20000) plan([z]);
  if (wat === 'gelezen' && z) z.items.forEach(i => { i.nieuw = false; });
  if (wat === 'open') { const i = z?.items.find(i => i.id === a.item); if (i) { i.nieuw = false; openAdv(i.pad, z.term); } }
  if (wat === 'site' && z) shell.openExternal(L.zoekUrl(z.term));
  if (wat === 'interval' && [1, 2, 5, 15, 30, 60].includes(+a.waarde)) data.interval = +a.waarde;
  if (wat === 'geluid') data.geluid = !!a.waarde;
  if (wat === 'opstart' && process.platform === 'darwin') app.setLoginItemSettings({ openAtLogin: !!a.waarde });
  if (wat === 'proef') meldAan([{ proef: true, naam: 'Voorbeeld', titel: 'Zo ziet je melding eruit', prijs: '€ 25,00', plaats: 'Lelystad', foto: '' }]);
  if (wat === 'sluit' || wat === 'klik') {
    const k = kaarten.find(k => k.sleutel === a.sleutel); kaarten = kaarten.filter(x => x !== k);
    if (wat === 'klik' && k) { if (k.meer || k.proef) toonVenster(k.zoekId); else { const i = vind(k.zoekId)?.items.find(i => i.id === k.id); if (i) i.nieuw = false; openAdv(k.pad, vind(k.zoekId)?.term || k.titel); } }
    meld.webContents.send('kaarten', kaarten, false); plaatsMeld();
  }
  if (wat !== 'stand') bewaar();
  ververs();
});

app.on('second-instance', () => toonVenster());
app.on('activate', () => toonVenster());
app.on('before-quit', () => { stoppen = true; });
app.on('window-all-closed', () => {});
app.whenReady().then(() => {
  if (!enige) return;
  laad(); migreer(); klaar = true;
  session.fromPartition('persist:marktplaats').setPermissionRequestHandler((w, p, cb) => cb(false));
  const ic = nativeImage.createFromPath(path.join(__dirname, 'trayTemplate.png')); ic.setTemplateImage(true);
  try { tray = new Tray(ic); tray.setToolTip('Marktplaats Zoeker');
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open Marktplaats Zoeker', click: () => toonVenster() }, { label: 'Nu alles controleren', click: () => Date.now() > pauzeTot && plan(data.zoek.filter(z => z.aan && Date.now() - (z.geprobeerd || 0) > 60000)) }, { type: 'separator' }, { label: 'Stop', click: () => app.quit() }])); } catch {}
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]));
  if (wilVenster || !(process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin)) toonVenster();
  timer = setInterval(tik, 5000); setTimeout(tik, 3000);
  powerMonitor.on('resume', () => setTimeout(tik, 10000));
});
module.exports = { test: { get data() { return data; }, get win() { return win; }, get meld() { return meld; }, plan } };
