---
source_id: "T-ENE-001"
source_kind: "thematic_osint"
created_at: "2026-12-10"
research_cutoff: "2026-12-10"
language: "it"
status: "proposed"
schema_version: "1.0"
canonical_data_integrated: false
advances_incremental_osint_cutoff: false
baseline_corpus: ["S03", "S04", "S08"]
case_key: "EU-PV-INVERTER-REMOTE-SERVICES-2026"
generated_by: "Claude Opus 5.5 (claude.ai), sessione di ricerca del 2026-12-10"
---

# Fonte TEMA ENE-01 | Dipendenza del fotovoltaico europeo dai servizi remoti dei produttori di inverter

**Our Enemies Monitor | Dossier tematico OSINT | Data di chiusura delle ricerche: 10 dicembre 2026 (Europe/Rome)**

> **Stato e limiti.** Questa è una **nuova fonte tematica proposta**, non un record importato nel database e non una conclusione giudiziaria. Fatti documentati, attribuzioni istituzionali, dichiarazioni di parte, ricostruzioni giornalistiche, inferenze e ipotesi hanno status distinti, indicati nel testo. Il dossier è stato redatto con Claude Opus 5.5 il 10 dicembre 2026: link e contenuti delle pagine citate vanno riverificati in sede di ingestione. Non riprodurre integralmente materiali di terzi. Che gli impianti continuino a produrre senza internet è un'inferenza da architettura e documenti indiretti, non una dichiarazione esplicita dei manuali né un test. La modalità Huawei "Upgrade now" senza conferma del proprietario poggia su una guida del 2023 reperita su un forum terzo; il rapporto dello Smart Energy Expert Group è letto tramite TaiyangNews. Il dossier non contiene istruzioni operative su dispositivi o impianti.

## Sintesi

**Domanda:** quanto dipende il fotovoltaico europeo dai servizi remoti dei produttori di inverter?

**Risposta breve:** nei due casi esaminati (Huawei residenziale, SMA commerciale) i documenti collocano nel dispositivo le funzioni di conversione e protezione. È ragionevole inferire che la sola perdita di internet non interrompa necessariamente la produzione, ma i documenti consultati non lo dimostrano con una prova diretta. Il cloud serve per monitoraggio, gestione remota dei parametri, aggiornamenti e assistenza. Permessi e responsabilità di proprietario, installatore, produttore e gestore di rete variano tra i sistemi; la possibilità di interrompere la produzione di un'intera flotta non è dimostrata.

Punti chiave:

1. **Senza internet:** la continuità della produzione è un'inferenza architetturale, non una conferma del produttore o di un test indipendente. La perdita di internet è distinta dalla perdita della comunicazione locale, per cui i manuali documentano procedure di sicurezza che possono limitare la produzione.
2. **Funzioni cloud:** monitoraggio, aggiornamenti firmware di massa, parametrizzazione remota, accesso del servizio tecnico, condivisione dati con terzi.
3. **Chi autorizza:** Huawei documenta aggiornamenti remoti; una copia del 2023 ospitata da terzi suggerisce una modalità senza conferma del proprietario, non verificata nella piattaforma attuale. SMA documenta aggiornamenti automatici e un accesso di assistenza distinto che il proprietario può abilitare con durata limitata.
4. **Incidenti:** nelle fonti consultate non è documentato uno spegnimento di massa in Europa deciso da un produttore. Negli Stati Uniti furono riportati arresti di dispositivi Deye, il cui meccanismo resta contestato. L’incidente polacco di dicembre 2025, distinto dai cloud dei produttori, non ha fermato la produzione.

Nota editoriale: dossier di lavoro per Our Enemies Monitor. Non contiene istruzioni operative su dispositivi o impianti. Nessuna modifica ai dati canonici (`data/`).

## Metodo e classificazione

Ogni affermazione porta un'etichetta di affidabilità. La mappatura sulla scala E1–E5 del corpus va fatta al momento dell'import nel database.

| Etichetta | Significato | Esempi di fonte |
| --- | --- | --- |
| **DOC-P** | Funzione documentata da fonte primaria del produttore | Manuali SMA e Huawei, pagine ufficiali di prodotto |
| **DOC-S** | Documento del produttore reperito su sito terzo, provenienza non verificata | Guida Huawei EU support ospitata su un forum |
| **IST** | Atto o valutazione di autorità pubblica | NÚKIB, Seimas lituano, ARERA, Commissione UE, CERT Polska, ENTSO-E, RDI |
| **IND** | Studio tecnico indipendente o industriale | Forescout, DNV/SolarPower Europe |
| **GIORN** | Ricostruzione giornalistica o di distributore | Reuters, heise, pv magazine, VP Solar |
| **INF** | Inferenza dell'analista da fonti documentate | Indicata come tale nel testo |
| **SCEN** | Scenario teorico, non osservato | Attacco coordinato a flotte di inverter |

Criteri:

- **Fatti documentati** solo se la funzione compare in un manuale o atto ufficiale.
- **Incidenti accertati** solo se esiste un riscontro istituzionale o una conferma delle parti coinvolte.
- **Scenari** restano tali anche quando le vulnerabilità che li rendono possibili sono reali.
- Origine geografica del produttore e vicinanza nei grafi non costituiscono prova di intenzione ostile.

## Contesto europeo

Il tema è passato in due anni da allarme di settore a politica pubblica: legge lituana, avvertimento ceco, stop ai fondi UE e raccomandazioni di un gruppo di esperti della Commissione. Le cifre sulla concentrazione del controllo remoto provengono però in larga parte da attori industriali con interessi di mercato.

**Concentrazione (da trattare con cautela):**

- L'ESMC, associazione dei produttori europei, attribuisce a Huawei e Sungrow il controllo dell'accesso remoto a 168 GW di FV in Europa, citando il rapporto DNV (p. 40) \[IND tramite parte interessata\]. [ESMC](https://esmc.solar/wp-content/uploads/2025/04/2025-04-30_PR-Inverters-Cyber.pdf)
- Per NÚKIB il 95–99% degli inverter asimmetrici venduti in Cechia per i piccoli impianti è di origine cinese \[IST\]. [NÚKIB](https://portal.nukib.gov.cz/storage/uploads/2025/09/03/cinske-stridace-v-malych-fve_tlp-clear_uid_68b80dd303f64.pdf)
- Il rapporto DNV per SolarPower Europe discute il rischio sistemico delle piattaforme remote; il suo modello non è una misura di capacità effettivamente controllata né un caso osservato.

**Cronologia regolatoria e tecnica (più recente in alto):**

| Data | Evento | Tipo |
| --- | --- | --- |
| ott 2026 | Smart Energy Expert Group (Commissione UE): rapporto "Recommendations to Address Cybersecurity Risk in Photovoltaic Generation", con tre scenari ad alto rischio e stop agli aggiornamenti automatici decisi dal produttore per impianti C&I e utility ([TaiyangNews](https://taiyangnews.info/markets/eu-experts-urge-tighter-cybersecurity-rules-solar-pv)) | IST via GIORN |
| 15 lug – 16 nov 2026 | Huawei migra il monitoraggio FusionSolar in Europa verso EnergyOrb Europe, gestita da Energy Orb B.V. ([Huawei](https://solar.huawei.com/ie/support/fusionsolar-notice), [VP Solar](https://www.vpsolar.com/en/huawei-fusionsolar-migrates-to-energyorb-europe-what-changes-from-15-july-2026/)) | DOC-P + GIORN |
| giu 2026 | Lituania: scaduto il termine per gli impianti esistenti; i gestori possono disconnettere chi non è conforme ([pv magazine](https://www.pv-magazine.com/2026/06/05/lithuanias-grid-operators-can-now-disconnect-solar-plants-without-cybersecurity-measures/)) | IST via GIORN |
| apr 2026 | Commissione UE: linee guida provvisorie che escludono dai fondi UE i progetti con inverter di fornitori ad alto rischio; deroghe decise entro il 1° novembre 2026 ([pv magazine](https://www.pv-magazine.com/2026/04/23/eu-moves-to-restrict-funding-for-projects-using-inverters-from-high-risk-suppliers/), [Euronews](https://www.euronews.com/my-europe/2026/05/04/eu-moves-to-ban-high-risk-inverters-from-china-over-cybersecurity-threats)) | IST via GIORN |
| mar 2026 | ENTSO-E, rapporto finale sul blackout iberico del 28 aprile 2025: cause legate a controllo di tensione e oscillazioni ([ENTSO-E](https://www.entsoe.eu/news/2026/03/20/entso-e-publishes-expert-panel-final-report-on-28-april-2025-blackout-in-spain-and-Portugal/)) | IST |
| gen 2026 | Proposta di revisione del Cybersecurity Act ([SolarPower Europe](https://www.solarpowereurope.org/press-releases/statement-european-commission-publish-draft-revision-of-the-cybersecurity-act)) | IST via IND |
| set 2025 | NÚKIB: avvertimento formale su trasferimento dati e gestione remota dalla Cina, con analisi sugli inverter dei piccoli impianti ([avvertimento](https://nukib.gov.cz/download/uredni_deska/2025-09-03_Varovani_predavani-dat-podepsano.pdf)) | IST |
| ago 2025 | ARERA 385/2025/R/eel: aggiornamento dell'Allegato A.72 Terna (RIGEDI), teledistacco per impianti FV ed eolici ≥100 kW in media tensione ([ARERA](https://www.arera.it/fileadmin/allegati/docs/25/385-2025-R-eel.pdf)) | IST |
| apr 2025 | DNV per SolarPower Europe: limitare accesso e controllo remoti dall'esterno dell'UE ([rapporto](https://www.solarpowereurope.org/insights/thematic-reports/solutions-for-pv-cyber-risks-to-grid-stability)) | IND |
| mar 2025 | Forescout SUN:DOWN: 46 vulnerabilità in Sungrow, Growatt e SMA, poi corrette ([Forescout](https://www.forescout.com/blog/grid-security-new-vulnerabilities-in-solar-power-systems-exposed/)) | IND |
| nov 2024 | Lituania: emendamento alla legge sull'elettricità contro l'accesso remoto da Paesi a rischio per impianti oltre 100 kW, in vigore dal 1° maggio 2025 ([LRT](https://www.lrt.lt/en/news-in-english/19/2411602/lithuania-passes-law-to-block-chinese-access-to-solar-and-wind-farm-systems)) | IST |
| mag 2023 | Paesi Bassi, RDI: rapporto su disturbi e cybersicurezza degli inverter ([RDI](https://zoek.officielebekendmakingen.nl/blg-1097261.pdf)) | IST |

Nota: il gestore di rete è un attore remoto legittimo e distinto dal produttore. In Italia il teledistacco RIGEDI è comandato dal distributore tramite gli apparati previsti dalla norma CEI 0-16 \[IST\]; che questo canale sia separato dal cloud del vendor è un'inferenza da verificare impianto per impianto \[INF\].

## Caso A: residenziale, Huawei SUN2000 con Smart Dongle e FusionSolar

Configurazione tipo: inverter monofase o trifase SUN2000 (serie L1/M1) per tetti domestici, Smart Dongle WLAN/FE o 4G, app FusionSolar e piattaforma SmartPVMS. Huawei è fra i fornitori dominanti del mercato europeo insieme a Sungrow e SMA ed è il caso più citato nel dibattito.

### 1. Produce senza internet?

**Continuità plausibile per inferenza, non dimostrata per questo caso.**

- Il dongle è il componente che collega l'inverter al sistema di gestione via rete IP o 4G \[DOC-P\]. ([manuale di connessione](https://solar.huawei.com/admin/asset/v1/pro/view/b19b9590ae2f49bb868e28de83bfd9e4.pdf))
- La pagina Huawei sul Data Act descrive archiviazione dei dati sul dispositivo e trasferimento al cloud solo se FusionSolar è configurato: il cloud è quindi un componente opzionale \[DOC-P\]. ([Huawei Data Act](https://digitalpower.huawei.com/en/eu-data-act))
- Sulla migrazione a EnergyOrb Europe, il distributore VP Solar riferisce che il cambio riguarda solo il monitoraggio e non incide sul funzionamento degli impianti \[GIORN\]. ([VP Solar](https://www.vpsolar.com/en/huawei-fusionsolar-migrates-to-energyorb-europe-what-changes-from-15-july-2026/))
- I manuali documentano procedure di sicurezza per la perdita della comunicazione locale. Questo è un evento distinto dalla perdita di internet.

### 2. Funzioni che richiedono il cloud del produttore

| Funzione | Via cloud | Alternativa locale | Fonte |
| --- | --- | --- | --- |
| Monitoraggio, storico, allarmi push | Sì | Parziale, tramite app in connessione diretta | DOC-P |
| Aggiornamento firmware di flotta | Sì | Sì, aggiornamento locale | [Huawei](https://solar.huawei.com/en/professionals/all-products/smart-pv-management-system-installer) (DOC-P) |
| Parametrizzazione remota | Sì, dal profilo installatore | Sì, commissioning locale | [guida commissioning](https://support.huawei.com/enterprise/en/doc/EDOC1100273864/83366d33/maintenance) (DOC-P) |
| Accesso dati di terzi (API) | Sì, OAuth con accordo API Huawei, revocabile dall'utente | No | [Huawei Data Act](https://digitalpower.huawei.com/en/eu-data-act) (DOC-P) |
| Assistenza remota del produttore | Sì: Huawei indica aggiornamenti software 24×7 e troubleshooting remoto 9×5 | No | [SLA Huawei](https://digitalpower.huawei.com/admin/asset/v1/pro/view/6a9f31d23fdf4226902f98d4f6a2252c.pdf) (DOC-P, contesto commerciale) |

### 3. Chi può autorizzare modifiche o aggiornamenti da remoto

- **Installatore:** crea l'account del proprietario e ne definisce l'ambito; il manuale SmartPVMS lo documenta \[DOC-P\]. ([SmartPVMS](https://support.huawei.com/enterprise/en/doc/EDOC1100376808/657b5f36/overview))
- **Conferma del proprietario:** una copia del 2023 ospitata da un forum terzo descrive modalità di aggiornamento con e senza conferma preventiva. Non è stato possibile autenticare quella copia o confermare che descriva il comportamento della piattaforma attuale.
- **Consenso dichiarato, non verificato:** una knowledge base di un distributore descrive la registrazione del consenso da parte dell'installatore; non basta a dimostrare come venga verificato nella piattaforma attuale.
- **Produttore e gestore piattaforma:** non è documentato se il personale Huawei o il gestore europeo possa avviare aggiornamenti sugli impianti considerati senza coinvolgere l'installatore. Servono responsabilità e regole di autorizzazione documentate.
- **Gestore di rete:** per il residenziale in bassa tensione non emerge un canale di comando remoto analogo al RIGEDI italiano \[INF\].

## Caso B: commerciale, SMA Sunny Tripower con Data Manager M e Sunny Portal

Configurazione tipo: inverter trifase SMA Sunny Tripower per tetti industriali, SMA Data Manager M come controllore d'impianto al punto di connessione, Sunny Portal powered by ennexOS come piattaforma cloud. Il caso serve da controllo: il produttore è europeo, ma l'architettura cloud è analoga.

### 1. Produce senza internet?

**Continuità plausibile per inferenza, distinta dalle procedure di sicurezza della rete locale.**

- I servizi di rete (limitazione di potenza attiva, potenza reattiva, immissione zero) sono gestiti dal Data Manager in sito, al punto di connessione \[DOC-P\]. ([SMA](https://www.sma.de/en/products/monitoring-control/data-manager-m))
- La perdita di comunicazione fra portale e impianto genera un avviso nel Sunny Portal: è trattata come evento di monitoraggio \[DOC-P\]; che la produzione prosegua è un'inferenza \[INF\]. ([Sunny Portal + Data Manager](https://manuals.sma.de/Business-Systeme-PL/en-US/15213608971.html))
- I manuali documentano procedure di sicurezza quando si perde la comunicazione locale; il comportamento dipende dalla configurazione e non dimostra l'effetto della sola perdita di internet.

### 2. Funzioni che richiedono il cloud del produttore

| Funzione | Via cloud | Alternativa locale | Fonte |
| --- | --- | --- | --- |
| Monitoraggio, analisi, report | Sì | Parziale, interfaccia web del Data Manager | DOC-P |
| Parametrizzazione remota di Data Manager e inverter, anche su tutto l'impianto | Sì | Sì, in sito | [SMA](https://manuals.sma.de/Business-Systeme-PL/en-US/15213608971.html) (DOC-P) |
| Aggiornamenti firmware | Sì, SMA Update Portal e aggiornamento automatico | Sì, via USB | [datasheet EDMM-10](https://files.sma.de/downloads/EDMM-10-DS-en-42.pdf) (DOC-P) |
| Gestione energia avanzata (SMA Premium, Smart Connected) | Sì | No | [SMA](https://manuals.sma.de/SMA-Premium/en-US/16914998667.html) (DOC-P) |
| Accesso del servizio SMA | Sì, per il servizio autorizzato | No | [PUK 2.0](https://manuals.sma.de/EDMM-10/en-US/15858583179.html) (DOC-P) |

### 3. Chi può autorizzare modifiche o aggiornamenti da remoto

- **Amministratore e installatore:** nel Sunny Portal l'account che registra l'impianto riceve diritti di amministratore; amministratore e installatore possono configurare parametri, importarli e attivare l'accesso di servizio, l'utente semplice no \[DOC-P\]. ([SMA](https://manuals.sma.de/Business-Systeme-PL/en-US/14317590283.html))
- **Aggiornamenti automatici:** SMA dichiara l'aggiornamento automatico attivo di default sui propri prodotti \[DOC-P\]; il Data Manager installa gli aggiornamenti sui dispositivi collegati anche quando la funzione è disattivata nei loro parametri \[DOC-P\]. ([SMA blog](https://www.sma-sunny.com/en/auto-update-how-to-enable-this-setting/), [manuale](https://manuals.sma.de/ennexOS/en-US/14258192139.html))
- **Servizio SMA:** con PUK 2.0 il proprietario decide se e per quanto tempo il servizio autorizzato può accedere; senza configurazione l'accesso non è possibile \[DOC-P\]. ([SMA](https://manuals.sma.de/EDMM-10/en-US/15858583179.html)) Il canale degli aggiornamenti automatici è distinto da questo consenso \[INF\].
- **Gestore di rete:** i setpoint del gestore arrivano al Data Manager tramite ingressi digitali o interfacce dedicate; in Italia gli impianti ≥100 kW in media tensione sono soggetti al teledistacco RIGEDI \[IST\].
- **Contrasto con le raccomandazioni UE:** il gruppo di esperti della Commissione chiede, per impianti commerciali e superiori, aggiornamenti manuali controllati al posto di quelli automatici decisi dal produttore \[IST via GIORN\]. Il default SMA va nella direzione opposta.
- **Rischio cloud anche per il vendor europeo:** Forescout ha segnalato una vulnerabilità nel portale SMA, non negli inverter, successivamente corretta (CVE-2025-0731).

## Incidenti accertati e scenari teorici

Nessuna fonte consultata documenta uno spegnimento di massa in Europa deciso dal produttore di un inverter. Il caso Deye documenta segnalazioni di dispositivi fermi, non il meccanismo; il caso polacco documenta un incidente distinto dal cloud dei produttori.

### Eventi documentati

| Data | Evento | Cosa è accertato | Cosa resta aperto | Stato |
| --- | --- | --- | --- | --- |
| dic 2025 | Incidente informatico presso operatori energetici in Polonia ([CERT Polska](https://cert.pl/en/posts/2026/01/incident-report-energy-sector-2025/)) | Comunicazione con il distributore interrotta; produzione non interrotta | Il governo polacco indica servizi russi; non è documentato un legame con il cloud dei produttori | Incidente accertato |
| nov 2024 | Inverter Deye fermi con messaggio di errore negli Stati Uniti ([heise](https://heise.de/-10183716)) | Dispositivi fermi; Deye attribuisce il blocco a un controllo di autorizzazione integrato e automatico | Deye nega controllo remoto; non chiarisce se il controllo passi dal cloud. Estensione a Regno Unito e Pakistan riportata solo da blog | Incidente accertato, meccanismo contestato \[GIORN + dichiarazioni delle parti\] |
| mag 2025 | Dispositivi di comunicazione non documentati in alcuni inverter e batterie cinesi negli USA ([pv magazine su Reuters](https://www.pv-magazine.com/2025/05/14/hidden-devices-found-in-chinese-made-inverters-in-the-us-reports-reuters/)) | Due fonti anonime; produttori e numero non indicati | Nessuna verifica indipendente pubblica | Segnalazione non verificata \[GIORN\] |
| mar 2025 | Forescout SUN:DOWN: 46 vulnerabilità in Sungrow, Growatt, SMA ([Forescout](https://www.forescout.com/blog/grid-security-new-vulnerabilities-in-solar-power-systems-exposed/)) | Vulnerabilità reali, corrette dai vendor | Nessuno sfruttamento osservato riportato | Vulnerabilità accertate \[IND\] |
| 28 apr 2025 | Blackout iberico ([ENTSO-E](https://www.entsoe.eu/news/2026/03/20/entso-e-publishes-expert-panel-final-report-on-28-april-2025-blackout-in-spain-and-Portugal/)) | Distacchi a cascata con forte peso delle risorse a inverter, per cause di tensione e oscillazioni | Non è un evento cyber e non va usato come prova di manipolazione | Incidente accertato, non pertinente come attacco \[IST\] |
| mag 2023 | Test RDI su 9 inverter di 8 produttori nei Paesi Bassi ([RDI](https://zoek.officielebekendmakingen.nl/blg-1097261.pdf)) | Carenze di cybersicurezza rilevate in laboratorio | Nessun incidente sul campo collegato | Valutazione istituzionale \[IST\] |

### Scenari teorici (non osservati)

- Le valutazioni europee citano rischi per la disponibilità e l'integrità dei servizi remoti e per la sicurezza della filiera. Sono scenari, non prove di incidenti o di impatto quantificato.
- NÚKIB valuta un rischio legato ai fornitori; una valutazione di capacità non dimostra intenzione né uso.

## Tabella comparativa

I documenti consentono di confrontare ruoli, gestione degli aggiornamenti e giurisdizione. La continuità senza internet resta un'inferenza in entrambi i casi.

| Dimensione | Caso A: Huawei residenziale | Caso B: SMA commerciale |
| --- | --- | --- |
| Produttore e sede | Huawei Digital Power, Cina | SMA Solar Technology, Germania |
| Piattaforma cloud in Europa | FusionSolar, migrata a EnergyOrb Europe (Energy Orb B.V.) entro il 16 nov 2026 \[DOC-P + GIORN\] | Sunny Portal powered by ennexOS \[DOC-P\] |
| Produzione senza internet | Plausibile, non dimostrata | Plausibile, non dimostrata |
| Perdita del link locale | Procedure di sicurezza documentate, distinte dalla perdita di internet | Procedure di sicurezza documentate, distinte dalla perdita di internet |
| Aggiornamenti firmware remoti | Sì, anche di flotta | Sì, automatici attivi di default |
| Chi avvia l'aggiornamento | Ruolo dell'installatore documentato; modalità esatte da verificare sulla piattaforma attuale | La funzione automatica è configurabile dai ruoli autorizzati |
| Consenso del proprietario | La copia non verificata del 2023 suggerisce modalità diverse; politica attuale non accertata | Aggiornamenti automatici distinti dall'accesso di assistenza autorizzato dal proprietario |
| Parametrizzazione remota | Profilo installatore \[DOC-P\] | Amministratore e installatore, anche su tutto l'impianto \[DOC-P\] |
| Accesso del personale del produttore | Assistenza remota prevista; perimetro sugli impianti residenziali non documentato | Solo se abilitato dal proprietario, con durata definita \[DOC-P\] |
| Canale del gestore di rete | Non rilevato per il caso residenziale | Dipende da requisiti e configurazione del gestore |
| Vulnerabilità note | Nessuna nuova nel campione Forescout (Huawei analizzata) \[IND\] | Una, nel portale, corretta \[IND\] |
| Esposizione regolatoria | Paese d'origine classificato ad alto rischio nelle linee guida UE sui fondi; la legge lituana non si applica sotto 100 kW \[IST\] | Nessuna restrizione di fornitore \[IST\] |
| Incidenti accertati legati al vendor | Nessuno \[IST/GIORN\] | Nessuno \[IST/GIORN\] |

## Tesi, obiezione, prove mancanti

### Tesi per l'articolo

Nei due casi esaminati, i documenti suggeriscono che la conversione elettrica sia locale. Le piattaforme remote hanno invece rilevanza concreta per gli aggiornamenti e la gestione dei parametri. Il confronto dovrebbe quindi riguardare chi autorizza le modifiche, come restano tracciate e come si mantiene la disponibilità, non solo il paese del produttore.

### La migliore obiezione

Il canale remoto favorisce anche la difesa: gli aggiornamenti correggono vulnerabilità documentate. L'incidente polacco, inoltre, non è ricondotto al cloud dei produttori e non ha fermato la produzione. Concentrarsi sull'origine dell'inverter può non affrontare le altre superfici di rischio e può rallentare le correzioni.

**Risposta possibile:** l'obiezione sposta il tema dalla rimozione del canale remoto alla sua governance (firma verificabile, server in giurisdizione UE, rilasci graduali, consenso registrato del proprietario), ma non smentisce la tesi.

### Prove ancora mancanti

- [ ] Riscontri di una valutazione indipendente e autorizzata sulla continuità della produzione al venir meno dei servizi remoti.
- [ ] Testo ufficiale del rapporto dello Smart Energy Expert Group, finora letto solo tramite TaiyangNews.
- [ ] Politica vigente Huawei/EnergyOrb sulla conferma del proprietario, oltre alla copia del 2023 ospitata da terzi.
- [ ] Assetto proprietario di Energy Orb B.V. e responsabilità documentate per autorizzazione e audit degli aggiornamenti.
- [ ] Per entrambi i vendor: possibilità per il personale del produttore di avviare aggiornamenti senza installatore, e relativi log di audit.
- [ ] Caso Deye: analisi tecnica indipendente sul canale di attivazione del blocco (cloud o controllo locale) ed elenco verificato dei Paesi coinvolti.
- [ ] Segnalazione Reuters: identità dei produttori, natura dei componenti, conferme ufficiali USA.
- [ ] Metodologia della stima DNV di 168 GW sotto controllo remoto di Huawei e Sungrow.
- [ ] Testo scritto delle linee guida della Commissione dell'aprile 2026 e lista delle deroghe concesse entro il 1° novembre 2026.
- [ ] Dati italiani: quota di inverter per vendor nel residenziale e nel C&I, da GSE o ARERA.
- [ ] Lituania: esiti degli audit di conformità dopo giugno 2026 e numero di impianti disconnessi.

## Fonti

Pagine consultate il 10 dicembre 2026. Le fonti segnate "via" sono state lette attraverso una ricostruzione secondaria.

**Manuali e documenti dei produttori**

- Huawei, [FusionSolar Smart PV Management System Connection User Manual (Inverters + SDongle)](https://solar.huawei.com/admin/asset/v1/pro/view/b19b9590ae2f49bb868e28de83bfd9e4.pdf)
- Huawei, [SUN2000-(3KTL-10KTL)-M0 User Manual, Setting Export Limitation Parameters](https://support.huawei.com/enterprise/en/doc/EDOC1100059932/67bed395/setting-export-limitation-parameters)
- Huawei, [SmartPVMS 24.5.0 User Manual, Overview](https://support.huawei.com/enterprise/en/doc/EDOC1100376808/657b5f36/overview)
- Huawei, [FusionSolar App and SUN2000 App Device Commissioning Guide](https://support.huawei.com/enterprise/en/doc/EDOC1100273864/83366d33/maintenance)
- Huawei, [Smart PV Management System (Installer)](https://solar.huawei.com/en/professionals/all-products/smart-pv-management-system-installer)
- Huawei Digital Power, [Pre-contractual Information under the EU Data Act](https://digitalpower.huawei.com/en/eu-data-act)
- Huawei Digital Power, [condizioni di servizio e SLA](https://digitalpower.huawei.com/admin/asset/v1/pro/view/6a9f31d23fdf4226902f98d4f6a2252c.pdf)
- Huawei, [FusionSolar Notice (Irlanda)](https://solar.huawei.com/ie/support/fusionsolar-notice)
- Huawei EU support, [Upgrade SUN2000 devices on FusionSolar7 (copia su forum terzo, DOC-S)](https://community.jeedom.com/uploads/short-url/k4AYIyxrMlmDF2qTvO8uYVPWXFA.pdf)
- SMA, [Data Manager M, prodotto](https://www.sma.de/en/products/monitoring-control/data-manager-m) e [datasheet EDMM-10](https://files.sma.de/downloads/EDMM-10-DS-en-42.pdf)
- SMA, [Sunny Portal powered by ennexOS con Data Manager](https://manuals.sma.de/Business-Systeme-PL/en-US/15213608971.html) e [introduzione e diritti utente](https://manuals.sma.de/Business-Systeme-PL/en-US/14317590283.html)
- SMA, [Function of the fallback behavior](https://manuals.sma.de/EDMM-10/en-US/14607392139.html), [fallback contatore](https://manuals.sma.de/EDMM-10/en-US/14619075979.html), [limitazione di potenza attiva](https://manuals.sma.de/Business-Systeme-PL/en-US/14620400779.html)
- SMA, [Configuring Service Access (PUK 2.0)](https://manuals.sma.de/EDMM-10/en-US/15858583179.html)
- SMA, [aggiornamento automatico dei dispositivi collegati](https://manuals.sma.de/ennexOS/en-US/14258192139.html) e [Auto-update attivo di default](https://www.sma-sunny.com/en/auto-update-how-to-enable-this-setting/)
- SMA, [Activating SMA Premium via Sunny Portal](https://manuals.sma.de/SMA-Premium/en-US/16914998667.html)

**Autorità pubbliche**

- CERT Polska, [Energy Sector Incident Report, 29 December 2025](https://cert.pl/en/posts/2026/01/incident-report-energy-sector-2025/) e [follow-up](https://cert.pl/en/posts/2026/08/incident-follow-up-report-energy-sector-2025/)
- NÚKIB, [Analisi sugli inverter cinesi nei piccoli impianti FV](https://portal.nukib.gov.cz/storage/uploads/2025/09/03/cinske-stridace-v-malych-fve_tlp-clear_uid_68b80dd303f64.pdf) e [avvertimento del 3 settembre 2025](https://nukib.gov.cz/download/uredni_deska/2025-09-03_Varovani_predavani-dat-podepsano.pdf)
- ENTSO-E, [Rapporto finale sul blackout del 28 aprile 2025](https://www.entsoe.eu/news/2026/03/20/entso-e-publishes-expert-panel-final-report-on-28-april-2025-blackout-in-spain-and-Portugal/)
- ARERA, [Deliberazione 385/2025/R/eel](https://www.arera.it/fileadmin/allegati/docs/25/385-2025-R-eel.pdf) e [Deliberazione 79/2015/R/eel](https://www.arera.it/atti-e-provvedimenti/dettaglio/15/079-15)
- Rijksinspectie Digitale Infrastructuur, [Onderzoek storingsproblematiek en cyberveiligheid omvormers voor zonnepanelen](https://zoek.officielebekendmakingen.nl/blg-1097261.pdf)
- Seimas lituano, via [LRT](https://www.lrt.lt/en/news-in-english/19/2411602/lithuania-passes-law-to-block-chinese-access-to-solar-and-wind-farm-systems) ed [ESMC](https://esmc.solar/lithuanian-parliament-bans-remote-access-of-companies-from-china-to-lithuanian-solar-wind-and-storage-devices/)
- Commissione UE, Smart Energy Expert Group, via [TaiyangNews](https://taiyangnews.info/markets/eu-experts-urge-tighter-cybersecurity-rules-solar-pv)
- Commissione UE, linee guida sui fondi, via [pv magazine](https://www.pv-magazine.com/2026/04/23/eu-moves-to-restrict-funding-for-projects-using-inverters-from-high-risk-suppliers/) ed [Euronews](https://www.euronews.com/my-europe/2026/05/04/eu-moves-to-ban-high-risk-inverters-from-china-over-cybersecurity-threats)

**Studi tecnici e industriali**

- Forescout Vedere Labs, [SUN:DOWN](https://www.forescout.com/blog/grid-security-new-vulnerabilities-in-solar-power-systems-exposed/) e [rapporto completo](https://www.forescout.com/resources/sun-down-research-report)
- DNV per SolarPower Europe, [Solutions for PV Cyber Risks to Grid Stability](https://www.solarpowereurope.org/insights/thematic-reports/solutions-for-pv-cyber-risks-to-grid-stability)
- ESMC, [Restrict Remote Access of PV Inverters from High-Risk Vendors](https://esmc.solar/wp-content/uploads/2025/04/2025-04-30_PR-Inverters-Cyber.pdf) (parte interessata)

**Stampa e distributori**

- heise online, [Deactivated Deye and Sol-Ark inverters in the USA](https://heise.de/-10183716)
- pv magazine, [Hidden devices found in Chinese-made inverters in the US, reports Reuters](https://www.pv-magazine.com/2025/05/14/hidden-devices-found-in-chinese-made-inverters-in-the-us-reports-reuters/)
- pv magazine, [Lithuania's grid operators can now disconnect solar plants](https://www.pv-magazine.com/2026/06/05/lithuanias-grid-operators-can-now-disconnect-solar-plants-without-cybersecurity-measures/)
- BleepingComputer, [Dozens of solar inverter flaws could be exploited to attack power grids](https://www.bleepingcomputer.com/news/security/dozens-of-solar-inverter-flaws-could-be-exploited-to-attack-power-grids/amp/)
- VP Solar, [Huawei FusionSolar migrates to EnergyOrb Europe](https://www.vpsolar.com/en/huawei-fusionsolar-migrates-to-energyorb-europe-what-changes-from-15-july-2026/)
- Solar Kit, [Huawei software update](https://support.solar-kit.eu/en/knowledge-base/huawei-software-update)
