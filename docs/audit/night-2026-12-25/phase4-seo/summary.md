# SEO e GEO: prima e dopo

| Misura | Prima | Dopo |
|---|---|---|
| Errori `check:seo` | 0 | 0 |
| Avvisi `check:seo` | 1.667 | 17 |
| Pagine con `og:image` | 0 | tutte |

## Lighthouse, telefono

| Pagina | Prestazioni | Accessibilità | SEO | LCP | CLS |
|---|---|---|---|---|---|
| `home` | 100 | 100 | 100 | 1.4 s | 0 |
| `articles/ART-0001/` | 100 | 100 | 100 | 1.5 s | 0.022 |
| `atlas/` | 85 | 100 | 100 | 3.3 s | 0.018 |
| `entities/RU/` | 99 | 100 | 100 | 1.7 s | 0.016 |
| `events/TL-0035/` | 100 | 100 | 100 | 1.4 s | 0.014 |
| `hypotheses/` | 93 | 100 | 100 | 1.4 s | 0.158 |
| `methodology/` | 100 | 100 | 100 | 1.4 s | 0.019 |
| `network/` | 80 | 100 | 100 | 1.7 s | 0.403 |
| `sources/` | 100 | 100 | 100 | 1.4 s | 0.002 |
| `timeline/` | 86 | 95 | 100 | 2.9 s | 0.13 |

Valori di laboratorio, misurati prima della correzione della bacheca (CLS poi sceso a 0,01).

## Decisioni per il titolare

1. **Dominio (D3).** Raccomandato un dominio proprio: è l'unico modo di avere un `robots.txt` efficace senza creare un secondo repository. In GitHub: Settings, Pages, Custom domain; poi un record CNAME dal registrar. I vecchi indirizzi vengono reindirizzati da GitHub.
2. **Crawler AI (D5).** Decidere se consentire l'addestramento, distinguendolo dalla ricerca. Raccomandato: consentire la ricerca, scegliere esplicitamente sull'addestramento. Finché il sito resta in una sottocartella la scelta non è applicabile.
3. **Search Console e Bing (D10).** Verificare la proprietà con il prefisso dell'indirizzo e inviare `sitemap-index.xml`. Senza questo passo non si sa se il sito è indicizzato.

## Rimasti aperti

- Aperture oltre 40 parole in alcune schede evento: il testo sta in `data/`.
- Immagini di anteprima per singola scheda.
- Pagine sottili in `piste/`, `elezioni/` e `trace/`: solo proposta.
