# Piano del programma

29 dicembre 2026 · base `be15c2c` · Claude e Gemini, Codex facoltativo come revisore

**Chi scrive non verifica. Incarichi avviabili insieme non condividono file. Nessuno attende Anto.**

L'elenco che fa fede è [jobs.json](jobs.json); lo stato è in `stato/`, un file per incarico. Per iniziare: [START.md](START.md).

## Ruoli

| Fornitore | Compito |
| --- | --- |
| Claude Opus 5.6 | Schema, regole di pubblicazione, guard rail, funzioni del sito, metà delle indagini |
| Claude Sonnet 5.6 | Subagente per correzioni circoscritte e test |
| Gemini Neon | Verifica dei fatti, eventi, fonti, dati quantitativi, metà delle indagini |
| Gemini Helium con `/swarm` | Raccolta su molti record, mai decisioni su persone |
| Codex | Revisioni, se disponibile |

Ogni fornitore verifica il lavoro dell'altro. L'autore unisce dopo l'approvazione e i controlli verdi.

## Fasi

| Fase | Incarichi | Risultato |
| --- | --- | --- |
| 1. Fondamenta | P0, P1, C0, A1, B1, G1, G2A-G2D | Schede persona protette, schema pronto, sito veritiero, errore misurato |
| 2. Regole | P2, A2A, E0, A2B, A5 | Pubblicazione con due fornitori, guard rail attivo |
| 3. Pubblicazioni | A4, A3, E1-E8, I1-I8, L1-L4, R1 | Eventi, relazioni e indagini online |
| 4. Struttura | G3, A6, G4, A7 | Fonti tracciate, grafo tipizzato, rettifiche ovunque |
| 5. Nuove funzioni | N1-N7, T1 | Schede Paese, fascicoli, dipendenze, sanzioni UE, metodi in shadow, home |
| 6. Chiusura | Z1 | Verifica finale e rapporto |

Le fasi descrivono l'ordine generale. Contano le dipendenze: le indagini, per esempio, partono appena E0 è unito.

## Pubblicazioni attese

| Tipo | Obiettivo | Condizione |
| --- | --- | --- |
| Eventi ordinari | Fino a 57 | Fonti riaperte, due editori indipendenti, rilevanza europea |
| Eventi EXT-001/034 | Fino a 20, di livello E1 o E2 | Senza persone né responsabilità contestate |
| Relazioni | 11 o 12 del pilota, poi fino a 100 | Affermate da una fonte |
| Indagini | 8 | Italiano e inglese, controprove e domande aperte |
| Nuovi fatti | Dal 4 al 29 dicembre | Ricerca documentata per giorno |

Sono massimi, non quote. Un record debole resta trattenuto con il motivo, e il risultato è comunque valido.

## Ordine di precedenza

1. `main` rosso o pubblicazione non riuscita
2. Errore su una persona
3. Unioni e verifiche in attesa, perché liberano gli altri incarichi
4. Nuovi incarichi, nell'ordine di `jobs.json`

## Documenti

- [Analisi definitiva](documenti/OEM_Analisi_definitiva_unificata_2026-12-29.md): difetti D01-D21 e prove
- [Protocollo delle relazioni](documenti/OEM_Protocollo_relazioni_ai_verified_2026-12-29.md)
- [Guard rail per le persone](documenti/OEM_Guard_rail_persone_2026-12-29.md) e [codice di riferimento](documenti/person-guard.patch)

Quando un documento contrasta con `DELEGA.md` o con un prompt, prevale quest'ultimo: i documenti sono precedenti.
