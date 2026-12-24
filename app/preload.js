const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('zoeker', {
  doe: (wat, a) => ipcRenderer.invoke('doe', wat, a),
  op: (naam, f) => { if (['stand', 'kies', 'kaarten'].includes(naam)) ipcRenderer.on(naam, (e, ...a) => f(...a)); }
});
