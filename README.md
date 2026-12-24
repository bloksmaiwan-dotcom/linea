# Linea talenmetro

Leer een taal zoals je de metro neemt: kies je metrolijnen, stap in en leer elke rit een paar woorden en zinnen. Nu met tien lijnen Italiaans; Spaans, Frans en Duits volgen.

De app is een gewone website. Voortgang staat alleen op het apparaat van de gebruiker, en na het eerste bezoek werkt alles ook zonder internet.

## Bestanden

- `index.html`, `style.css`, `app.js`: de app
- `data.js`: talen, zones en lijnen
- `it.js`: de Italiaanse lessen, per station 20 woorden en 8 zinnen
- `sw.js`: zorgt dat de app offline werkt
- `fonts/`: het lettertype Archivo (SIL Open Font License, zie `fonts/LICENSE.txt`)

## Lessen aanpassen

Elke regel in `it.js` is `Italiaans|ander goed antwoord=Nederlands=uitleg`. Het andere antwoord en de uitleg mogen weg. Een lijn waarvan de lessen ontbreken staat in de app op "Binnenkort".

## Lokaal bekijken

    python3 -m http.server

Open daarna http://localhost:8000.

## Server voor herinneringen en berichten

In `server/` staat een kleine Cloudflare Worker met een D1-database. Die verstuurt de dagelijkse herinnering en bewaart berichten van gebruikers. Zet hem op je eigen account met deze knop:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/bloksmaiwan-dotcom/linea/tree/main/server)

Vul daarna het adres van de server in bij `SERVER` in `data.js`. Zolang dat leeg is, staan beide onderdelen uit. De berichten lees je op `/reacties` van de server, met het wachtwoord dat je bij het installeren hebt gekozen.

Testen: `cd server && npm test`.
