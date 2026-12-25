# Lacune del corpus

Lacune trovate da due agenti con prospettive diverse e scelte dalla sessione principale. "Assente" significa non trovato con le ricerche indicate in `data/` e `sources/`: non prova che il fatto non esista altrove.

## 1. Ungheria assente dall'archivio: la presunta rete di intelligence presso la rappresentanza ungherese all'UE

- **Tipo:** lacuna reale
- **Perché conta:** Uno Stato membro è sospettato di aver raccolto informazioni dentro le istituzioni UE: categoria che l'archivio non prevede. L'8 maggio 2026 la Commissione ha detto che non è emersa alcuna violazione grave della sicurezza e che non è possibile attribuire responsabilità o coinvolgimenti individuali (Agence Europe). Euronews (2 luglio 2026) riferisce una lettera della Commissione ai deputati, trapelata e non pubblicata: ufficiali di intelligence avrebbero avvicinato funzionari di nazionalità ungherese, con un compito che «sembra» andare oltre quello diplomatico, fra 2012 e 2018. È un'attribuzione interna riferita dalla stampa, non un accertamento giudiziario. Alternativa: raccolta diplomatica aggressiva, senza danno accertato. person_claim_withheld per ogni responsabilità individuale.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'ungher|hungar|magyar|budapest|[nome omesso]' -> file: data=0, sources=0, content/articles=0 | grep -rilE --exclude='*.en.md' 'rappresentanza permanente|permanent representation' -> file: data=0, sources=0, content/articles=0
- **Prima fonte da leggere:** Lettera della Commissione ai deputati del Parlamento europeo sull'indagine interna (non trovata in versione pubblica). Aperte: Agence Europe sulla dichiarazione dell'8 maggio 2026 (source_url) e la cronaca di Euronews del 2 luglio 2026 sulla lettera (https://agenceurope.eu/en/bulletin/article/13865/17/allegations-of-internal-spying-by-hungary-eu-institution-was-unable-to-attribute-any-individual-responsibility)
- **Domanda:** Che cosa ha accertato la Commissione sulla presunta rete, con quali strumenti, e perché la conclusione pubblica di maggio 2026 è più prudente della lettera riferita a luglio?
- **Record vicini:** EU, EC, TL-0075, TL-0026

## 2. Confine bielorusso: le tre sentenze della Grande Camera del 24 novembre 2026

- **Tipo:** lacuna reale
- **Perché conta:** Il corpus registra la strumentalizzazione dei flussi (TL-0028) e le sanzioni (TL-0030), ma non il limite giuridico alla risposta europea. Lo stesso giorno la Corte EDU ha deciso tre casi con esiti diversi: per la Polonia violazione dell'articolo 3 per il rinvio di un ricorrente; per la Lituania nessuna violazione dell'articolo 3 (11 voti a 6) ma detenzione contraria all'articolo 5; per la Lettonia esito misto. La Corte definisce la strumentalizzazione ai fini di questi casi e fissa un criterio che lavora in due direzioni: il rinvio verso lo Stato che strumentalizza non viola di per sé l'articolo 3, ma le autorità devono individuare chi è in evidente vulnerabilità o indica elementi specifici di un rischio reale e immediato. L'onere della prova iniziale, nel secondo caso, è della persona. Gli obblighi di diritto UE sull'asilo restano impregiudicati. Spiegazione alternativa alla lettura «Stato colpevole o innocente»: gli esiti dipendono da giurisdizione e prove individuali.
- **Prova dell'assenza:** grep -rliE '42120/21|42165/21|17764/22' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'H\.M\.M\.|C\.O\.C\.G|A\.R\. and Others' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'pushback|push-back|respingiment' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'Grande Camera|Grand Chamber' data|sources|content -> data=0, sources=0, content=0
- **Prima fonte da leggere:** Corte EDU, Grande Camera, 24/11/2026: n. 42120/21 (Polonia), n. 42165/21 (Lettonia), n. 17764/22 (Lituania). Aperti: sintesi legali 002-14740, 002-14742, 002-14747 e sentenza 001-253954 (https://hudoc.echr.coe.int/app/conversion/docx/html/body?library=ECHR&id=002-14740)
- **Domanda:** Che cosa può fare uno Stato quando un altro Stato spinge persone al suo confine, e che cosa resta vietato?
- **Record vicini:** TL-0028, TL-0030, TL-0042, TL-0117, BY, G-0060

## 3. L'aereo della presidente della Commissione a Plovdiv: un'attribuzione alla Russia smentita da Sofia in quattro giorni

- **Tipo:** lacuna reale
- **Perché conta:** Caso contestato che manca proprio dove servirebbe: la cronologia GNSS di ART-0004 salta dal 6 giugno al 3 ottobre 2025. La Commissione aveva riferito che le autorità bulgare sospettavano un'interferenza russa. Il 4 settembre 2025 il primo ministro bulgaro ha detto al parlamento che non risultavano disturbi prolungati; il vice primo ministro ha negato che Sofia avesse trasmesso alla Commissione informazioni in tal senso. Gli strumenti a terra non hanno rilevato nulla, ma il governo non ha escluso rilevazioni di bordo, una registrazione riporta problemi GPS segnalati dal pilota e gli analisti sentiti da Euronews restano divisi. È smentita la base bulgara dell'attribuzione, non ogni anomalia; una rettifica formale della Commissione non è stata trovata.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'plovdiv|[nome omesso].{0,80}(gps|gnss|aereo|plane)|flightradar' -> file: data=0, sources=0, content/articles=0 | grep -niE 'agosto 2025|settembre 2025' content/articles/ART-0004.it.md -> 0 righe
- **Prima fonte da leggere:** Resoconto stenografico del parlamento bulgaro del 4 settembre 2025 (non aperto); source_url è la ricostruzione di Euronews (https://www.euronews.com/my-europe/2025/09/04/no-russian-gps-jamming-bulgaria-u-turns-on-claim-that-von-der-leyens-plane-was-targeted-by)
- **Domanda:** Chi ha formulato per primo l'attribuzione, su quali dati, e la Commissione l'ha mai corretta formalmente?
- **Record vicini:** ART-0004, GNSS, EASA, TL-0090

## 4. Sospette intercettazioni fra alleati: i fascicoli NSA e GCHQ in Germania, Belgio e Danimarca

- **Tipo:** lacuna reale
- **Perché conta:** L'archivio dedica un capitolo agli Stati Uniti ma non registra alcun fascicolo su operazioni di intelligence statunitensi o britanniche contro europei. Germania: indagine sul telefono della cancelliera chiusa il 12 giugno 2015 perché il sospetto non era provabile in giudizio; il documento circolato non era un ordine di intercettazione autentico, ma una trascrizione. Belgio: un rapporto riservato della procura federale, riferito dalla stampa nel 2018, indica l'intelligence britannica come principale attore dell'intrusione in Belgacom e riferisce il rifiuto di Londra di cooperare. Danimarca: la commissione d'inchiesta del dicembre 2021 non trovò motivo di critica al servizio militare; la relazione è classificata, pubblica è solo una sintesi. Alternativa: chiusure dovute a prove insufficienti, non a riguardo politico.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'dunhammer|gchq|belgacom|proximus|generalbundesanwalt|five eyes|echelon' -> file: data=0, sources=0, content/articles=0 | ricerca della sigla NSA come parola intera -> 0 file in data, sources e content | il nome della cancelliera compare in un solo file di sources (IND_01), in contesto nucleare
- **Prima fonte da leggere:** Comunicato del Generalbundesanwalt del 12 giugno 2015 (sito non raggiungibile); source_url è la cronaca giuridica di LTO dello stesso giorno. Per il Belgio aperto il Brussels Times: https://www.brusselstimes.com/51476/british-intelligence-hacked-belgacom-then-sabotaged-investigation. Per la Danimarca la sintesi ufficiale non è stata aperta (il sito del Folketing rifiuta l'accesso automatico): esito noto da risultati di ricerca, da ricontrollare (https://www.lto.de/recht/nachrichten/n/ermittlungen-handy-merkel-nsa-spionage-eingestellt)
- **Domanda:** Con quale scala di prova l'archivio classificherebbe un'operazione di un alleato se applicasse gli stessi criteri usati per il GRU?
- **Record vicini:** US, GB, TL-0008

## 5. A7 e il token A7A5: l'anello mancante fra Promsvyazbank e i pagamenti elettorali moldavi

- **Tipo:** lacuna reale
- **Perché conta:** Il corpus ha il nodo PSB e i pagamenti moldavi, ma non la società A7. Il 15 luglio 2025 il Consiglio UE ha inserito A7 OOO nell'elenco sulla destabilizzazione della Moldova (decisione PESC 2025/1435): la motivazione afferma che A7 fu usata per trasferire denaro a elettori in cambio di voti nel referendum e nelle presidenziali del 2024. Il 14 agosto 2025 OFAC ha designato A7 per il sostegno all'exchange Garantex e ne attribuisce la proprietà a più soggetti già sanzionati, fra cui la banca PSB; il nesso fra PSB e i pagamenti nasce dall'unione di due atti, nessuno dei quali lo afferma da solo; ha designato anche la società kirghisa Old Vector, emittente di A7A5. L'UE vieta le operazioni in A7A5 dal 25 novembre 2025. Sono attribuzioni e misure amministrative (E2), non condanne: la motivazione UE non riporta importi, date o tracciati. Nessuno degli atti aperti collega il token A7A5 ai pagamenti elettorali. Spiegazione alternativa: A7 può servire soprattutto al commercio russo colpito dalle sanzioni.
- **Prova dell'assenza:** Ricerca di 'A7A5|Garantex|Grinex|Old Vector|stablecoin' e di A7 come parola intera in data, sources e content -> 0 file. PSB è presente come entità; TL-0053, TL-0077 e G-0021 trattano i pagamenti moldavi senza nominare A7. Anche la designazione UE del 15 luglio 2025 manca
- **Prima fonte da leggere:** Consiglio UE, decisione (PESC) 2025/1435 del 15/07/2025, allegato, voce A7 OOO (aperta: http://publications.europa.eu/resource/celex/32025D1435; una rettifica del 13/08/2025 è segnalata, non aperta); US Treasury OFAC, comunicato sb0225 del 14/08/2025; regolamento (UE) 2025/2033, articolo 5ba e allegato LIII (aperti) (http://publications.europa.eu/resource/celex/32025D1435)
- **Domanda:** Su quali prove il Consiglio UE afferma che A7 trasferì denaro agli elettori moldavi, e un tribunale o un tracciamento indipendente lo conferma?
- **Record vicini:** PSB, SHOR, MOLDP, EXT-029, EXT-052, TL-0053, TL-0077, TL-0115, G-0021, H21

## 6. Graphite in Italia: la relazione COPASIR manca accanto al record su Paragon

- **Tipo:** lacuna reale
- **Perché conta:** TL-0078 dice che cliente e autorità non sono identificati in modo pubblico e univoco. La relazione parlamentare approvata il 4 giugno 2025 riferisce però che AISE e AISI avevano contratti con Paragon, poi rescissi, e riconosce attività su alcuni soggetti, che giudica conformi alla legge. Resta aperto il caso dei giornalisti. Il Comitato non trova un impiego dei servizi per quello esaminato; Citizen Lab il 12 giugno 2025 indica su base forense altri due casi senza nominare l'operatore. A marzo 2026, secondo la stampa, la consulenza tecnica depositata alle procure di Roma e Napoli ha trovato su tre telefoni Android, uno di un giornalista, tracce compatibili con Graphite, risalenti alla stessa notte; sul server in uso all'AISI non risulta attività verso il giornalista. Si procede contro ignoti. Spiegazione alternativa: cliente estero o altro operatore. Nomi dei bersagli: person_claim_withheld.
- **Prova dell'assenza:** Ricerca di 'COPASIR|XXXIV' e di AISE e AISI come parole intere in data, sources e content -> 0 file. PARAGON, GRAPHITE e TL-0078 esistono, senza l'atto parlamentare; G-0053 riporta ancora «clienti operativi non identificati». Anche la consulenza del marzo 2026 manca
- **Prima fonte da leggere:** Parlamento italiano, COPASIR, Doc. XXXIV n. 4, approvata il 4/06/2025, trasmessa il 5/06/2025 (aperta). Per la consulenza del marzo 2026 solo stampa, aperta: https://tg24.sky.it/cronaca/2026/03/05/caso-paragon-news (https://documenti.camera.it/_dati/leg19/lavori/documentiparlamentari/IndiceETesti/034/004/INTERO.pdf)
- **Domanda:** Che cosa è ammesso dallo Stato, che cosa è provato dalle analisi e chi ha colpito i giornalisti, se non i servizi italiani?
- **Record vicini:** TL-0078, PARAGON, GRAPHITE, G-0052, G-0053, H05

## 7. Pegasus in Spagna: due archiviazioni per mancata cooperazione di Israele

- **Tipo:** lacuna reale
- **Perché conta:** L'archivio documenta altre infezioni da spyware (TL-0111 per Pegasus, TL-0078 per Graphite) e cita CatalanGate nelle fonti, ma non l'esito giudiziario spagnolo. Il 22 gennaio 2026 il Consiglio del potere giudiziario ha comunicato la seconda archiviazione provvisoria della causa sui telefoni del presidente del governo e di tre ministri: le rogatorie rimaste ineseguite da Israele impediscono di cercare gli autori. Anche la prima, nel luglio 2023, era motivata con la mancata cooperazione israeliana. Non è una smentita dell'infezione, né un'attribuzione a uno Stato: la mancata risposta non prova chi abbia ordinato l'operazione.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'audiencia nacional|comisi[oó]n rogatoria|rogatori|catalangate' -> file: data=0, sources=2, content/articles=0 (CatalanGate citato in S01 e S06; la causa dell'Audiencia Nacional mai) | 'pegasus' -> file: data=7, sources=11, content/articles=0 (nessun file riguarda la causa spagnola)
- **Prima fonte da leggere:** Comunicato dell'Audiencia Nacional, 22 gennaio 2026 (https://www.poderjudicial.es/cgpj/es/Poder-Judicial/Audiencia-Nacional/Oficina-de-Comunicacion/Notas-de-prensa/El-juez-de-la-Audiencia-Nacional-archiva-por-segunda-vez-el--caso-Pegasus--ante-la-obstruccion-de-Israel-a-cooperar-con-la-investigacion)
- **Domanda:** Quante indagini europee sugli spyware si sono fermate per rogatorie senza risposta, e verso quali Stati?
- **Record vicini:** TL-0111, TL-0078, NSO, PEGASUS, H05

## 8. Grecia: il processo Predator e la domanda sul cliente statale

- **Tipo:** presente ma non collegato
- **Perché conta:** Intellexa è un nodo con una sola relazione (G-0055) e nessun paese; Predator e il processo di Atene non compaiono. A febbraio 2026 un tribunale ha emesso condanne di primo grado legate all'uso dello spyware, con pena sospesa in attesa dell'appello; gli imputati negano (stampa, sentenza non aperta). Il 21 dicembre 2026, in appello, la difesa ha prodotto documenti secondo cui il servizio di intelligence greco comprò e usò Predator dal 2019; il governo nega ogni coinvolgimento (Reuters). Il documento viene da una parte interessata, e la sua autenticità non è accertata. person_claim_withheld.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'predatorgate|predator|cytrox' -> file: data=0, sources=0, content/articles=0 | ricerca per nomi delle persone coinvolte (termini omessi) -> 0 file | 'intellexa' -> file: data=2, sources=5, content/articles=0 (nodo e una relazione tecnica)
- **Prima fonte da leggere:** Sentenza del tribunale di Atene di febbraio 2026 e atti d'appello (non aperti); source_url è Reuters ripresa da Internazionale (https://www.internazionale.it/ultime-notizie-reuters/2026/12/21/greek-court-sees-evidence-linking-intelligence-agency-to-predator-spyware-since-2019)
- **Domanda:** Il certificato di utente finale mostrato in aula è autentico, e basta a identificare chi ordinò le singole intercettazioni?
- **Record vicini:** INTELLEXA, G-0055, H05, TL-0138

## 9. Montenegro 2016: il «colpo di Stato filorusso» finito in assoluzione

- **Tipo:** lacuna reale
- **Perché conta:** Caso di scuola per il bias di selezione: condanne nel 2019, annullate nel 2021, tutti i 13 imputati assolti nel luglio 2024 dall'Alta corte di Podgorica per mancanza di prove certe. Nel 2026 la Corte d'appello ha respinto il ricorso della procura speciale e confermato l'assoluzione, secondo la newsletter dell'ONG Human Rights Action del 7 marzo 2026, che cita la motivazione. L'assoluzione non prova che nessuno abbia tramato, prova che l'accusa non ha retto. Il paese non compare mai nell'archivio.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'montenegr|podgorica|crna gora' -> file: data=0, sources=0, content/articles=0
- **Prima fonte da leggere:** Sentenza dell'Alta corte di Podgorica del luglio 2024 e decisione della Corte d'appello del 2026 (non aperte); source_url è RFE/RL sull'assoluzione. Per l'appello aperta Human Rights Action, 7/03/2026: https://www.hraction.org/2026/03/07/n17-bn-brief-news/?lang=en (https://www.rferl.org/a/montenegro-coup-trial-russia-nato/33033657.html)
- **Domanda:** Quali elementi dell'accusa sono caduti nel nuovo processo e quante ricostruzioni sull'interferenza russa citano ancora la condanna annullata?
- **Record vicini:** TL-0009, TL-0010, GRU

## 10. Bulgaria: i depositi di munizioni esplosi dal 2011 al 2026 e il filo con Vrbětice

- **Tipo:** lacuna reale
- **Perché conta:** Vrbětice (TL-0007) è trattato come caso isolato. Nel 2024 la procura di Sofia ha emesso per la seconda volta mandati d'arresto europei contro sei cittadini russi per quattro esplosioni fra 2011 e 2020: è un'accusa, nessuna condanna trovata. Secondo Reuters i procuratori ritenevano ragionevole ipotizzare legami con i depositi cechi del 2014. Nella notte fra l'11 e il 12 settembre 2026 è bruciato un altro deposito della stessa azienda, circa un mese dopo un primo episodio: il ministro dell'Interno ha detto che tutte le ipotesi erano aperte e ha segnalato carenze di sicurezza del sito. Alternativa: incidenti industriali in un settore ad alto rischio; nessun esito trovato per i casi del 2026.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'emco|lovnidol|iganovo|tsareva' -> file: data=0, sources=0, content/articles=0 | ricerca per nome dell'imprenditore (termine omesso) -> 0 file | 'bulgari' -> file: data=1, sources=2, content/articles=0 (solo un titolo Euronews sul veto alle sanzioni, S25)
- **Prima fonte da leggere:** Comunicato della procura della città di Sofia, gennaio 2024 (non aperto); source_url è la radio pubblica bulgara che lo cita testualmente. Per il 2026 aperti Reuters via Cyprus Mail, https://cyprus-mail.com/2026/09/12/explosion-hits-another-weapons-site-in-bulgaria, e Arab News, https://www.arabnews.com/world/explosions-fire-at-bulgarian-ammunition-storage-site-3001468 (https://old-news.bnr.bg/en/post/101941885/sofia-city-prosecutor-s-office-issues-european-arrest-warrants-for-russian-citizens-charged-with-terrorism)
- **Domanda:** Quali elementi collegano formalmente le indagini bulgare e quella ceca, e gli incendi del 2026 sono entrati nello stesso fascicolo?
- **Record vicini:** TL-0007, GRU29155, H02, ART-0002

## 11. Nuctech: chi fornisce gli scanner di sicurezza e che cosa può ispezionare la Commissione

- **Tipo:** lacuna reale
- **Perché conta:** Il corpus tratta la proprietà dei terminali portuali, non le apparecchiature di controllo né gli appalti vinti con possibili sovvenzioni estere. Il 9 dicembre 2026 il Tribunale UE ha respinto il ricorso delle controllate polacca e olandese contro l'ispezione del 2024 (T-284/24): la Commissione aveva motivi ragionevoli per ispezionare. L'11 dicembre 2025 la Commissione aveva aperto un'indagine approfondita (FS.100068), con indizi sufficienti ma senza pregiudizio per la decisione finale; nell'avviso indica come controllante ultimo il governo cinese. Né sentenza né avviso accertano in via definitiva sovvenzioni distorsive o rischi di spionaggio. Spiegazione alternativa: prezzi bassi e appalti vinti possono dipendere da efficienza e scala.
- **Prova dell'assenza:** grep -rliE 'Nuctech|InsTech|Tongfang' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE '2022/2560|Foreign Subsid|sovvenzioni estere' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'scanner|raggi X|X-ray' data|sources|content -> data=0, sources=0, content=0
- **Prima fonte da leggere:** Tribunale UE, sentenza 9/12/2026, T-284/24 (CELEX 62024TJ0284); Commissione, avviso C/2026/545 del 23/01/2026 (CELEX 52026XC00545); ordinanza Corte di giustizia 21/03/2025, C-720/24 P(R) (http://publications.europa.eu/resource/celex/62024TJ0284)
- **Domanda:** Quali porti, aeroporti e dogane europei usano questi apparati, con quali gare e a quale prezzo?
- **Record vicini:** CN, COSCO, EUROPORTS, EC, TL-0102, X-014, ART-0011

## 12. Dopo la sanzione: chi viene processato per averla violata?

- **Tipo:** lacuna reale
- **Perché conta:** Il sito registra pacchetti con oltre cento designazioni, ma non dice se la violazione produca indagini, condanne o confische. La direttiva (UE) 2024/1226 andava recepita entro il 20 maggio 2025, chiede agli Stati statistiche annuali che comprendano almeno i dati già esistenti, e una relazione della Commissione sul recepimento entro il 20 maggio 2027. La Danimarca non è vincolata. È una domanda prevedibile per un lettore. Spiegazione alternativa a «nessuno controlla»: i procedimenti possono esistere ma non essere ancora aggregati o pubblici.
- **Prova dell'assenza:** grep -rliE '2024/1226' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'criminali[sz].{0,40}(sanzion|sanction)' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'violation of Union restrictive|violazione delle misure restrittive|violazione di misure restrittive' data|sources|content -> data=0, sources=0, content=0
- **Prima fonte da leggere:** Direttiva (UE) 2024/1226, articoli 17, 19 e 20 (http://publications.europa.eu/resource/celex/32024L1226)
- **Domanda:** Quanti procedimenti, condanne e confische per violazione delle sanzioni UE risultano, Stato per Stato?
- **Record vicini:** TL-0004, TL-0109, EXT-045, EXT-052, RUSANCTIONS, ART-0005, ART-0010

## 13. La cellula bulgara nel Regno Unito: sei condanne per spionaggio a favore della Russia

- **Tipo:** lacuna reale
- **Perché conta:** Fra le basi probatorie più solide sul modello degli intermediari pagati (E1), ma assente. Le motivazioni della pena del 12 maggio 2025 riguardano sei persone: cinque ritenute colpevoli di associazione finalizzata allo spionaggio, per ammissione o per verdetto; la sesta, non colpevole di quel capo, ha ammesso un reato distinto della stessa legge, su una base di consapevolezza del rischio e non di intento. Le operazioni si svolsero anche fuori dal Regno Unito e il giudice indica il denaro come movente. L'identità dell'agente committente è riportata come tesi dell'accusa: va tenuta distinta da ciò che il giudice ha accertato. Eventuali impugnazioni: non verificate.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'wirecard|official secrets' -> file: data=0, sources=0, content/articles=0 | ricerca per nomi degli imputati e del presunto committente (termini omessi) -> 0 file | 'cellula bulgara|bulgarian cell|bulgarian spy' -> 0 file
- **Prima fonte da leggere:** Central Criminal Court, motivazioni della pena, 12 maggio 2025 (testo ufficiale aperto; indirizzo omesso perché contiene un nome di persona)
- **Domanda:** Che cosa distingue questa cellula, stabile e ben pagata, dagli esecutori occasionali reclutati online per gli incendi?
- **Record vicini:** PARACRIM, H02, TL-0058, ART-0008

## 14. TikTok e le elezioni romene: due anni dopo, quale esito ha il procedimento DSA?

- **Tipo:** presente ma non collegato
- **Perché conta:** Il dossier Romania-Moldova cita l'apertura del 17 dicembre 2024 e la dà ancora in corso a gennaio 2026; TL-0067 non la menziona. La pagina ufficiale della Commissione, aggiornata al 17 dicembre 2026, elenca per TikTok altri atti, tra cui impegni accettati il 5 dicembre 2025 e una multa di 1,91 miliardi di euro (17/12/2026), motivata con il design che crea dipendenza; l'azienda annuncia ricorso. L'unica voce intestata alle elezioni romene è l'ordine di conservazione dei dati del 5 dicembre 2024: non compare un esito. Spiegazione alternativa: l'indagine può essere ancora in corso o in parte assorbita dagli impegni; il silenzio dell'elenco non prova l'archiviazione.
- **Prova dell'assenza:** grep -rliE '1,91 miliard|1\.91 billion' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE '17 dicembre 2024' data|sources|content -> data=0, sources=1 (Fonte_TEMA_Ingerenza_Elettorale_Romania_Moldova_2026-12-10.md), content=0 ; grep -rliE 'procedimento DSA|DSA proceeding|formal proceedings' data|sources|content -> data=0, sources=2 (Fonte_02_DeepSearch_02 - Manipolazione informativa, elezioni e società in Europa.md, Fonte_TEMA_Ingerenza_Elettorale_Romania_Moldova_2026-12-10.md), content=0. Nel dossier tematico c'è l'apertura, fermo a gennaio 2026; nessun record collega TL-0067 agli atti successivi
- **Prima fonte da leggere:** Commissione europea, elenco delle piattaforme designate e delle azioni di applicazione del DSA, aggiornato al 17/12/2026 (https://digital-strategy.ec.europa.eu/en/policies/list-designated-vlops-and-vloses)
- **Domanda:** L'indagine europea sulle elezioni romene ha accertato qualcosa, o si è chiusa su altri temi?
- **Record vicini:** TL-0067, TL-0068, H14, TIKTOK, ROMELEC, G-0239

## 15. MH17: l'abbattimento del 2014 manca dalla cronologia

- **Tipo:** lacuna reale
- **Perché conta:** La cronologia del 2014 ha Crimea, Donbas, sanzioni e Vrbětice, non l'abbattimento del volo civile. Il 9 luglio 2025 la Corte europea dei diritti dell'uomo ha ritenuto la Russia responsabile dell'abbattimento e della morte di tutti a bordo, fra cui 196 cittadini olandesi, e di aver ostacolato le indagini. Mosca nega. La responsabilità dello Stato non equivale alla colpa penale di singoli.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'mh17|mh-17' -> file: data=0, sources=0, content/articles=0 | ricerca per nome di un condannato (termine omesso) -> 0 file | 'corte europea dei diritti|european court of human rights' -> 0 file; «Corte EDU» compare solo nel dossier tematico Romania-Moldova, per un ricorso estraneo a MH17
- **Prima fonte da leggere:** Corte europea dei diritti dell'uomo, Grande Camera, 9 luglio 2025 (testo non aperto); source_url è il comunicato del governo dei Paesi Bassi, parte in causa (https://www.government.nl/latest/news/2025/07/09/european-court-of-human-rights-russia-responsible-for-downing-of-flight-mh17)
- **Domanda:** Quale standard di prova ha usato la Corte e in che cosa differisce da quello del processo penale olandese?
- **Record vicini:** TL-0004, TL-0005, TL-0006, RU

## 16. Iran in Europa prima del 2022: attentato sventato, processo di Anversa e lista antiterrorismo UE

- **Tipo:** lacuna reale
- **Perché conta:** Nell'archivio l'Iran europeo comincia nel 2022 con l'Albania: sembra un fenomeno nuovo. Invece la decisione PESC 2019/25 dell'8 gennaio 2019 elencava già la direzione per la sicurezza interna del ministero dell'intelligence iraniano, e il 4 febbraio 2021 un tribunale di Anversa ha emesso condanne per un attentato pianificato in Francia nel 2018 contro oppositori. Secondo la cronaca di Euronews il tribunale ha ritenuto che la cellula operasse per l'intelligence iraniana; Teheran nega. La sentenza non è stata aperta: person_claim_withheld per i singoli condannati. L'elenco UE è una misura amministrativa, non una sentenza.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'villepinte|2019/25' -> file: data=0, sources=0, content/articles=0 | ricerca per nome del principale condannato (termine omesso) -> 0 file | 'anversa|antwerp' -> file: data=0, sources=2, content/articles=0 (solo il porto) | gli eventi con Iran in data/events partono dal luglio 2022 (TL-0040)
- **Prima fonte da leggere:** Decisione (PESC) 2019/25 del Consiglio, 8 gennaio 2019, abrogata dalla 2019/1341 il 9 agosto 2019 (aperta); per le condanne del 2021 aperta solo la cronaca di Euronews del 4 febbraio 2021, sentenza da reperire (https://eur-lex.europa.eu/eli/dec/2019/25/oj/eng)
- **Domanda:** La serie 2018-2026 mostra continuità di apparati o cambiano i mezzi, dai diplomatici alle reti criminali?
- **Record vicini:** TL-0040, TL-0050, MOIS, H19, H30, ART-0008

## 17. TikTok e i dati europei accessibili dalla Cina: la decisione irlandese da 530 milioni

- **Tipo:** lacuna reale
- **Perché conta:** Il corpus tratta TikTok quasi solo per le campagne elettorali e politiche, mai per i trasferimenti di dati. Il 2 maggio 2025 l'autorità irlandese ha accertato trasferimenti contrari al GDPR, inflitto 530 milioni di euro e riferito che l'azienda aveva dato informazioni inesatte sulla conservazione di dati in Cina. La decisione riguarda garanzie insufficienti: non accerta un accesso effettivo delle autorità cinesi. Spiegazione alternativa: difetto di conformità, non raccolta di intelligence. La decisione è contestata: l'11 settembre 2026 la High Court irlandese ha posto alla Corte di giustizia quattro quesiti sul calcolo della multa (C-1009/26). I quesiti non riguardano la liceità dei trasferimenti; esito pendente nell'atto pubblicato il 14/12/2026.
- **Prova dell'assenza:** grep -rliE 'Data Protection Commission|autorità irlandese|Garante irlandese' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE '530 mil' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'ByteDance' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'Project Clover' data|sources|content -> data=0, sources=0, content=0
- **Prima fonte da leggere:** Data Protection Commission (Irlanda), comunicato 2/05/2025; rinvio pregiudiziale C-1009/26, GU C/2026/6338 del 14/12/2026 (aperti) (https://www.dataprotection.ie/en/news-media/latest-news/irish-data-protection-commission-fines-tiktok-eu530-million-and-orders-corrective-measures-following)
- **Domanda:** Che cosa è stato accertato sui dati, che cosa è solo un rischio, e l'ordine di sospensione è stato eseguito?
- **Record vicini:** TIKTOK, CN, TL-0094

## 18. Qatargate: la domanda ovvia che il sito non affronta

- **Tipo:** lacuna reale
- **Perché conta:** Il Qatar compare come Stato e investitore, mai per i sospetti di corruzione al Parlamento europeo. La risoluzione del 15 dicembre 2022 denuncia presunti tentativi di influenza e richiama la presunzione di innocenza: è un atto politico (E2), non un accertamento penale. Il Qatar nega. A febbraio 2026, secondo la stampa, la corte d'appello di Bruxelles ha respinto le eccezioni delle difese e lasciato proseguire l'indagine; un rinvio a giudizio non è stato trovato. L'assenza lascia scoperta l'influenza attribuita a paesi del Golfo. Spiegazione alternativa: il fascicolo belga può non reggere in giudizio. Persone: person_claim_withheld.
- **Prova dell'assenza:** grep -rliE 'Qatargate|Qatar-gate' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE '2022/3012' data|sources|content -> data=0, sources=0, content=0 ; grep -rliE 'corruzione.{0,60}(Qatar|Parlamento europeo)|corruption.{0,60}(Qatar|European Parliament)' data|sources|content -> data=0, sources=2 (Fonte_06_Timeline_Cronologica_Eventi_Documentati_Europa_2007-2026_2026-10-21.md, Fonte_07_Ragnatela_Attori_Interessi_Relazioni_Europa_2026-10-21_nodi.csv), content=0. I due riscontri in sources riguardano il caso TL-0015; QA e QHOLD riguardano altri temi
- **Prima fonte da leggere:** Parlamento europeo, risoluzione 15/12/2022, 2022/3012(RSP), P9_TA(2022)0448 (aperta). Per lo stato del 2026 solo stampa, aperta: https://www.insideworldfootball.com/2026/02/23/belgian-court-rules-qatargate-probe-can-continue/; decisione della corte d'appello da reperire (http://publications.europa.eu/resource/celex/52022IP0448)
- **Domanda:** A quattro anni dalle perquisizioni, che cosa è arrivato davanti a un giudice, che cosa è caduto e quali regole sono cambiate?
- **Record vicini:** QA, EUROPARL, EUPARTIES, TL-0092, ART-0001

## 19. Serbia: la raffineria a controllo russo fra sanzioni americane e possibile acquirente ungherese

- **Tipo:** lacuna reale
- **Perché conta:** Il paese non compare mai. Il 10 gennaio 2025 il Tesoro USA ha incluso la serba NIS fra le controllate di Gazprom Neft sanzionate. Il 5 novembre 2026 Interfax riferisce che l'ungherese MOL ha una licenza OFAC per soli atti preparatori all'acquisto della quota russa, valida fino al 28 febbraio 2027: non autorizza la chiusura, che richiede un'altra licenza. A quella data le trattative erano in corso e servivano anche permessi del governo russo. Il passaggio di proprietà di un'infrastruttura europea fuori dall'UE dipende quindi anche da un'autorità statunitense. Alternativa: ordinaria cessione imposta da sanzioni, senza disegno politico.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'naftna|gazprom neft|pan[cč]evo|belgrad|novi sad' -> file: data=0, sources=0, content/articles=0 | grep -rilE --exclude='*.en.md' 'serbia' -> file: data=0, sources=0, content/articles=0
- **Prima fonte da leggere:** Tesoro degli Stati Uniti, comunicato del 10 gennaio 2025 (aperto). Per la licenza aperta Interfax, 5/11/2026: https://interfax.com/newsroom/top-stories/119809/ (https://home.treasury.gov/news/press-releases/jy2777)
- **Domanda:** Quali condizioni OFAC ha posto alla vendita, e chi controllerà la raffineria se l'operazione si conclude?
- **Record vicini:** OFAC, RUSANCTIONS, OILMARKET, ART-0010

## 20. Gennaio 2009: la crisi del gas che precede ogni discorso sulla dipendenza

- **Tipo:** lacuna reale
- **Perché conta:** Fra Georgia 2008 e 2012 la cronologia è vuota, e la dipendenza dal gas russo entra solo a cose fatte (TL-0076). Fra il 6-7 e il 20 gennaio 2009 i flussi russi verso l'UE via Ucraina si fermarono: un documento di lavoro dei servizi della Commissione la chiama la più grave crisi di approvvigionamento di gas nella storia UE, con il 20% delle forniture perso (30% delle importazioni). Lo stesso documento la definisce una controversia commerciale fra Gazprom e Naftogaz: una lettura alternativa a quella dell'arma energetica, da discutere e non da assumere.
- **Prova dell'assenza:** grep -rilE --exclude='*.en.md' 'naftogaz|sec\(2009\)|gennaio 2009|january 2009|crisi del gas' -> file: data=0, sources=0, content/articles=0 | grep -rilE --exclude='*.en.md' 'gazprom' -> file: data=0, sources=1, content/articles=0 (solo la fondazione climatica tedesca, IND_01) | date degli eventi in data/events: nessun evento con inizio 2009, 2010 o 2011
- **Prima fonte da leggere:** Commissione europea, SEC(2009) 977 def., 16 luglio 2009 (copia del Parlamento austriaco) (https://www.parlament.gv.at/dokument/XXIV/EU/16195/imfname_10006355.pdf)
- **Domanda:** Quali misure decise dopo il 2009 erano davvero operative nel 2022, e in quali Stati?
- **Record vicini:** TL-0076, RU_GAS, REPOWER, H16, X-011
