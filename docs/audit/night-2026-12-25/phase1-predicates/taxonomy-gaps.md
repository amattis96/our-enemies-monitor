# Classi mancanti nella tassonomia dei predicati

Stato: `proposta`. La tassonomia non è stata modificata.

Su 458 relazioni, 276 non hanno un predicato canonico adatto e 139 richiedono una decisione. Le classi sotto spiegano la maggior parte dei casi.

| Classe | Relazioni | Predicato proposto | Definizione minima | Esempi |
|---|---|---|---|---|
| `target` | 68 | `TARGETED` | attore o evento -> entità: bersaglio dichiarato dalla fonte, senza ruolo attivo | G-0053, G-0056, G-0060, G-0062 |
| `topic` | 43 | `ABOUT` | evento o documento -> entità: tema trattato | G-0072, G-0129, G-0132, G-0154 |
| `issuing_authority` | 28 | `ISSUED_BY` | evento o atto -> istituzione emittente | G-0106, G-0153, G-0155, G-0194 |
| `location` | 19 | `LOCATED_IN` | evento o bene -> stato: luogo, mai responsabilità | G-0111, G-0130, G-0131, G-0140 |
| `sanctioning_authority` | 17 | `SANCTIONED_BY` | atto -> autorità sanzionante | G-0069, G-0078, G-0118, G-0136 |
| `legal_action` | 15 | `SUBJECT_OF_PROCEEDING` | attore -> atto giudiziario, con stato procedurale obbligatorio | G-0193, G-0254, G-0272, G-0273 |
| `dependency` | 11 | `DEPENDS_ON` | attore o settore -> fornitore, con periodo e denominatore | G-0100, G-0182, G-0407, G-0425 |
| `victim` | 10 | `HARMED` | evento -> entità danneggiata | G-0051, G-0120, G-0122, G-0199 |
| `commitment` | 9 | `COMMITTED_TO` | attore -> impegno annunciato, distinto da acquisto eseguito | G-0066, G-0091, G-0092, G-0093 |
| `regulator` | 3 | `REGULATES` | autorità -> attore o bene | G-0424, G-0426, G-0445 |

Altre 46 classi rare coprono 77 relazioni: `other:part_of_aggregate` (6), `other:platform_use` (4), `other:produces` (4), `other:investigation_subject` (4), `other:monitoring_authority` (4), `other:identity_record` (4), `other:market_dominance` (3), `other:physical_damage` (3), `other:organiser` (2), `other:content_reuse` (2), `other:corporate_link` (2), `other:legislative_adoption` (2), `other:external_context` (2), `other:beneficiary` (2), `other:causal_factor` (2), `other:organizational_unit` (1), `other:military_aggression` (1), `other:paid_intervention` (1), `other:lobbying` (1), `other:leadership` (1), `other:ecosystem_overlap` (1), `other:intelligence_service_link` (1), `other:technical_indicator_link` (1), `other:state_link` (1), `other:access_restriction` (1), `other:signatory` (1), `other:asset_management` (1), `other:establishment` (1), `other:nationality` (1), `other:industrial_base` (1), `other:related_entity` (1), `other:state_media_origin` (1), `other:dispute_forum` (1), `other:alert_subject` (1), `other:platform_venue` (1), `other:instrument` (1), `other:content_source` (1), `investigating_authority` (1), `other:protected_asset` (1), `other:trade_flow` (1), `other:non_event_record` (1), `other:capability_demonstration` (1), `other:membership` (1), `other:infrastructure_protection` (1), `other:capability_support` (1), `other:competition` (1).

## Difetto di progetto da risolvere prima di mappare

`ACCUSED_OF` richiede l'accusato come soggetto, ma nel corpus molte relazioni hanno la forma "autorità incrimina attore" o "attore attribuito, evento". Il validatore controlla i tipi dei nodi, non i ruoli, quindi accetterebbe un'incriminazione letta al contrario. Servono due predicati distinti: accusa formale (`CHARGED_WITH`, con stato e data) e attribuzione istituzionale con attore attribuito come soggetto (`ATTRIBUTED_TO`).
