# Delega del titolare per questo programma

29 dicembre 2026 · titolare: Anto (`amattis96`) · valida fino alla chiusura di Z1 e comunque non oltre il 31 gennaio 2027

Il titolare ha chiesto che i lavori proseguano senza il suo intervento e che, per questi sviluppi, siano sospesi i blocchi dovuti alle Actions e alle autorizzazioni riservate agli esseri umani. Si aspetta correttivi, nuove funzioni e nuove pubblicazioni.

La delega vale solo per gli incarichi di `jobs.json` e per i rami `agent/prog-*` e `research/prog-r1`.

## Regole sospese per questi incarichi

| Regola di `AGENTS.md` o dei documenti collegati | Che cosa la sostituisce |
| --- | --- |
| Solo `auto-merge.yml` unisce le PR | L'agente autore unisce con `programme.mjs merge` |
| Le PR sul piano di controllo attendono il titolare | Verifica di un fornitore diverso, registrata nello stato |
| Solo il Task C propone o verifica una pubblicazione | Proposta e verifica di due fornitori diversi, secondo E0 |
| Una PR per ogni evento pubblicato | Lotti fino a 10 eventi, dopo E0 |
| EXT-001/034 esclusi da ogni via automatica | Riesame a lotti con le stesse regole, dopo il guard rail |
| Perimetro congelato fino a M8 e M9 | Le nuove funzioni elencate in `PIANO.md` sono autorizzate |
| D1, repository unico pubblico | Rivista solo per piste e contestazioni su persone, che restano fuori |

## Che cosa resta in vigore

Nessuna di queste regole richiede l'intervento del titolare: gli agenti possono rispettarle da soli.

1. **I controlli `check` ed `evidence-diff` devono essere verdi.** Se bloccano, si corregge il lavoro. Se la regola è sbagliata, si cambia con una PR verificata, mai aggirandola.
2. Nessun uso dei privilegi di amministratore per forzare un'unione, nessuna etichetta `evidence-waiver`, nessun `push --force` su `main`.
3. Nessuna modifica a impostazioni, segreti, protezioni o token di GitHub. Non serve: `main` non richiede approvazioni umane.
4. Una verifica IA non diventa mai `reviewed` né `human_approved: true`. Le note indicano chi ha davvero proposto e verificato.
5. `sources/original/` e le fonti archiviate restano immutabili.

## Rinviato, senza fermare il resto

| Attività | Motivo | Nel frattempo |
| --- | --- | --- |
| Nuovi imputati o condannati non definitivi (G-0452/0456 e altri) | Parere legale consigliato e non ancora acquisito | Restano trattenuti |
| Casella riservata per rettifiche | Serve un indirizzo del titolare | Resta il canale attuale, con l'invito a non allegare dati personali |
| Archivio privato su GitHub | Scelta del titolare | Cartella locale `~/oem-riservato`, fuori dal repository |
| MCP pubblico via HTTP | Serve un servizio di hosting | Contratto e prove pronti, server locale |
| GitHub App per il merge | Serve la console del titolare | Resta il token attuale |
