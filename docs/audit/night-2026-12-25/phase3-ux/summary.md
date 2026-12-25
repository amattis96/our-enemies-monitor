# Interfaccia e accessibilità: prima e dopo

Misure su 117 pagine (tutti i modelli, italiano e inglese), Chromium, 10 larghezze, temi chiaro e scuro.

## Scorrimento orizzontale

| Larghezza | Pagine prima | Eccesso massimo | Pagine dopo |
|---|---|---|---|
| 320 px | 117 | 1382 px | 0 |
| 360 px | 22 | 1342 px | 0 |
| 390 px | 20 | 1312 px | 0 |
| 430 px | 20 | 1273 px | 0 |
| 768 px | 20 | 940 px | 0 |
| 844 px | 20 | 866 px | 0 |
| 1024 px | 18 | 688 px | 0 |
| 1280 px | 8 | 436 px | 0 |
| 1440 px | 4 | 358 px | 0 |
| 1920 px | 3 | 118 px | 0 |

## Violazioni axe (WCAG 2.2 AA)

| Regola | Gravità | Pagine e nodi prima | Pagine e nodi dopo |
|---|---|---|---|
| `aria-allowed-attr` | critical | 6 / 96 | 0 / 0 |
| `button-name` | critical | 117 / 234 | 0 / 0 |
| `color-contrast` | serious | 10 / 104 | 0 / 0 |
| `label-content-name-mismatch` | serious | 2 / 64 | 0 / 0 (controllo equivalente, non axe) |
| `scrollable-region-focusable` | serious | 12 / 24 | 0 / 0 |
| `target-size` | serious | 14 / 2592 | 2 / 80 |

Errori JavaScript: 0 pagine prima, 0 dopo.

La regola rimasta è motivata in `findings.json`.

## Testata in inglese

A 1440 px le voci del menu si sovrapponevano al nome del sito e alla ricerca, un difetto già presente e invisibile alle misure automatiche. Corretto: nessuna sovrapposizione a 16 larghezze, da 320 a 1920 px, nelle due lingue.

## Percorsi provati

- Riusciti a 390 px con prove automatiche: da tastiera link di salto, ricerca e schede; con il mouse filtro della cronologia, apertura di un evento e ritorno ai filtri di prima.
- Lettura senza JavaScript: cronologia, schede, atlante. La bacheca rimanda alle schede e ai dati.
- Nel browser integrato dell'app: cambio lingua dalla cronologia filtrata (il filtro si perdeva: corretto) ed esportazione CSV delle voci filtrate (9 voci, 9 righe più intestazione).
- Non provata a mano: bacheca con il tocco.

## Limiti

- WebKit: 117 pagine a 390 e 1440 px, 0 non caricate. Non sostituisce un iPhone reale.
- Firefox: non provato, non si avvia su questo Mac.
- Testo ingrandito al 200%: provato sulle 55 pagine italiane a 1280 px, nessuno scorrimento.
- Revisione visiva: dodici schermate su telefono e desktop, chiaro e scuro (home, bacheca, cronologia, atlante, evento, attore). Gli altri modelli sono coperti solo dalle misure automatiche.
- Un messaggio di transizione interrotta (`InvalidStateError`) è comparso in console passando in fretta da una pagina all'altra; nessun effetto visibile.
