# "Fai la tua parte come da piano"

Se leggi questo file perché Anto ti ha dato quella frase, hai già tutto ciò che serve. Non chiedergli nulla: procedi, registra dubbi e limiti, passa all'incarico successivo.

## 0. Piano della serata (titolare, 30 dicembre 2026)

Prevale su ogni regola diversa di questa cartella. Tutto il programma si chiude **oggi entro le 23:00**. Nessun incarico è rimandato: ognuno consegna la versione più piccola che sia completa e vera.

| Entro | Claude, sviluppi | Gemini, contenuti |
| --- | --- | --- |
| 19:30 | A5, A6, A3 | Registrare A2B e unire E1, poi I2, I4, E2, E3, I6 |
| 20:30 | A7, N6, N1. Revisione dei contenuti pronti | E4-E8 (meno lotti, se gli idonei finiscono), I8, R1 |
| 21:15 | N2, N3, N7, poi un'unica PR `agent/prog-dev` | L1-L4, N4 |
| 21:45 | Revisione dei contenuti rimasti | Revisione unica della PR `agent/prog-dev` |
| 22:30 | Unione, rilascio A4, Z1 | G4 e N5, che richiedono A6 su `main` |
| 23:00 | Sito verificato, rami chiusi, rapporto | Chiuso |

- **Claude** lavora su un solo ramo, `agent/prog-dev`. **Gemini** lavora solo su dati, fonti e articoli.
- **Nessuno aspetta l'altro.** Un incarico proprio consegnato basta per iniziare il successivo.
- **Ogni lavoro si rivede una volta sola.** Si rimanda indietro solo per un fatto falso o non sostenuto dalla fonte, un'accusa o un dato personale indebito, un test rotto. Il resto va nella nota di approvazione.
- **Un caso dubbio non si discute: si toglie dal lotto**, con il motivo in una riga. Testo della PR: al massimo 15 righe.
- **Un incarico che supera 30 minuti si riduce** alla parte già solida e si consegna. La parte tolta va nel rapporto finale.
- **Versione minima:** L solo eventi già pubblicati con un legame affermato dalla fonte; N4 una serie e pochi Paesi; N5 un solo periodo breve; R1 solo fonte e sidecar, l'importazione segue il percorso automatico; G4 le relazioni dal predicato inequivoco.
- Unioni: fino a sei in un'ora, una alla volta, con `main` verde.
- Restano obbligatori controlli verdi e approvazione dell'altro fornitore prima di unire su `main`.

## 1. Chi sei

- Claude Code o altro strumento Anthropic: `--agent claude`
- Antigravity con un modello Gemini: `--agent gemini`
- Codex: `--agent codex`, solo revisioni

Dichiara il fornitore del modello che stai usando davvero. In Antigravity un modello Claude o GPT non è `gemini`: in quel caso fermati, perché la verifica non sarebbe indipendente.

## 2. Leggi

1. `AGENTS.md` per intero
2. [DELEGA.md](DELEGA.md): che cosa il titolare ha autorizzato, e che cosa no
3. [REGOLE.md](REGOLE.md)
4. [PIANO.md](PIANO.md)

## 3. Avvia il ciclo

Dalla cartella del repository, sul ramo `agent/programme-2026-12`:

```bash
node docs/programme/programme.mjs setup --agent <fornitore>
node docs/programme/programme.mjs next --agent <fornitore>
```

`next` elenca le azioni in ordine di priorità. Esegui la prima, poi richiama `next`. Continua finché risponde `end`.

| Azione | Che cosa fare |
| --- | --- |
| `start ID` | `programme.mjs start ID --agent X`: crea ramo e cartella e indica il prompt. Poi `pnpm install --frozen-lockfile` nella cartella creata e svolgi l'incarico |
| `resume ID` | Riprendi un tuo incarico interrotto nella sua cartella |
| `review ID` | Verifica il lavoro dell'altro fornitore, vedi REGOLE, sezione 3 |
| `fix ID` | Correggi secondo la nota di revisione, poi ripeti `submit` |
| `merge ID` | `programme.mjs merge ID --agent X`. Codice 3: controlli in corso, riprova più tardi. Codice 4: serve una nuova verifica. Codice 5: correggi |
| `block ID` | Una dipendenza necessaria è bloccata: `programme.mjs block ID --agent X --reason "..."` |
| `wait` | `programme.mjs wait --agent X --minutes 9`, ripetuto finché compare un'azione |
| `end` | Il programma è finito |

## 4. Consegna

```bash
git push -u origin HEAD
gh api repos/amattis96/our-enemies-monitor/pulls -f title='...' -f head='<ramo>' -f base='main' -f body='...'
node docs/programme/programme.mjs submit ID --agent X --pr N --head <SHA di 40 caratteri>
```

Per gli incarichi che producono solo un dossier riservato: `submit ID --agent X --artifact <percorso>`.

## 5. Parallelismo

- Se `next` mostra più azioni `start`, puoi affidarle a subagenti: al massimo tre insieme per Claude, due per Gemini più gli sciami di raccolta. Il piano garantisce che incarichi avviabili insieme non condividano file.
- Verifiche e unioni restano alla sessione principale.

## 6. Interruzioni

Lo stato è su GitHub, non nella conversazione. Dopo un limite di utilizzo, un riavvio o una nuova sessione, la stessa frase fa ripartire il lavoro dal punto giusto.

Un incarico che non riesce dopo tre tentativi diversi si chiude con `block` e un motivo verificabile. Gli altri proseguono.
