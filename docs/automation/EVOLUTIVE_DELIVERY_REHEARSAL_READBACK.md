# OEM: attivazione del collaudo isolato, 14 dicembre 2026

Protocollo e prompt B/C esatti: [EVOLUTIVE_DELIVERY_REHEARSAL.md](EVOLUTIVE_DELIVERY_REHEARSAL.md). Commit di avvio dei due rami: `eec8d0bb24bc76968a5721354a8ccfd8e79297d9`.

Readback verificato: testo identico a quello richiesto, fuso Europe/Rome, singolo run per task, nessuna ricorrenza. Esito non ancora misurato al readback.

| Esecuzione | Prima | Slot locale | Salvato (UTC) |
| --- | --- | --- | --- |
| B: consegna | Non esisteva | 2026-12-14T20:08:00+01:00 | 2026-12-14T19:03:34.597401+00:00 |
| C: revisione | Non esisteva | 2026-12-14T20:18:00+01:00 | 2026-12-14T19:03:30.277432+00:00 |
| Controllo finale | Non esisteva | 2026-12-14T20:25:00+01:00 | 2026-12-14T19:03:29.519483+00:00 |

## Prompt del controllo finale

Testo operativo, con i soli identificativi interni di instradamento omessi dalla copia pubblica.

```text
Controllo finale una tantum del collaudo isolato OEM richiesto da Antonio il 14 dicembre. Solo letture via ChatGPT/GitHub, niente nuovi servizi. Repo amattis96/our-enemies-monitor, protocollo su automation/evolutive-shadow in docs/automation/EVOLUTIVE_DELIVERY_REHEARSAL.md. Verifica gli esiti delle esecuzioni una tantum delle 20:08 e 20:18 Rome via get/peek ([riferimenti ai due task omessi]); se il servizio non espone run history per task Dot, non inferire dal solo stato e dai priorità agli artefatti. Controlla checkpoint e coppia IT/EN in docs/automation/pilots/2026-12-14-delivery sul ramo automation/pilot-delivery-b-20261214, PR draft con base automation/evolutive-shadow, diff esatto, check di quella HEAD se esistono, e ricevuta docs/automation/pilots/2026-12-14-delivery/c-review.md sul ramo automation/pilot-delivery-c-20261214. Il SHA nel verdetto C deve corrispondere al reale HEAD B, non al commit della ricevuta. PASS di sola consegna solo con tutte le prove presenti e C PASS_TEST, mai prova della ricerca fresca, dell'auto-merge o della pubblicazione. Altrimenti identifica ultimo artefatto e primo mancante; non rilanciare e non correggere alcun artefatto. Aggiorna Activity Sbloccare Our Enemies Monitor, item collaudo [identificativo privato omesso]. Invia ad Antonio nel suo chat privato [identificativo omesso] un solo esito con link GitHub ed esatta fase raggiunta. Non scrivere nel repo durante la verifica, non creare altre automazioni, non toccare A–F, #64, #85 o il controllo ordinario del 15.
```
