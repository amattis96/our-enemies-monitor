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

### P2, adattatore GitHub (sviluppo, non attivo)

L'adattatore implementa i percorsi REST per osservare base/branch/PR, confrontare
i due blob, creare commit su base esatta e aprire una PR nella sola namespace
editoriale. Testato tramite trasporto simulato; nessun token usato e nessuna PR di
contenuto aperta. Il validatore deterministico riusa il corpus
e il contratto articoli di una base fidata e ricalcola gli hash IT/EN.
Non è ancora collegato a un provider o a un job di produzione. Non usa l'identità di C né il token di merge.

### P4, contratti deterministici (sviluppo, non attivo)

Il contratto A1 distingue ricerca senza risultati documentata, copertura
incompleta ed errore di lettura. Il planner A2 riusa ordinamento e deduplica
dello staging esistente, non scavalca una PR d'import già aperta e non
scrive alcun dato. Restano da collegare acquisizione, cutoff verificato a
merge e writer A2; non sono stati cambiati staging, #64, prompt o cron.

### Esecutore comune (sviluppo, non attivo)

L'esecutore rinnova il lease, rifiuta una ricevuta con fence superato e
registra esiti minimizzati. Il confine provider conserva il controllo sulle
classi di materiale e limita dimensioni e tempo; non contiene un endpoint
attivo o chiavi. Il registro SQLite include prenotazioni economiche atomiche
per i test e per il prototipo su un solo host. Le prove sono senza spesa
né scritture esterne. In produzione andranno verificate anche cancellazione
effettiva della chiamata e riconciliazione di scritture dall'esito incerto.

### Adapter provider di riferimento (sviluppo, non attivo)

Il client [Responses](https://developers.openai.com/api/reference/resources/responses/methods/create)
usa output strutturato, disabilita lo storage della risposta nell'API,
limita l'output, richiede una prenotazione di budget esterna e riconosce
ricerca effettiva, rifiuto, troncamento e 429. I test simulano il trasporto.
Non è una scelta vincolante di fornitore: il contratto può essere adattato.
Mancano configurazione economica del writer di produzione, storage
condiviso, segreti e un pilot
autorizzato. Non è stato fatto alcun acquisto né alcuna chiamata a pagamento.

### Collegamento B (sviluppo, non attivo)

Il job editoriale lega slot, ID e base; valida la coppia e conserva i byte
nel deposito locale prima di chiedere la scrittura. Un worker subentrato
rilegge e rivalida gli stessi byte: non rigenera l'articolo dopo una risposta
GitHub incerta. Lo storage effimero non è adatto al cutover. Non sono stati
avviati worker schedulati o modificati i prompt effettivi.

### Contratti A1 e ricevuta di C (sviluppo, non attivo)

Il pacchetto A1 richiede due file nuovi collegati dalla sidecar M6 1.1 e
restituisce solo un cutoff proposto. Il contratto di avanzamento richiede
il commit integrato e la stessa coppia di file verificata. La ricevuta C riusa il
parser dell'auto-merge per l'ultimo handoff dell'identità ammessa, sulla HEAD
corrente e con entrambi i check. Non scrive il commento, non promuove e
non cambia la protezione del ramo. Le fasi d'integrazione rimangono in prova.

C dispone anche di un componente di consegna con porte iniettate: identità
ammessa, HEAD, diff, due check e readback sono precondizioni, e una scrittura
incerta viene riconciliata. Il test usa un commento simulato. Non è stato
configurato alcun poster reale né alterato l'auto-merge.

Il job archivio ora usa porte iniettate per verificare branch, digest e PR
della coppia Markdown/sidecar. Un errore di trasporto non crea a priori una
seconda PR. Il writer REST operativo è ancora limitato alla coppia editoriale;
non è ancora attiva una scrittura autonoma di A1/A2.

Il test composto di B usa il validatore del corpus e simula un writer
interrotto: il secondo lease riusa la coppia già salvata, consegna una PR
simulata e non fa una seconda chiamata al modello. Non è un ciclo autonomo
reale né autorizza il passaggio a produzione.

La verifica negativa di un evento trattenuto controlla manifest, export
eventi e assenza di pacchetto/pagine IT/EN. La ricevuta porta lo SHA del
deploy e non divulga l'identificativo; nessuna richiesta reale per un
record trattenuto è stata eseguita durante il collaudo.
