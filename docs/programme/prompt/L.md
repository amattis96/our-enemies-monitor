# L1-L4 · Collegare gli eventi al grafo

Oggi nessun evento pubblicato dopo la baseline ha una relazione pubblica.

1. Per ogni evento `ai_verified` senza relazioni, proponi solo legami affermati dalla fonte: autore attribuito, bersaglio, autorità, luogo, oggetto.
2. Prima crea o completa le entità mancanti. Nessuna nuova persona.
3. Predicato canonico, `valid_from`, limite, URL primario.
4. Ogni lotto tratta i 20 eventi più vecchi ancora senza relazioni, fino a 25 relazioni secondo E0. Se non ne restano, chiudi con `block` e motivo "nessun evento residuo".

**Accettazione:** ogni evento ha almeno una relazione pubblica oppure un motivo; nessun arco dedotto da co-presenza.
