# Simulazione della mappatura

Eseguita in una copia temporanea, con le sole 43 voci `propose_mapped`. Nessun file del repository è stato modificato.

| Generatore | Prima | Dopo |
|---|---|---|
| `open_triads` | 0 | 0 |
| `weak_bridges` | 0 | 20 |
| `contradictions` | 0 | 0 |
| `relation_changes` | 0 | 0 |
| `missing_links` | 0 | 31 |
| `judicial_updates` | 8 | 8 |
| `evidentiary_gaps` | 477 | 434 |
| Totale | 485 | 493 |

## Qualità dei 51 candidati nuovi

Criterio del campione: ordinamento alfabetico per testo della domanda, uno ogni due, primi 20. Giudizio della sessione principale, non di un revisore indipendente.

| Giudizio | Numero | Riferimenti |
|---|---|---|
| `useful` | 4 | TL-0033, TL-0045, TL-0049, TL-0073 |
| `trivial` | 4 | G-0166, G-0172, G-0174, G-0408 |
| `misleading` | 12 | G-0297, EXT-024, TL-0006, TL-0031, TL-0037, TL-0066, TL-0083, TL-0097, TL-0100, TL-0110, TL-0132, TL-0139 |

**Quota utile: 4 su 20.** La mappatura da sola aumenta poco i candidati e peggiora la loro qualità media.

## Causa principale

`missing_links` chiede se manchi uno sponsor o un esecutore a monte per **ogni** evento con una partecipazione e senza mandato documentato. La domanda compare quindi per un simposio NATO (TL-0139), per l'acquisizione di Twitter (TL-0031), per un incontro fra capi di Stato (TL-0110) e per un pacchetto di sanzioni (EXT-024): suggerisce mandanti dove non esiste alcuna azione ostile da attribuire.

## Raccomandazione

1. Non attivare `missing_links` fuori dalla modalità shadow.
2. Limitarlo a eventi con temi di sabotaggio, intrusione o manipolazione e con attribuzione già pubblicata.
3. Risolvere prima le classi mancanti in `taxonomy-gaps.md`, poi rivedere le voci `needs_review`.

## Limiti già noti

- `relation_changes` resta a 0: nessuna coppia ordinata ha più di una relazione.
- `contradictions` e `judicial_updates` accettano anche atti procedurali che il comando shadow non fornisce.
- Solo 14 relazioni su 458 hanno `valid_from`: la compatibilità temporale passa quasi sempre per mancanza di date.
