---
id: DRAFT-03
lang: it
fixture: false
title: "Graphite in Italia: tre livelli di verità"
summary: "Il COPASIR ha accertato che i servizi italiani usavano lo spyware Graphite e ritiene autorizzata la loro attività su due attivisti. Citizen Lab e, secondo la stampa, i consulenti delle procure trovano tracce anche sui telefoni di giornalisti. Chi li abbia presi di mira resta ignoto."
date: "2026-12-25"
updated: null
generated_by:
  kind: ai
  tool: "claude-opus-5-6"
  run_date: "2026-12-25"
links:
  events: [TL-0078]
  entities: [PARAGON, GRAPHITE]
  relationships: [G-0053]
  hypotheses: []
references:
  - url: "https://documenti.camera.it/_dati/leg19/lavori/documentiparlamentari/IndiceETesti/034/004/INTERO.pdf"
    title: "Relazione sull'utilizzo dello spyware «Graphite» da parte dei servizi di informazione per la sicurezza della Repubblica (Doc. XXXIV, n. 4)"
    publisher: "COPASIR, Parlamento italiano"
    published: "2025-06-05"
    accessed: "2026-12-25"
  - url: "https://documenti.camera.it/_dati/leg19/lavori/documentiparlamentari/IndiceETesti/034/005/INTERO.pdf"
    title: "Relazione sull'attività svolta dal 1° gennaio al 31 dicembre 2025 (Doc. XXXIV, n. 5)"
    publisher: "COPASIR, Parlamento italiano"
    published: "2026-08-04"
    accessed: "2026-12-25"
  - url: "https://citizenlab.ca/research/a-first-look-at-paragons-proliferating-spyware-operations/"
    title: "Virtue or Vice? A First Look at Paragon's Proliferating Spyware Operations"
    publisher: "The Citizen Lab"
    published: "2025-03-19"
    accessed: "2026-12-25"
  - url: "https://citizenlab.ca/research/first-forensic-confirmation-of-paragons-ios-mercenary-spyware-finds-journalists-targeted/"
    title: "Graphite Caught: First Forensic Confirmation of Paragon's iOS Mercenary Spyware Finds Journalists Targeted"
    publisher: "The Citizen Lab"
    published: "2025-06-12"
    accessed: "2026-12-25"
  - url: "https://www.ansa.it/sito/notizie/cronaca/2026/03/05/caso-paragon-latto-di-accusa-dei-pm-spiati-tre-telefoni_cb83ed31-752c-4ad5-b6a0-0a384cbd841e.html"
    title: "Caso Paragon, l'atto di accusa dei pm 'spiati tre telefoni'"
    publisher: "ANSA"
    published: "2026-03-05"
    accessed: "2026-12-25"
  - url: "https://techcrunch.com/2026/03/05/italian-prosecutors-confirm-journalist-was-hacked-with-paragon-spyware/"
    title: "Italian prosecutors confirm journalist was hacked with Paragon spyware"
    publisher: "TechCrunch"
    published: "2026-03-05"
    accessed: "2026-12-25"
  - url: "https://www.ansa.it/campania/notizie/2026/03/05/paragon-stessa-data-infezione-dei-3-cellulari-per-guasto-graphite_70df0861-1b62-4a95-9ccc-d7e073c1b910.html"
    title: "'Paragon, stessa data infezione dei 3 cellulari per guasto Graphite'"
    publisher: "ANSA"
    published: "2026-03-05"
    accessed: "2026-12-25"
  - url: "https://techcrunch.com/2026/04/28/paragon-is-not-collaborating-with-italian-authorities-probing-spyware-attacks-report-says/"
    title: "Paragon is not collaborating with Italian authorities probing spyware attacks, report says"
    publisher: "TechCrunch"
    published: "2026-04-28"
    accessed: "2026-12-25"
  - url: "https://tg24.sky.it/cronaca/2026/03/05/caso-paragon-news"
    title: "Caso Paragon, pm: 'Spiati tre telefoni, anche attivisti e giornalista'"
    publisher: "Sky TG24"
    published: "2026-03-05"
    accessed: "2026-12-25"
review:
  status: needs_review
  notes:
    - "Bozza generata da un agente AI, rivista da un secondo agente che ha riaperto le fonti. Nessuna approvazione umana."
    - "Da decidere prima di pubblicare: nominare l'AISI sulla base della stampa è una scelta editoriale. Le fonti citate contengono i nomi dei bersagli, omessi nel testo."
---

## Un numero digitato nel registro

Il 7 maggio 2025 i componenti del COPASIR, il comitato parlamentare che controlla i servizi segreti, entrano in una sede dell'AISI e in una dell'AISE. Inseriscono nel sistema Graphite il numero di telefono di un giornalista. Cercano nel database e nel registro di audit, dove il programma annota ogni operazione. Non trovano nulla [R1].

Dieci mesi dopo la stampa riferisce che i consulenti delle procure di Roma e Napoli hanno trovato su quel telefono tracce di un malware [R5] [R6]. I due risultati possono essere entrambi veri. Per capirlo bisogna tenere separati un atto parlamentare, le analisi tecniche e ciò che nessuno ha ancora spiegato.

## Primo livello: che cosa accerta il Parlamento

Graphite è uno spyware della società Paragon Solutions. La relazione del COPASIR è stata approvata il 4 giugno 2025, all'unanimità [R1] [R2].

L'AISE ha firmato il contratto il 13 dicembre 2023 e usava il sistema dal 23 gennaio 2024. L'AISI ha avviato la collaborazione nel 2023. Il 14 febbraio 2025 agenzie e società hanno sospeso l'uso su nuovi bersagli. In seguito, scrive il Comitato, si è deciso di rescindere il contratto [R1]. Su chi abbia preso l'iniziativa le versioni divergono: Paragon sostiene di averlo chiuso da sola, il dipartimento che coordina i servizi lo nega [R4].

Il Comitato riconosce un'attività dei servizi su due attivisti, in un'operazione per la quale fu autorizzato l'uso di Graphite. La giudica autorizzata nelle forme di legge. Il contratto vietava di usare il sistema contro giornalisti e attivisti per i diritti umani. Secondo quanto riferito in audizione, il divieto fu rispettato, perché i due non erano seguiti in quella veste. Il testo pubblicato non precisa quale delle due agenzie abbia operato. Per il giornalista scrive di avere accertato che i servizi italiani non lo hanno intercettato con Graphite [R1].

È un accertamento istituzionale, non una sentenza. Il Comitato ricorda di non avere i poteri di una commissione d'inchiesta e di non essersi occupato delle indagini penali in corso [R1].

## Secondo livello: che cosa rilevano le analisi

Il laboratorio Citizen Lab dell'Università di Toronto ha esaminato alcuni telefoni con il consenso dei proprietari. A marzo 2025 ha trovato su quelli dei due attivisti un indicatore che attribuisce a Graphite. Sul telefono Android del giornalista non lo ha trovato. Lo considera però preso di mira, perché WhatsApp gli aveva inviato un avviso, e ha avvertito che i registri Android sono discontinui e che l'assenza di tracce non esclude un'infezione [R3]. Il COPASIR osserva che Meta, la società di WhatsApp, non può determinare con assoluta sicurezza chi sia stato coinvolto [R1].

Il 12 giugno 2025, otto giorni dopo il voto del Comitato, è uscito un secondo rapporto su due iPhone. Uno, di un giornalista che ha chiesto l'anonimato, risultava compromesso all'inizio del 2025. L'altro, di un secondo giornalista italiano, risultava preso di mira. Su entrambi compariva lo stesso account iMessage dell'attaccante. Il laboratorio ne deduce un unico cliente di Paragon, che non identifica [R4]. La relazione del COPASIR non esamina questo secondo caso: si riservava ulteriori approfondimenti sulle intrusioni segnalate da altri due giornalisti [R1] [R8].

La terza analisi è quella disposta dalle procure, resa nota il 5 marzo 2026. La conosciamo solo attraverso la stampa. Secondo ANSA, su sette persone esaminate i consulenti hanno trovato tracce solo su tre telefoni Android: quelli dei due attivisti e quello del primo giornalista. Le anomalie sarebbero compatibili con il funzionamento di Graphite descritto da Meta. Sempre secondo la stampa, la compromissione risalirebbe per tutti alla notte del 14 dicembre 2024 e per i consulenti questo suggerisce una stessa campagna [R5] [R6].

Anche l'ispezione successiva è nota solo dalla stampa. I magistrati avrebbero esaminato il server Graphite dell'AISI, trovando le operazioni sui due attivisti e nessuna riferibile al giornalista [R5] [R6] [R9]. Secondo ANSA, i magistrati ricavano proprio dalla relazione del COPASIR che era stata l'AISI a operare sui due attivisti [R5]. Il testo pubblicato, come detto, non lo precisa. A marzo 2026 si procedeva contro ignoti [R9].

## Dove le analisi divergono

Stando ai resoconti di stampa, la consulenza va oltre Citizen Lab sul primo giornalista e si ferma prima sul secondo. Per quest'ultimo il laboratorio aveva indicato con alta confidenza un attacco con Graphite, mentre i consulenti, secondo TechCrunch, non riportano tracce [R4] [R6].

La contraddizione può essere solo apparente. Citizen Lab distingue tra persona presa di mira e telefono infettato, e per il secondo giornalista documenta la prima condizione [R4]. Un attacco tentato può non lasciare un malware da trovare. È però una nostra lettura: conosciamo la consulenza solo dalla stampa e non ne abbiamo trovato una descrizione completa del metodo.

## Terzo livello: chi ha colpito i giornalisti

Nessuna delle fonti che abbiamo consultato identifica chi ha colpito i giornalisti. Una possibilità è un cliente straniero, ma nessuna di queste fonti ne porta una prova. Paragon dichiara di lavorare con operatori governativi di numerosi Stati e, secondo il COPASIR, non risultano limiti tecnici o contrattuali all'uso di Graphite su numeri italiani [R1].

Resta la coincidenza della notte, nota anch'essa dalla stampa. Fonti dell'intelligence citate da ANSA la spiegano così: Graphite era rimasto fuori uso per settimane e sarebbe tornato attivo il 14 dicembre per tutti i clienti [R7]. Le stesse fonti attribuiscono all'AISI l'operazione di quella notte sui due attivisti e negano che abbia riguardato giornalisti [R7]. Se la spiegazione è vera, la stessa notte non basta a indicare una stessa mano. Ma le fonti sono anonime e appartengono a una parte interessata, e non abbiamo trovato una conferma tecnica indipendente.

Anche l'ipotesi opposta, un impiego italiano non registrato, resta senza prove. Il registro di audit, secondo la relazione, non può essere cancellato dal cliente [R1].

## Una data che la relazione non spiega

La relazione scrive due volte che l'operazione in cui rientravano i due attivisti si è conclusa nel maggio 2024. Con riferimento alla stessa operazione, data però l'autorizzazione all'uso di Graphite al 5 settembre 2024, più di tre mesi dopo [R1]. Le tracce tecniche sono successive a entrambe le date: dicembre 2024 e gennaio 2025 [R3] [R5].

Il testo non chiarisce il punto. Una lettura possibile è che la chiusura riguardi le intercettazioni autorizzate dal Procuratore generale. L'estrazione di messaggi già presenti sul telefono segue infatti un'altra procedura, affidata all'autorità politica delegata. È una nostra ipotesi, e non si può escludere un errore di redazione. Non è una prova di illegittimità: il Comitato afferma di avere esaminato le autorizzazioni e giudica rispettate le procedure [R1].

C'è un secondo punto da chiarire. A pagina 13 si legge che il cliente di Graphite può cancellare da sé i dati acquisiti, ma non il registro di audit. A pagina 23, parlando in generale delle moderne tecnologie di captazione, si citano dati che gli utilizzatori pubblici non possono eliminare senza il fornitore. La relazione non dice se la seconda frase valga anche per Graphite [R1].

## Che cosa è cambiato dopo

Il COPASIR ha continuato a lavorare sul caso, anche per altri giornalisti e per figure del mondo economico e finanziario. Lo dice la relazione annuale approvata il 4 agosto 2026, che riguarda il 2025. Il capitolo su Graphite non menziona i risultati resi noti nel marzo 2026. Riferisce che l'autorità di governo delegata ai servizi ha fornito elementi e ha confermato il rispetto delle regole. È la parola dell'autorità di governo, non una nuova verifica descritta dal Comitato. Per questi casi il testo non descrive nuove interrogazioni dei registri, né dice se Graphite sia stato usato. Il silenzio non prova che le verifiche siano mancate [R2].

La risposta potrebbe stare nei sistemi di chi ha condotto l'operazione, perché database e registro di audit sono conservati presso il cliente e non presso Paragon [R1]. Nel 2025 Paragon disse di avere offerto aiuto per verificare il caso del primo giornalista. Il dipartimento che coordina i servizi confermò di avere rifiutato, per ragioni di sicurezza nazionale. Il COPASIR spiegò di avere preferito interrogare direttamente i registri [R4]. Ad aprile 2026 TechCrunch, citando Wired Italia, scriveva che la società non aveva ancora risposto ai magistrati italiani. La richiesta era passata dal governo israeliano e il motivo del silenzio non era noto [R8].

## Limiti della verifica

Fonti consultate il 25 dicembre 2026. Non abbiamo letto la consulenza né la nota originale delle procure: non le abbiamo trovate nelle pagine dei comunicati dei due uffici. Tutto ciò che scriviamo su consulenza e server viene quindi dalla stampa. L'indicazione dell'AISI è attribuita alle procure dai giornali, non al testo pubblicato dal COPASIR. Dai resoconti letti non risulta se i magistrati abbiano esaminato anche il server dell'AISE.

Tra i due rapporti di Citizen Lab c'è un'incongruenza: le date delle tracce sui telefoni dei due attivisti sono attribuite in modo invertito [R3] [R4]. Non cambia il risultato, ma impedisce di usare quelle date per una singola persona.

I nomi delle persone colpite sono omessi. È una scelta di misura, non un anonimato: chi apre le fonti li trova. Sono persone prese di mira, e questo articolo non le accusa di nulla. La relazione espone anche i motivi per cui i servizi seguivano i due attivisti. Non li riportiamo, perché sono valutazioni dei servizi e non accertamenti giudiziari.

## Tabella di verifica

| Affermazione | Fonte | Punto della fonte | Esito |
|---|---|---|---|
| Ricerca del numero del giornalista nei sistemi delle due agenzie, senza riscontri | R1 | pp. 9 e 18 | Confermata |
| Approvazione il 4 giugno 2025, all'unanimità | R1, R2 | R1 p. 1; R2 p. 41 | Confermata |
| Contratto AISE del 13 dicembre 2023, uso dal 23 gennaio 2024; AISI dal 2023 | R1 | pp. 15-16 | Confermata |
| Sospensione del 14 febbraio 2025 su nuovi bersagli, poi decisione di rescindere | R1 | p. 16 | Confermata |
| Versioni opposte su chi abbia chiuso il contratto | R4 | Dichiarazioni di Paragon e del governo italiano | Confermata; Citizen Lab cita Haaretz e il DIS |
| Attività autorizzata su due attivisti, in un'operazione con uso autorizzato di Graphite | R1 | pp. 17 e 21 | Confermata come accertamento del Comitato |
| Divieto contrattuale su giornalisti e attivisti; rispetto riferito in audizione | R1 | pp. 15-17 | Confermata; la valutazione è attribuita alle audizioni |
| Giornalista non intercettato dai servizi italiani con Graphite | R1 | p. 22 | Confermata come accertamento del Comitato |
| Riserva sui casi di altri due giornalisti; secondo giornalista non esaminato | R1, R8 | R1 pp. 5-6; R8 parte finale | Confermata |
| Assenza di poteri d'inchiesta; indagini penali escluse | R1 | pp. 5 e 22 | Confermata |
| Avviso di WhatsApp al primo giornalista; limiti dell'identificazione da parte di Meta | R3, R1 | R3 sezione 4; R1 pp. 18 e 21 | Confermata |
| Indicatore su due telefoni Android, non sul terzo; registri discontinui | R3 | Sezione 4, analisi forense Android | Confermata |
| Due iPhone, stesso account, un solo cliente non identificato | R4 | Casi 1 e 2 | Confermata; l'unicità del cliente è una deduzione del laboratorio |
| Tracce su tre Android, compatibili con Graphite, notte del 14 dicembre 2024 | R5, R6 | Corpo degli articoli | Confermata solo da stampa |
| Server dell'AISI: riscontri sui due attivisti, nessuno sul giornalista | R5, R6, R9 | Corpo degli articoli | Confermata solo da stampa |
| Attribuzione all'AISI ricavata dai magistrati dalla relazione COPASIR | R5, R1 | R5 corpo; R1 pp. 17 e 21 | Riportata dalla stampa; non precisata nel testo pubblicato |
| Procedimento contro ignoti a marzo 2026 | R9 | Corpo dell'articolo | Confermata solo da stampa |
| Nessuna traccia riportata per il secondo giornalista | R6 | Parte finale | Confermata solo da stampa |
| Distinzione tra preso di mira e infettato | R4 | Appendice | Confermata |
| Numerosi Stati clienti; nessun limite sui numeri italiani | R1 | pp. 12, 18, 22 | Confermata; il primo dato è dichiarato da Paragon |
| Riavvio di Graphite il 14 dicembre per tutti i clienti; operazione AISI sui due attivisti, non su giornalisti | R7 | Dichiarazioni di fonti dell'intelligence | Attribuita, non verificata |
| Operazione chiusa a maggio 2024, autorizzazione del 5 settembre 2024 | R1 | p. 17; chiusura ripetuta a p. 21 | Confermata sull'immagine della pagina e sulla versione HTML della Camera; non spiegata |
| Procedure distinte per intercettazioni e messaggi archiviati | R1 | pp. 15-16 e 20 | Confermata; il nesso con le date è una nostra ipotesi |
| Registro di audit non cancellabile dal cliente, che lo conserva | R1 | p. 13 | Confermata |
| Indicazioni diverse sulla cancellazione dei dati | R1 | pp. 13 e 23 | Confermata; p. 23 parla in generale, senza nominare Graphite |
| Seguito su altri giornalisti e figure economiche, risposta dell'autorità delegata; periodo 2025 | R2 | p. 1 e p. 42 | Confermata |
| Offerta di Paragon e rifiuto | R4 | Dichiarazioni di Paragon e del governo italiano | Confermata; Citizen Lab cita Haaretz, DIS e COPASIR |
| Richiesta a Paragon, tramite il governo israeliano, senza risposta ad aprile 2026 | R8 | Corpo dell'articolo, che cita Wired Italia | Confermata solo di seconda mano |
| Date invertite tra i due rapporti | R3, R4 | R3 sezione 4; R4 appendice | Confermata |
