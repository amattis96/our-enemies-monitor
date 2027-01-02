# Fonte_54 | Recupero storico selettivo (2007–2025) | 2027-01-02

Recupero storico selettivo di **10 eventi distinti** nel periodo **2007–2025** assenti da `data/events/` (`TL-*` ed `EXT-*`), con priorità alle aree europee sottorappresentate (Balcani ed Europa sud-orientale, Europa meridionale e Mediterraneo, Europa centrale, regione nordica e Artico, infrastrutture transfrontaliere e regimi sanzionatori UE). Copertura non esaustiva. Cutoff esaustivo invariato al `2026-12-29` (`S49`). Fonti verificate HTTP il `2027-01-02`.

## Esito dell'audit preliminare su `data/events/`

Verifica condotta su tutti i 274 file di `data/events/` (98 pre-2026) alla commit base `536e0d7a29b15412ba9d4ed55797a679c83551fe`. Nessuna delle 10 occorrenze proposte risulta presente né come voce distinta né come riformulazione:

| Area | Eventi preesistenti verificati | Candidato in `S54` | Esito |
| --- | --- | --- | --- |
| Europa centrale e sud-orientale (energia) | Nessuna voce per il `2009` o per la crisi del gas del gennaio 2009 | `OEM-20270102-101` (`2009-01-01`) | Nuova voce storica |
| Balcani / Bulgaria (sicurezza e risposta UE) | `EXT-110` riguarda Libano 2026; nessuna voce per Burgas 2012/2013 | `OEM-20270102-102` (`2012-07-18`) | Nuova voce storica |
| Europa meridionale / Mediterraneo (infrastrutture) | Nessuna voce per `pireo` o `cosco` | `OEM-20270102-103` (`2016-08-10`) | Nuova voce storica |
| Europa meridionale / Balcani occidentali (diplomazia) | `EXT-111` riguarda il caso Predator 2026; nessuna voce per `prespa` | `OEM-20270102-104` (`2018-07-11`) | Nuova voce storica |
| Mediterraneo orientale (sanzioni UE) | Nessuna voce per `2019/1894` o perforazioni nel Mediterraneo orientale | `OEM-20270102-105` (`2019-11-11`) | Nuova voce storica |
| Unione europea (sanzioni cyber) | `TL-0013` (NotPetya) e `TL-0018` (OPCW) riguardano i fatti del 2017–2018, non il regime sanzionatorio del 2020 | `OEM-20270102-106` (`2020-07-30`) | Nuova voce storica |
| Regione nordica / Norvegia (cyber parlamentare) | Nessuna voce per `storting` | `OEM-20270102-107` (`2020-08-24`) | Nuova voce storica |
| Regione nordica / Artico (cavi sottomarini) | `TL-0096` riguarda attività GUGI del 2026 senza danni ai cavi | `OEM-20270102-108` (`2022-01-07`) | Nuova voce storica |
| Europa centrale / Germania (infrastruttura ferroviaria) | Nessuna voce per `deutsche bahn` o `gsm-r` | `OEM-20270102-109` (`2022-10-08`) | Nuova voce storica |
| Europa meridionale / Italia (dipendenze strategiche) | Nessuna voce per `via della seta`, `belt and road` o `mou bri` | `OEM-20270102-110` (`2023-12-03`) | Nuova voce storica |

## OEM-20270102-101 | Crisi del gas Russia–Ucraina del gennaio 2009: interruzione dei transiti verso l'Europa

Tra il 1º e il 20 gennaio 2009 una disputa tariffaria e di debito tra Gazprom e Naftogaz portò alla sospensione delle forniture dirette di gas all'Ucraina (1º gennaio) e, dal 7 gennaio 2009, all'interruzione totale dei flussi di transito russi verso l'Europa attraverso il territorio ucraino. L'arresto colpì circa 18 Paesi europei, provocando gravi criticità nel riscaldamento invernale nei Balcani e nell'Europa sud-orientale (in particolare Bulgaria, Serbia e Bosnia-Erzegovina) e fermi industriali in Europa centrale (tra cui Slovacchia e Ungheria). L'11 gennaio 2009 la Commissione europea, la Russia e l'Ucraina firmarono i termini di riferimento per una missione internazionale di monitoraggio indipendente; i flussi ripresero il 20 gennaio 2009.

### Evidenze e limiti

Livello proposto `E1`. Comunicato ufficiale della Commissione europea `IP/09/33` dell'11 gennaio 2009 (HTTP 200) e analisi della Fondazione Eni Enrico Mattei (FEEM, HTTP 200). Il documento `SEC(2009) 977` su EUR-Lex non è stato letto direttamente in quanto il portale EUR-Lex restituisce una sfida automatica WAF (HTTP 202). La scheda documenta l'interruzione tecnica dei flussi e la mediazione europea senza attribuire in sede giuridica una responsabilità esclusiva nella disputa commerciale.

## OEM-20270102-102 | Bulgaria: attentato all'aeroporto di Burgas e successiva attribuzione istituzionale

Il 18 luglio 2012 un attentato suicida contro un autobus all'aeroporto di Burgas (Sarafovo), in Bulgaria, uccise cinque turisti israeliani e l'autista bulgaro, ferendo oltre 30 persone. Il 5 febbraio 2013 il governo bulgaro annunciò formalmente che l'inchiesta aveva raccolto elementi fondati sul coinvolgimento di membri dell'ala militare di Hezbollah; tale attribuzione contribuì nel luglio 2013 alla decisione dell'Unione europea di inserire l'ala militare di Hezbollah nell'elenco delle organizzazioni terroristiche. Nel settembre 2020 un tribunale specializzato bulgaro condannò in contumacia due complici all'ergastolo.

### Evidenze e limiti

Livello proposto `E2`. Resoconti indipendenti riaperti HTTP 200 il 2 gennaio 2027: *The Guardian* (5 febbraio 2013), *Al Jazeera* (20 febbraio 2013) e *Al Jazeera* (21 settembre 2020). Nel rispetto di `PERSON_GUARD` non vengono inseriti dati personali non necessari né nomi di persone fisiche; si registra l'evento, l'attribuzione governativa e l'esito giudiziario istituzionale. Hezbollah e l'Iran hanno negato ogni coinvolgimento.

## OEM-20270102-103 | Grecia: perfezionamento della cessione del 51% del porto del Pireo a COSCO Shipping

Il 10 agosto 2016 è stato perfezionato il trasferimento del 51% del capitale della Piraeus Port Authority (PPA) al gruppo statale cinese COSCO Shipping da parte del fondo greco per le privatizzazioni (HRADF), a seguito dell'accordo di compravendita firmato l'8 aprile 2016 nell'ambito del programma di privatizzazioni della Repubblica Ellenica. L'operazione, del valore iniziale di 280,5 milioni di euro per il primo 51% (con impegno a investimenti obbligatori e opzione per un ulteriore 16%), ha conferito a un operatore controllato da uno Stato terzo la gestione maggioritaria di uno dei principali hub portuali e logistici del Mediterraneo orientale.

### Evidenze e limiti

Livello proposto `E1`. Scheda ufficiale del progetto del fondo greco HRADF / Growthfund (`growthfund.gr`, HTTP 200) e comunicato aziendale COSCO Shipping (HTTP 200). L'operazione è un atto societario e di privatizzazione pienamente pubblico e legale: non implica di per sé condotte illecite o interferenze, ma costituisce una pietra miliare storica nelle dipendenze infrastrutturali strategiche europee.

## OEM-20270102-104 | Grecia: espulsione di due diplomatici russi e divieto d'ingresso ad altri due durante il negoziato di Prespa

L'11 luglio 2018 le autorità greche hanno reso nota la decisione di espellere due diplomatici russi e di vietare l'ingresso ad altri due funzionari, accusandoli di interferenze negli affari interni della Grecia e di attività volte a ostacolare l'Accordo di Prespa firmato il 17 giugno 2018 tra Grecia ed ex Repubblica iugoslava di Macedonia (poi Macedonia del Nord). Il Ministero degli Esteri russo ha respinto le accuse.

### Evidenze e limiti

Livello proposto `E2`. Due testate indipendenti riaperte HTTP 200 il 2 gennaio 2027: *The Guardian* (11 luglio 2018) e *RFE/RL* (11 luglio 2018). Si tratta di una misura diplomatica e di un'attribuzione statale greca: non risultano sentenze giudiziarie pubbliche sulle attività contestate e non vengono riportati nomi di singoli diplomatici (`PERSON_GUARD`).

## OEM-20270102-105 | UE: istituzione del regime sanzionatorio per le perforazioni non autorizzate nel Mediterraneo orientale

L'11 novembre 2019 il Consiglio dell'Unione europea ha adottato la Decisione (PESC) 2019/1894 (unitamente al Regolamento (UE) 2019/1890), istituendo un quadro giuridico per misure restrittive mirate in risposta alle attività di esplorazione e perforazione di idrocarburi della Turchia non autorizzate dalla Repubblica di Cipro nel Mediterraneo orientale. Il regime consente il congelamento dei beni e il divieto di ingresso nell'UE per persone fisiche ed entità responsabili o coinvolte in tali operazioni o che ostacolino la delimitazione dei confini marittimi secondo il diritto internazionale.

### Evidenze e limiti

Livello proposto `E1`. Riferimento normativo ufficiale EUR-Lex `eli/dec/2019/1894` (HTTP 202, sfida WAF per client automatici) e resoconti indipendenti HTTP 200: PubAffairs Bruxelles (dichiarazione dell'Alto Rappresentante) e Sanctions.com (sul prolungamento annuale del quadro). La pagina di `consilium.europa.eu` ha risposto HTTP 403 ai client automatici. Il quadro sanzionatorio del novembre 2019 ha istituito la base giuridica senza designare immediatamente entità nel medesimo atto istitutivo.

## OEM-20270102-106 | UE: prime sanzioni informatiche della storia dell'Unione europea (Decisione PESC 2020/1127)

Il 30 luglio 2020 il Consiglio dell'Unione europea ha adottato la Decisione (PESC) 2020/1127, imponendo per la prima volta misure restrittive (congelamento dei beni e divieto di viaggio) nell'ambito del regime orizzontale per la risposta agli attacchi informatici (`Decisione PESC 2019/797`). Le sanzioni hanno colpito sei persone fisiche e tre entità collegate ad attacchi e campagne di rilievo globale ed europeo, tra cui WannaCry (2017), NotPetya (2017), l'operazione di spionaggio Cloud Hopper e il tentativo di attacco informatico contro l'OPCW a L'Aia (2018).

### Evidenze e limiti

Livello proposto `E1`. Riferimento normativo EUR-Lex `eli/dec/2020/1127` (HTTP 202, sfida WAF per client automatici), analisi giuridica su *European Law Blog* (HTTP 200) e resoconto *The Brussels Times* (HTTP 200). Nel rispetto di `PERSON_GUARD` il record descrive l'atto istituzionale e non elenca nomi di persone fisiche. Si nota che la Decisione è collegata come risposta sanzionatoria successiva agli incidenti già presenti `TL-0013` (NotPetya) e `TL-0018` (OPCW).

## OEM-20270102-107 | Norvegia: attacco informatico al Parlamento norvegese (Stortinget)

Il 24 agosto 2020 il Parlamento norvegese (Stortinget) ha subito un attacco informatico che ha comportato la compromissione e l'esfiltrazione di dati dagli account di posta elettronica di diversi parlamentari e membri dello staff. Nell'ottobre 2020 il governo norvegese ha attribuito l'attacco alla Russia; nel dicembre 2020 il servizio di sicurezza della polizia norvegese (PST) ha concluso la valutazione tecnica attribuendo l'operazione al gruppo APT28, collegato al servizio di intelligence militare russo GRU. L'ambasciata russa a Oslo ha respinto le accuse.

### Evidenze e limiti

Livello proposto `E2`. Nota ufficiale sul sito del Parlamento norvegese `stortinget.no` (HTTP 200) e due resoconti indipendenti HTTP 200: *High North News* e *ZDNet*. BleepingComputer ha restituito HTTP 403 ai client automatici. Gli investigatori hanno indicato che gli aggressori hanno sfruttato password deboli ma non hanno ottenuto accesso esteso alla rete interna centrale del Parlamento.

## OEM-20270102-108 | Norvegia / Artico: interruzione di un cavo sottomarino in fibra ottica delle isole Svalbard

Il 7 gennaio 2022, alle ore 04:10 CET, uno dei due cavi sottomarini in fibra ottica del sistema Svalbard Undersea Cable System (gestito da Space Norway), infrastruttura critica per le comunicazioni civili e il downlink satellitare polare (SvalSat), ha subito un'interruzione in mare aperto. Il secondo cavo è rimasto operativo garantendo la continuità minima del servizio fino al ripristino della ridondanza. Le indagini tecniche e di polizia non hanno stabilito una causa dolosa né identificato pubblicamente responsabili.

### Evidenze e limiti

Livello proposto `E2`. Comunicato ufficiale di Space Norway (HTTP 200) e Policy Brief 1/2023 del Norwegian Institute of International Affairs (NUPI, PDF HTTP 200). L'evento registra un'interruzione fisica di infrastruttura critica artica senza attribuire alcun dolo o mandante (`perpetrator: null`). Distinto da `TL-0096` (attività GUGI nel 2026 senza danni ai cavi).

## OEM-20270102-109 | Germania: sabotaggio coordinato dei cavi GSM-R della rete ferroviaria Deutsche Bahn

L'8 ottobre 2022 il traffico ferroviario nel nord della Germania (Bassa Sassonia, Brema, Amburgo e Schleswig-Holstein) è rimasto paralizzato per circa tre ore a seguito del taglio deliberato e simultaneo di cavi in fibra ottica della rete radio digitale GSM-R di Deutsche Bahn in due località distinte (Herne in Nord Reno-Vestfalia e Berlino-Karow), compromettendo sia la linea primaria sia quella di ridondanza. La Procura federale generale tedesca ha assunto la titolarità delle indagini ipotizzando un atto mirato di sabotaggio.

### Evidenze e limiti

Livello proposto `E2`. Due resoconti indipendenti riaperti HTTP 200 il 2 gennaio 2027: *Al Jazeera* (8 ottobre 2022) e *RFE/RL* (8 ottobre 2022). L'evento documenta l'atto materiale di sabotaggio confermato dalle autorità tedesche; non sono stati resi pubblici esecutori, mandanti o moventi accertati (`perpetrator: null`, `sponsor: null`, `motive: null`).

## OEM-20270102-110 | Italia: notifica formale di recesso dal Memorandum d'intesa sulla Via della Seta (BRI) con la Cina

Il 3 dicembre 2023 (notizia resa pubblica il 6 dicembre 2023) il governo italiano ha trasmesso alla Cina una nota diplomatica formale comunicando la decisione di non rinnovare il Memorandum d'intesa sulla Belt and Road Initiative (BRI) firmato nel marzo 2019. Senza tale notifica entro la fine del 2023, l'accordo si sarebbe rinnovato automaticamente nel marzo 2024 per altri cinque anni. L'Italia era l'unico Paese del G7 ad aver aderito formalmente al progetto infrastrutturale di Pechino; l'esecutivo ha dichiarato l'intenzione di mantenere rapporti economici e diplomatici bilaterali con la Cina al di fuori del Memorandum.

### Evidenze e limiti

Livello proposto `E2`. Due resoconti indipendenti riaperti HTTP 200 il 2 gennaio 2027: *The Guardian* (6 dicembre 2023) e *Al Jazeera* (6 dicembre 2023). Le pagine di `apnews.com`, `csis.org` e `scmp.com` hanno restituito HTTP 403 ai client automatici; il portale `iai.it` ha restituito errore di connessione. Il testo integrale della nota diplomatica bilaterale non è stato pubblicato.

## Stato e note

Stato candidati: `needs_review`. Nessun file in `data/` è stato modificato; nessun ID canonico è stato inventato.

## Riferimenti

- R01 | European Commission (IP/09/33) | 2009-01-11 | Statement on the agreement for monitoring gas transit to the EU | <https://ec.europa.eu/commission/presscorner/detail/en/ip_09_33>
- R02 | FEEM | 2009 | Russia-Ukraine-Europe Gas Crisis of January 2009: Causes, Lessons Learned and Strategies for Europe | <https://www.feem.it/en/publications/russia-ukraine-europe-gas-crisis-of-january-2009-causes-lessons-learned-and-strategies-for-europe/>
- R03 | The Guardian | 2013-02-05 | Bulgaria blames Hezbollah for Burgas bus bomb attack | <https://www.theguardian.com/world/2013/feb/05/bulgaria-hezbollah-bus-bomb-attack>
- R04 | Al Jazeera | 2013-02-20 | Bulgaria's Hezbollah hypothesis and the EU terror list | <https://www.aljazeera.com/opinions/2013/2/20/bulgarias-hezbollah-hypothesis-and-the-eu-terror-list>
- R05 | Al Jazeera | 2020-09-21 | Two sentenced over Bulgaria bus bombing blamed on Hezbollah | <https://www.aljazeera.com/news/2020/9/21/two-sentenced-over-bulgaria-bus-bombing-blamed-on-hezbollah>
- R06 | Growthfund / HRADF | 2016-08-10 | Piraeus Port Authority S.A. (PPA) | <https://growthfund.gr/en/project/piraeus-port-authority-s-a-ppa/>
- R07 | COSCO Shipping | 2016 | Transaction of 51% stake in Piraeus Port Authority | <https://bulker.coscoshipping.com/col10718/art/2016/art_10718_82350.html>
- R08 | The Guardian | 2018-07-11 | Greece to expel Russian diplomats over alleged Macedonia interference | <https://www.theguardian.com/world/2018/jul/11/greece-to-expel-russian-diplomats-over-alleged-macedonia-interference>
- R09 | RFE/RL | 2018-07-11 | Greece Moves To Expel, Ban Russian Diplomats | <https://www.rferl.org/a/greece-moves-to-expel-ban-russian-diplomats/29359808.html>
- R10 | EUR-Lex | 2019-11-11 | Council Decision (CFSP) 2019/1894 (HTTP 202 WAF) | <https://eur-lex.europa.eu/eli/dec/2019/1894/2023-11-11/eng>
- R11 | PubAffairs Bruxelles | 2019 | Declaration by the High Representative on restrictive measures in view of Turkey's unauthorised drilling activities | <https://www.pubaffairsbruxelles.eu/eu-institution-news/declaration-by-the-high-representative-on-behalf-of-the-eu-on-the-alignment-of-certain-third-countries-concerning-restrictive-measures-in-view-of-turkeys-unauthorised-drilling-activities-in-t/>
- R12 | Sanctions.com | 2024 | EU extends sanctions over Turkiye drilling for another year | <https://sanctions.com/articles/eu-extends-sanctions-over-turkiye-drilling-for-another-year>
- R13 | EUR-Lex | 2020-07-30 | Council Decision (CFSP) 2020/1127 (HTTP 202 WAF) | <https://eur-lex.europa.eu/eli/dec/2020/1127/oj/eng>
- R14 | European Law Blog | 2020 | EU sanctions against cyber-attacks imposed and defense rights | <https://europeanlawblog.eu/eu-sanctions-against-cyber-attacks-imposed-and-defense-rights-wanna-cry/>
- R15 | The Brussels Times | 2020-07-30 | EU imposes first-ever sanctions against cyber-attacks | <https://www.brusselstimes.com/124255/eu-imposes-first-ever-sanctions-against-cyber-attacks>
- R16 | Stortinget (Norwegian Parliament) | 2020 | Cyberattack on the Storting | <https://www.stortinget.no/en/In-English/About-the-Storting/News-archive/Front-page-news/2020-2021/new-cyberattack-on-the-storting/>
- R17 | High North News | 2020-10-13 | Claims Russia Was Behind Cyber Attack Against the Norwegian Parliament | <https://en.highnorthnews.com/politics/claims-russia-was-behind-cyber-attack-against-the-norwegian-parliament/117009>
- R18 | ZDNet | 2020-12-08 | Norway says Russian hacking group APT28 is behind August 2020 parliament hack | <https://www.zdnet.com/article/norway-says-russian-hacking-group-apt28-is-behind-august-2020-parliament-hack/>
- R19 | Space Norway | 2022 | Redundancy on primary telecom connection to Svalbard restored | <https://spacenorway.com/news/redundancy-on-primary-telecom-connection-to-svalbard-restored/>
- R20 | NUPI | 2023 | NUPI Policy Brief 1/2023: Undersea cables and Svalbard | <https://www.nupi.no/en/content/download/26372/1115340/NUPI_Policy_Brief_1_23_Schia_Gjesvik_R%C3%B8dningen-FERDIG.pdf?version=8>
- R21 | Al Jazeera | 2022-10-08 | Sabotage to blame for major German rail disruption: DB | <https://www.aljazeera.com/news/2022/10/8/sabotage-to-blame-for-major-german-rail-disruption-db>
- R22 | RFE/RL | 2022-10-08 | German Rail Operator Blames Sabotage For Train Stoppage | <https://www.rferl.org/a/german-rail-operator-blames-sabotage-train-stoppage/32071278.html>
- R23 | The Guardian | 2023-12-06 | Italy to withdraw from China's Belt and Road Initiative, say sources | <https://www.theguardian.com/world/2023/dec/06/italy-to-withdraw-from-chinas-belt-and-road-initiative-say-sources>
- R24 | Al Jazeera | 2023-12-06 | Italy leaving China's Belt and Road Initiative: Reports | <https://www.aljazeera.com/news/2023/12/6/italy-leaving-chinas-belt-and-road-initiative-reports>
