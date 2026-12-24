# Marktplaats Zoeker

<img src="icoon.png" width="120" alt="Icoon van Marktplaats Zoeker">

Mac-app die Marktplaats voor je in de gaten houdt. Typ wat je zoekt; komt er iets nieuws online, dan verschijnt rechtsboven een melding met foto, prijs en plaats.

*Onofficiële app, niet van Marktplaats.*

## Installeren

Nodig: macOS 13 of nieuwer, Apple Silicon of Intel.

### Makkelijkst: één regel in Terminal

Open Terminal (Cmd+spatie, typ `Terminal`), plak deze regel en druk op Enter. Hij downloadt de app van deze pagina, zet hem in Programma's en start hem. Zo markeert je Mac de app niet als download uit een browser.

```
mkdir -p /tmp/mz && curl -fL -o /tmp/mz.dmg https://github.com/homealonedj/marktplaats-zoeker/releases/latest/download/Marktplaats-Zoeker.dmg && hdiutil attach -quiet -nobrowse -mountpoint /tmp/mz /tmp/mz.dmg && rm -rf "/Applications/Marktplaats Zoeker.app" && ditto "/tmp/mz/Marktplaats Zoeker.app" "/Applications/Marktplaats Zoeker.app" && hdiutil detach -quiet /tmp/mz && chmod -R u+w "/Applications/Marktplaats Zoeker.app" && xattr -cr "/Applications/Marktplaats Zoeker.app" && codesign --force --deep --sign - "/Applications/Marktplaats Zoeker.app" && open "/Applications/Marktplaats Zoeker.app"
```

Daarna open je de app gewoon met een dubbelklik.

### Of met de .dmg

1. Download `Marktplaats-Zoeker.dmg` bij [Releases](../../releases/latest).
2. Open hem en sleep de app naar Applications.
3. Open de app. Je Mac houdt hem de eerste keer tegen, omdat hij niet bij Apple is aangemeld. Klik op **Gereed**.
4. Ga naar **Systeeminstellingen > Privacy en beveiliging** en klik op **Open toch**.

Zegt je Mac dat de app beschadigd is? Gebruik dan de Terminal-regel hierboven.

## Wat kan hij

- Meerdere zoekopdrachten, elk met een eigen naam en maximale prijs
- Controleert elke 1, 2, 5, 15, 30 of 60 minuten
- Werkt door op de achtergrond via de menubalk
- Pauzeert zelf 30 minuten als Marktplaats verzoeken weigert

Je zoekopdrachten blijven op je eigen Mac. De app is voor persoonlijk gebruik en leest de openbare zoekpagina's. Verandert Marktplaats zijn site, dan kan een update nodig zijn.

## Zelf bouwen

`bash Installeer.command` downloadt Electron, maakt de app en zet hem in Programma's. Om eraan te werken: `npm install` en `npm start`.
