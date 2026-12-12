# Registro di sviluppo: automazione evolutiva OEM

## 12 dicembre 2026 — nucleo e collaudo senza scritture

- Base verificata: `d6a21dac66feb9c83e5cac428b6383a609066456`. La CI della base è passata; il sito pubblicava 10 articoli e 147 eventi. Questo non prova un nuovo ciclo autonomo.
- Aggiunti pianificazione IANA, deduplica degli slot, coda SQLite riprendibile su volume locale, lease/fencing, storico di transizioni, retry e ricevute tipizzate. **SQLite è il riferimento di collaudo**, non lo storage del futuro writer su runner effimeri.
- Aggiunti contratti per coppia IT/EN, consegna idempotente tramite porte iniettate, review sull'HEAD e prova HTTP di pacchetti e marker. I test usano fixture/simulazioni, non autorizzano cambi editoriali o un merge.
- `pnpm automation:shadow --at 2026-12-14T01:15Z` riproduce gli slot senza rete; `pnpm automation:shadow --live-read` legge soltanto PR pubbliche e propone lavoro in memoria. Un risultato shadow non significa che siano partiti agenti o che si sia pubblicato qualcosa. Nessun workflow o cron aggiunto.
- Non attivi: provider di produzione, writer remoto, storage privato condiviso, generazione automatica A/B, chiamata di C, ingest e collaudo reale. I check di integrazione restano invariati. La #64 non cambia.
- GitHub Actions e il connettore hanno identità diverse: C deve rispettare l'identità già ammessa da Auto-merge o una futura policy approvata. Non riusare il token del merger come chiave del modello.
- Il passaggio successivo collega le porte al runtime scelto e verifica le ricevute in ambiente di prova. Fino ad allora i task esistenti sono gli unici scrittori. Non sono state verificate credenziali autorizzate per un provider autonomo o storage privato; nessun costo o secret è stato creato.

## Prompt e orari

| Task | Stato effettivo in questa modifica | Destinazione futura, non attiva |
| --- | --- | --- |
| A | Nessuna modifica | Separare esito ricerca e sidecar; attivare A2 solo con opener unico e manifesto valido |
| B | Nessuna modifica | Restituire due bozze e prove; il writer registra la PR |
| C | Nessuna modifica | Accodare per PR/HEAD; riesame indipendente e riconciliazione se l'evento manca |
| D/E/F | Nessuna modifica | Fuori dal cutover iniziale |

Lo [snapshot effettivo](CHATGPT_TASK_PROMPTS.md) non è stato modificato. Il [testo candidato separato](EVOLUTIVE_WORKER_PROMPTS.md) non è installato. Versionare il testo candidato e confrontarlo con lo snapshot live nel [runbook](EVOLUTIVE_AUTOMATION_RUNBOOK.md) prima di applicarlo.
