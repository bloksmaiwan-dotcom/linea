# Linea talenmetro

Leer een taal zoals je de metro neemt: kies je metrolijnen, stap in en leer elke rit een paar woorden en zinnen. Italiaans, Spaans, Frans en Duits, elk met twintig lijnen.

De app is een gewone website. Voortgang staat alleen op het apparaat van de gebruiker, en na het eerste bezoek werkt alles ook zonder internet.

## Bestanden

- `index.html`, `style.css`, `app.js`: de app
- `data.js`: talen, zones en lijnen
- `it.js`, `es.js`, `fr.js` en `de.js`: de lessen per taal, per station 20 woorden en 8 zinnen (drie ritten met samen 12 woorden en 6 zinnen, de rest zit in twee extra ritten)
- `sw.js`: zorgt dat de app offline werkt
- `fonts/`: het lettertype Archivo (SIL Open Font License, zie `fonts/LICENSE.txt`)

## Lessen aanpassen

Elke regel in een lesbestand is `Italiaans|ander goed antwoord=Nederlands=uitleg`. Het andere antwoord en de uitleg mogen weg. Een lijn waarvan de lessen ontbreken staat in de app op "Binnenkort".

## Lokaal bekijken

    python3 -m http.server

Open daarna http://localhost:8000.

## Server voor herinneringen en berichten

In `server/` staat een kleine Cloudflare Worker met een D1-database. Die verstuurt de dagelijkse herinnering en bewaart berichten van gebruikers. Cloudflare is aan deze repository gekoppeld en installeert de server bij elke push naar `main`, volgens `wrangler.jsonc`.

- Het geheim `WACHTWOORD` (minstens 8 tekens) stel je in bij Cloudflare, onder Settings > Variables and Secrets van de Worker. Daarmee lees je de berichten op `/reacties` van de server.
- Het adres van de server staat bij `SERVER` in `data.js`. Is dat leeg, dan staan beide onderdelen uit.

Testen: `cd server && npm test`.

## Voortgang

Voortgang staat in localStorage onder `linea`. `rides` telt per station de gehaalde gewone ritten (oude versies telden tot 4, dat geldt nu ook als klaar). Extra ritten staan er niet in: die zijn klaar als alle woorden en zinnen eruit in `srs` staan. Verander deze opslag niet, anders raken gebruikers hun voortgang kwijt.
