# Acquisition delivery, 20 December 2026

See [active prompts](TASKS.md).

## Packet contract

From 21 December, GitHub alone materializes the existing docs/automation/work/A-YYYY-MM-DD.json on automation/acquisition-YYYY-MM-DD. Earlier packet paths remain readable for reconciliation. Read it back at its immutable SHA. Full example for the targeted, non-exhaustive E1/E2 route below. Substitute actual verified values. Use the date of the decision for delivery.date. Start at least three days before the last archived source.coverage.end. Use the actual search dates, covering the decision date. Read source.exhaustive_cutoff separately. For legacy S25 use coverage.end. The legacy targeted S26 inherits the S25 cutoff of 2026-12-03. Missing cutoff after S26 blocks delivery. Never roll the cutoff forward from a targeted search. Each reference needs an HTTPS URL, publication date, publisher, title and locator. The first is primary. Distinct hosts alone cannot demonstrate independence. Set type to NEW_POLICY or NEW_EVENT, level to E1 or E2, use repository theme keys and existing contextual IDs only. Use Italian prose. No claims against individuals, personal identifiers, operational instructions, private notes, credentials or unsupported inferences. Outside this scope preserve evidence as a partial checkpoint and explicitly report the limitation. Only complete orders reach delivery. The example shows a completed positive result. Retain the supplied order metadata.

```json
{
  "state": "complete",
  "day": "2026-12-20",
  "base": "4ada15d818ffe3d8e1063f1893a9f2c193105664",
  "window": {
    "start": "2026-11-30",
    "end": "2026-12-20"
  },
  "cutoff": "2026-12-03",
  "delivery": {
    "version": 1,
    "title": "UE, misure restrittive contro tre persone e un’entità iraniane per attacchi informatici",
    "fact": "Il 14 dicembre 2026 il Consiglio dell’UE ha inserito tre persone e l’unità Shahid Kaveh nell’elenco delle misure restrittive dell’Unione contro gli attacchi informatici. Le misure prevedono il congelamento dei beni e, per le persone fisiche, il divieto di viaggio nell’UE.",
    "date": "2026-12-14",
    "type": "NEW_POLICY",
    "level": "E1",
    "themes": [
      "finance_sanctions",
      "cyber"
    ],
    "geography": "Unione europea, Iran e Francia",
    "basis": "E1 per l’atto di designazione del Consiglio (comunicato 1069/26 e rinvio al regolamento di esecuzione UE 2026/2748). Reuters conferma l’adozione, senza una verifica forense indipendente.",
    "limits": "Il Consiglio attribuisce a Shahid Kaveh operazioni contro sistemi industriali in Francia (E2). Teheran ha contestato l’attribuzione francese, come riportato in EXT-034. Una designazione amministrativa non equivale a una condanna penale e non dimostra l’efficacia delle misure.",
    "dedup": "EXT-005 descrive l’attribuzione francese, EXT-034 la convocazione diplomatica e la prospettiva di sanzioni. L’atto UE del 14 dicembre è successivo e distinto. Verificati gli eventi incrementali, le proposte archiviate e le PR aperte.",
    "related": [
      "EXT-005",
      "EXT-034"
    ],
    "references": [
      {
        "url": "https://www.consilium.europa.eu/it/press/press-releases/2026/12/14/cyber-attacks-council-lists-four-iranian-individuals-and-entity-over-recent-hacks-against-france-and-the-eu/pdf/",
        "title": "Attacchi informatici: il Consiglio inserisce in elenco tre persone e un'entità iraniane",
        "publisher": "Consiglio UE",
        "date": "2026-12-14",
        "locator": "Comunicato 1069/26",
        "riscontro": "Conferma delle quattro designazioni e delle misure."
      },
      {
        "url": "https://www.internazionale.it/ultime-notizie-reuters/2026/12/14/eu-adopts-sanctions-against-iran-over-french-supermarket-cyber-attack",
        "title": "EU adopts sanctions against Iran over French supermarket cyber attack",
        "publisher": "Reuters via Internazionale",
        "date": "2026-12-14",
        "locator": "Articolo, apertura e paragrafi sulle designazioni",
        "riscontro": "Riscontro giornalistico dell'adozione, non verifica forense."
      }
    ]
  }
}
```

## Execution and recovery

For a batch use delivery with version 1 and operations containing one to eight complete item objects as above without version or baseline. Cite each operation independently. References are shared by URL. The real window ends at window.end. Targeted coverage never advances the exhaustive cutoff. A historical recovery, whose coverage ends before its exhaustive cutoff, takes the next number but never moves the search dates: the next window starts from the latest source that is not a recovery.

Process oldest first. Reconcile by day before assigning a number. The writer validates packet ancestry and derives baseline, cutoff and next free number from main. WAIT means an open PR reserves the number. A PR blocked on evidence keeps its number and [no longer stops the next packet](DELIVERY.md#duplicates-and-blocked-sources-in-task-a-27-december-2026). Preserve the packet until a later run, including beyond seven days. REJECTED retires only that day's attempt. The next day may reuse the number. Never resubmit rejected evidence automatically. Recheck settled days for seven days.

Before opening, require exact generated bytes and two additions. After opening verify PR identity, two paths, nonempty report and matching source with operations at stable HEAD. C corrections survive replay. A receipt proves delivery only. C still checks evidence and CI. A stale base alone is no refusal. Fail visibly on malformed input, uncertain writes or missing receipts.

## Invalid input

The commit status oem/acquisition/YYYY-MM-DD records deterministic input failures, with a run link. Three failures at one SHA mark it INVALID. The writer stops attempting that SHA. Queue and tracking retain the incident. Fix the original packet with a new commit when evidence permits. No automatic replay of a rejected PR. Empty branches pointing into main are reported separately without changing main commit statuses. API errors, uncertain writes and archive failures do not consume the input budget.

## Daily orders

Prepare OEM work runs at minute 05 hourly UTC and after CI events. It targets tomorrow from 23:00 Europe/Rome, otherwise today. Create only the missing dated ref with its order in one operation. Never reset an existing branch. Workers write separate contributions on automation/steps-A. Ready and partial do not spend the INVALID budget. Complete requires either validated delivery or documented negative evidence. The latter remains subject to review. The final decision on numbering, overlap and cutoff belongs to the writer, on the current main archive. The preflight applies the same overlap rule on the archive at the packet base (see [baseline dates](DELIVERY.md#baseline-dates-and-recovery-25-december-2026)). Dates written in an order or a contribution are never used for either check.

The [step writer](DELIVERY.md) computes duplicate candidates on GitHub. Titles already covered in the window are listed in the collect request, never in the order. Review still checks the full corpus. Quarantined ingests can leave missing event references indefinitely. The writer rejects related IDs absent from data/events on main. Never infer event identifiers from a planned import.
