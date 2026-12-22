# High Noon Hell — Game Design

Documento vivo: raccoglie le decisioni di design prese finora e le domande ancora aperte.
Le decisioni marcate **[DECISO]** sono state concordate; **[DA DECIDERE]** sono aperte.

---

## 1. Visione

Boomer shooter western infernale per browser, da giocare con gli amici.
**Il movimento è il cuore del gioco**: correre, scivolare, saltare sui muri e sfruttare la
verticalità deve essere la cosa più forte che puoi fare, non solo la più divertente.

### Pilastri
1. **Movimento come potere** — chi si muove bene uccide di più, sopravvive di più, guadagna di più.
2. **Pressione da ogni direzione** — ogni nemico rende scomoda una posizione diversa: nessun posto è sicuro a lungo.
3. **Leggibilità** — ogni minaccia è annunciata (suono, luccichio, proiettile visibile): morire deve sembrare colpa tua, non del gioco.
4. **Atmosfera** — luci, nebbia, particelle e cielo curati; due ambientazioni: High Noon e High Midnight.
5. **Sentirsi un figo** [DECISO, novembre 2026] — animazioni **esagerate e super soddisfacenti** su ogni gesto (armi,
   ricariche, melee): anticipazione, pose teatrali, urti con rimbalzo, scossoni, suoni a tempo. Badass prima che realistico,
   senza mai togliere la mira o la leggibilità. Riferimento: la pompata del fucile a pompa.

### Cosa vogliamo evitare
- Il "camperare" fermo su un tetto.
- Il loop ripetitivo "corri, girati, spara, ripeti" dei survivor-like con nemici che vanno solo dritti.

---

## 2. Anti-camping: il meter dello Stile [DECISO]

Niente punizioni dirette per chi sta fermo (per ora). Il giocatore si muove perché **conviene**.

### Rank dello stile
Barra con rank a lettere, convenzione classica dei beat-'em-up / action (DMC, ULTRAKILL…):

| Rank | Nome (proposta, a tema) |
|------|-------------------------|
| D    | Dusty                   |
| C    | Cowpoke                 |
| B    | Bandit                  |
| A    | Desperado               |
| S    | Sharpshooter            |
| SS   | Showdown                |
| **HN** | **HIGH NOON** (rank massimo, col nome del gioco) |

Le lettere sono una convenzione di genere; per differenziarci usiamo **nomi western** e un rank
finale unico, "HIGH NOON". [DA DECIDERE: nomi definitivi]

### Cosa fa salire lo stile
- Velocità alta mantenuta, tempo in aria, catene di slide-hop.
- Wall jump, uccisioni in aria o durante uno slide.
- **Varietà**: armi diverse, nemici diversi, modi diversi. Ripetere la stessa azione rende sempre meno.
- Schivate ravvicinate di proiettili (bonus "near miss").

### Cosa lo fa scendere [DECISO: la catena si spezza]
- Lo stile è una **catena**, come le combo di Tony Hawk: ogni azione che dà stile aggiunge punti e
  **riavvia un timer** di pochi secondi (`styleChainTime`, 3 s). Se scade senza che tu abbia fatto
  niente di stiloso, la catena **si spezza** e lo stile **torna a zero di colpo**. Niente calo graduale
  (scartato: il modello DMC/ULTRAKILL, in cui la barra cala piano un rank alla volta).
- Stare fermi o lenti, quando arriverà lo stile dal movimento, vuol dire non alimentare la catena.
- Subire danni: perdi punti in proporzione al danno (`styleHurtPerDamage`), ma la catena non si spezza.
- [DA DECIDERE] Timer più corto ai rank alti?

### Stato [FATTO: passo 1]
`src/sim/style.ts`: punti, catena e rank nella simulazione; per ora danno stile solo i colpi (5) e le
uccisioni (+40, +30 se alla testa). Un rank ogni **200 punti** (HIGH NOON a 1200). Numeri grezzi nella
riga di debug in alto a sinistra; valori nel pannello debug (cartella "Style").
Prova: 25 uccisioni di fila, una al secondo = SS (1185 punti), a un passo da HIGH NOON.

**A schermo** [FATTO: passo 2] (`src/render/styleMeter.ts`): sul lato destro, leggermente storta come un
manifesto inchiodato, la **lettera del rank** in **Rye** (font western da "wanted", licenza OFL), il nome
sotto e una **barra** col progresso dentro il rank (piena a HIGH NOON). I colori seguono il **metallo che si
scalda nella forgia**: D grigio cenere, C rosso spento, B rosso, A arancio, S giallo, SS giallo chiaro,
HIGH NOON bianco incandescente con l'alone che pulsa; l'alone cresce col rank. Appare quando parte una
catena, sparisce quando si spezza (resta la lettera di prima mentre svanisce). Salire di rank = la lettera
cala come un **timbro**; perdere un rank per i danni = la lettera **trema**.
**Timer della catena** [FATTO: passo 3]: negli ultimi **1,5 s** prima che la catena si spezzi la lettera
**lampeggia**, sempre più veloce (da 3 a 12 volte al secondo, come il bip di una bomba); ogni azione
stilosa riavvia la catena e il lampeggio si ferma. Niente barra del tempo: la barra resta il progresso del rank.
**Elenco delle azioni** [FATTO: passo 4] (`src/render/styleFeed.ts`): sotto il meter, per un attimo, le
azioni appena fatte e quanto valgono ("HEADSHOT +75"). Ogni azione stilosa è un **premio** (`StyleAward`
in `style.ts`: un id e i punti) e la simulazione manda un evento `styleAward`; il nome a schermo sta nel
rendering. **Un premio per colpo**, col nome della cosa migliore che ha fatto (un headshot letale è una
riga sola, non "colpo + uccisione + headshot"). La stessa azione ripetuta mentre la riga è ancora a schermo
**si somma** ("COLPO ×3 +15") invece di aggiungere righe. Animazione: la riga **entra di scatto da destra**,
grande e incandescente, si raffredda nel suo colore; i punti sono nel colore del rank; poi scivola via.

**Azioni stilose** [FATTO: passi 5–7, da tarare giocando] (`StyleAward` in `style.ts`, punti in `config.ts`):
- *Cosa ha fatto il colpo* (una riga per colpo): COLPO, UCCISIONE, HEADSHOT, NELL'OCCHIO (pupilla del
  Malocchio), MATADOR (toro ucciso mentre è stordito).
- *Come hai ucciso* (righe in più): DAL CIELO (in volo), IN SCIVOLATA, DI STIVALE (calcio), CAMBIO LAMPO
  (entro 0,6 s da quando la nuova arma è pronta), QUICKSCOPE (carabina, entro 0,5 s da quando inizi a
  mirare), NOSCOPE (carabina dall'anca da 15 m in su), A BRUCIAPELO (doppietta entro 2,5 m), DA LONTANO
  (revolver/carabina da 30 m in su), ULTIMO COLPO (il colpo che svuota revolver o carabina), SUL FILO (25 di vita o meno).
- *Più uccisioni*: DUE PICCIONI / STRAGE ×n con un colpo solo (o un calcio); in serie, ognuna entro 1,5 s
  dalla precedente: DOPPIA, TRIPLA, QUADRUPLA, CINQUINA, MASSACRO ×n (la riga si aggiorna invece di moltiplicarsi).
- *Movimento*: VELOCITÀ (sopra 10 m/s, punti continui che crescono con la velocità, dati due volte al
  secondo), IN VOLO x s (all'atterraggio, da 1 s in su), WALL JUMP (il secondo vale doppio, il terzo
  triplo), BHOP ×n (di più per bhop di fila, fino a 5), SLIDE JUMP, SFIATATOIO, PER UN PELO (un proiettile
  nemico ti passa a meno di 1,2 m), OLÉ! (la carica del toro ti manca di poco).
- **Deciso: il movimento da solo tiene viva la catena** (è il cuore del gioco), frenato dalla varietà.
- **Varietà** [FATTO]: ogni azione ha una **freschezza** (0..1). Farla la moltiplica per 0,8 (fino a un minimo
  di 0,25); il tempo la riporta su (+0,15 al secondo). Il colpo semplice e la velocità non calano.
- Con molte più fonti di punti, il rank sale prima: **un rank ogni 250 punti** (HIGH NOON a 1500). Da tarare giocando.

### A cosa serve
- **Moltiplicatore** sul **punteggio** e sul **vildenaro** guadagnato (la moneta: vedi §5, Economia).
- **Climax "HIGH NOON"** [DECISO]: quando raggiungi il rank massimo, per **5 s** le armi non consumano
  i colpi del caricatore (niente ricarica: spari e basta). Va annunciato forte (scritta, suono, tinta
  dello schermo, magari la campana della chiesa). **Finito il climax lo stile si azzera**: si riparte
  da D, quindi HIGH NOON è un evento da inseguire, non uno stato in cui restare.
  **Passo 1** [FATTO]: la meccanica. Arrivato in cima parte il conto alla rovescia (`styleHighNoonTime`);
  l'arma in mano è **sempre piena** (riempita gratis, anche se il climax ti coglie a tamburo vuoto o passi
  all'altra arma; una ricarica in corso viene annullata) e sparare non consuma colpi, né nell'arma né in
  tasca. Finito il climax l'arma resta piena: un piccolo regalo. Durante il climax lo stile è **congelato**
  (né guadagni né perdite, la catena non scade). Sul meter la barra diventa la **miccia** che si consuma e
  la lettera lampeggia nell'ultimo secondo e mezzo. Annuncio **provvisorio**: scritta "HIGH NOON" e tre
  rintocchi rapidi di campana.
  **Passo 2** [FATTO]: **tinta dello schermo** (`src/render/highNoon.ts`). All'inizio un **lampo bianco
  caldo**, come guardare il sole a mezzogiorno; per tutto il climax l'immagine è **calda** (tinta che
  mantiene il contrasto) e i **bordi dello schermo ardono** pulsando; svanisce nell'ultimo mezzo secondo.
  **Passo 3** [FATTO, da sentire]: **suoni**. All'inizio una **campana enorme e grave** (non quella delle
  ondate) e un **fischio da duello** (melodia originale: sale, tiene col vibrato, scende); per tutto il climax
  un'**eco da canyon** su ogni suono (spari, nemici, il fischio stesso), che si spegne alla fine.
  **Passo 4** [FATTO]: **la fine**. Chiude la metafora della forgia: la lettera incandescente viene
  **temprata** come ferro rovente nell'acqua. Diventa grigio ferro di colpo, con uno **sbuffo di vapore**
  e il "tink" del metallo che si raffredda, fa un saltello e **cade** dallo schermo ruotando. Succede anche
  se muori durante il climax (senza il vapore). Un colpo durante la caduta fa ripartire subito la catena da D.
- [DA DECIDERE] Bonus di danno ai rank alti (forse superato dal climax).
- [DA DECIDERE] Eventuale bonus di drop della salute ai rank alti.

### Risorse dall'aggressività [PROPOSTO]
- Niente rigenerazione della salute: la salute cade dai nemici uccisi.
- Munizioni sparse per la mappa: chi resta fermo le finisce.
- **Munizioni di riserva** [FATTO, da tarare]: ogni arma ha i colpi caricati e quelli **in tasca**;
  la ricarica sposta dalla tasca all'arma. Si parte con 36 proiettili (max 72) e 12 cartucce (max 24).
  Tasca vuota = click a vuoto, niente ricarica (resta il calcio). Anche il revolver è finito.
  Le tasche si riempiono coi **drop dei nemici** (sotto); [DA DECIDERE] munizioni fisse sulla mappa.
- **Drop dei nemici** [FATTO, da tarare]: niente loot table per nemico, una regola sola: probabilità
  = **peso del nemico × 30%** (ghoul 30%, Malocchio 60%, cane e toro 80% = il massimo). Il tipo è scelto coi **pesi**
  5/4/3: 42% **proiettili** (+18, revolver), 33% **cartucce** (+5, doppietta), 25% **medikit** (+25 salute).
  (Alzati dopo il playtest: le munizioni finivano troppo in fretta. Prima: 20% per punto di peso, 4/3/3, +12 e +4.)
  Munizioni **separate apposta**: se per un po' non cadono cartucce sei costretto a cambiare stile. Si raccolgono passandoci
  sopra; se non ti servono restano a terra. **Spariscono dopo 10 s** (lampeggiano negli ultimi 3).
- **I drop esplodono fuori dal corpo** [FATTO, da tarare]: monete e oggetti di un'uccisione schizzano
  a ventaglio (angoli equidistanti, un po' di casualità), fanno un arco, rimbalzano una volta e si posano
  a **1–3 m** dal corpo. Così non si sovrappongono mai, e la pioggia di bottino è più soddisfacente.
  Si possono raccogliere anche mentre volano: corri dentro l'esplosione.
  Aspetto: sprite pixel art che galleggiano sopra una pozza di luce del loro colore (ottone =
  proiettili, rosso = cartucce, verde = tonico/medikit), visibili anche di notte; suono diverso per tipo.

---

## 3. Nemici

Regola d'oro: **i nemici attaccano lo spazio, non solo il giocatore**. Ogni tipo mette una
pressione diversa. Proiettili nemici quasi sempre **lenti e visibili**; colpi istantanei solo
con un chiaro preavviso.

| Nemico (provvisorio) | Ruolo | Pressione |
|---|---|---|
| **Ghoul** | Carne da cannone (ispirato agli zombie di CoD Zombies): cammina verso di te, **scavalca gli ostacoli bassi e aggira quelli alti**; in futuro si arrampicherà | A terra non sei mai al sicuro; un muretto non basta |
| **Cane infernale** [FATTO, da tarare; suoni provvisori] | **Agguato**: ti pedina a distanza e scatta quando non lo guardi (dettagli sotto). Pesa **3** nelle ondate, dall'ondata 5 | Devi guardarti alle spalle: nessun angolo morto è sicuro |
| **Avvoltoio** | Volante, gira in cerchio e picchia in picchiata | Raggiunge ogni tetto, obbliga a guardare in alto |
| **Malocchio** [FATTO] | Occhio-pipistrello volante: orbita attorno a te a distanza (10 m, 5 m più in alto) e spara proiettili lenti. **Pupilla = punto critico** (×3, come la testa del ghoul) | Il movimento diventa difesa; obbliga a guardare in alto e a mirare con precisione |
| **Fuoco fatuo** | Volante a distanza, proiettili lenti (forse superato dal Malocchio) | Il movimento diventa difesa |
| **Tiratore scelto** (sharpshooter) [FATTO, da tarare] | Scheletro col cappello da cowboy e una **Winchester** (la prossima arma del giocatore). Spara **da lontano** con un colpo velocissimo annunciato da un **laser rosso**; cerca di appostarsi sulle **alture**, arrampicandosi (dettagli sotto). Pesa **4** nelle ondate, dall'ondata 6 | Punisce chi sta fermo o corre dritto in vista, premia chi rompe la linea di tiro o cambia direzione al momento giusto |
| **Dinamitardo** | Lancia dinamite ad arco, lascia fiamme | Nega zone: ti costringe a spostarti |
| **Toro** [FATTO, da tarare; suoni provvisori] | Grosso e resistente: ti punta (preavviso), poi **carica dritto** senza sterzare (dettagli sotto). Pesa **5** nelle ondate, dall'ondata 7 | Prima si schiva (cambio di direzione o salto), poi si uccide: meglio con un muro alle spalle |
| **Boss** | Pattern complessi, ogni tot ondate | Picco di intensità |

Stile: **sprite 2D** (tipo Doom), coerenti con il resto.

### I nemici sono solidi (body block) [FATTO: passo 1]
Come in CoD Zombies, **non si passa attraverso l'orda correndo**: da una brutta situazione si
esce col **movimento** (aggirare, saltare sopra le teste, wall jump) o **aprendosi un varco**
(calcio e doppietta buttano a terra, e un nemico a terra non blocca). Ghoul, cani e tori sono
cilindri solidi per il giocatore; i Malocchi (volano) no. Solo il giocatore viene spinto:
i nemici sono "pesanti", e l'orda che preme ti sposta (mai dentro un muro).
Da valutare dopo il playtest: atterrare sulle teste (oggi scivoli giù), nemici che si fermano
al contatto invece di spingerti.

### Navigazione [FATTO]
- **Grafo di navigazione** generato automaticamente dai box del livello (`src/sim/nav.ts`):
  nodi ogni 1,5 m su ogni superficie + link "cammina / salta / cadi / arrampicati".
  I ghoul **si arrampicano sui muri fino a 15 m** e **usano gli sfiatatoi** (solo quando lo scelgono):
  nessun tetto è sicuro (campanile compreso).
  **Cani e tori non si arrampicano ma prendono gli sfiatatoi** per raggiungerti sui tetti; senza uno
  sfiatatoio che porti da te aspettano sotto. I tori, più grossi, arrivano solo dove ci passa il loro
  corpo (le torri gemelle sì, la chiesa no: sbattono sulla gronda). Il Fabbro Dannato non vola: aspetta
  sotto e ti tira giù con l'uncino.
- **Flow field**: una sola ricerca (Dijkstra) dal giocatore, condivisa da tutti i ghoul (i cani ne hanno
  una loro, calcolata senza le arrampicate).
- Tasto **N** in gioco: mostra il grafo.
- **Inseguimento e accerchiamento**: quando un ghoul ti **vede** sul suo stesso livello (entro 30 m),
  smette di seguire il grafo e corre **dove stai andando** (intercettazione, fino a 1,5 s di anticipo),
  ognuno puntando qualche metro **di lato** (fino a 5 m, lato e distanza dipendono dall'id): l'orda si
  apre a ventaglio e ti chiude da più direzioni invece di metterti in fila dietro. Da vicino (5 m)
  torna a puntarti dritto. Distanza minima tra ghoul: 1,4 m (era 1).
  Col bot di prova (giro in tondo, ondata 30): ghoul entro 6 m in media da 0,5 a ~4.
- I volanti usano uno steering 3D semplice che evita gli ostacoli.
- **Un grafo per taglia** [FATTO]: dove passa un corpo dipende da quanto è grosso (un vicolo largo 1 m è una
  strada per un ghoul e un muro per un toro). Stessi box, due grafi: **piccolo** (ghoul e cani, nodi ogni 1,5 m)
  e **grande** (tori: raggio 0,65 m, alti 2,1 m, nodi ogni **1 m** così c'è sempre una fila di nodi nel mezzo
  dei vicoli da 2,5 m; niente arrampicate né sfiatatoi). Ognuno ha il suo flow field. Grafo grande: ~7600 nodi,
  ~0,3 s per costruirlo all'avvio; il suo flow field si calcola solo se c'è almeno un toro.
  Tasto **N** due volte: mostra il grafo grande.

---

### Danni e salute: la regola dei breakpoint [DECISO]
Gioco **aim-intensive** che premia il movimento: niente nemici "spugna".
- **Si progetta in colpi per uccidere**, non in punti vita: il giocatore sente "2 colpi", non "130 HP".
  La salute si sceglie in base ai breakpoint (le soglie dove cambia il numero di colpi).
- Revolver **50 danni**, **testa ×3** (super premiata: segnalino dorato, suono dedicato, testa che
  esplode, +50 punti sull'uccisione).
- **Salute dei ghoul a gradini lenti** (ogni 10 ondate):

| Ondate | Salute | Corpo | Testa |
|---|---|---|---|
| 1–9 | 50 | 1 colpo | 1 colpo |
| 10–19 | 100 | 2 colpi | 1 colpo |
| 20–29 | 150 | 3 colpi | 1 colpo |
| 30+ | 200 | 4 colpi | 2 colpi |

  La salute **si ferma a ×4** (`waveHealthMaxMultiplier`): prima continuava a salire (all'ondata 50
  un ghoul aveva 300 HP e un Malocchio 600, cioè spugne). Il Malocchio ha la stessa tabella del ghoul.

- La difficoltà delle prime ondate viene da **quantità, velocità, direzioni, tipi di nemico**;
  la salute alta arriva solo molto tardi. Nemici resistenti = **miniboss** (eventi, non la norma).
- **Hitbox generose, separate dal collider** [DECISO]: la scatola che urta i muri (stretta, per
  passare nei vicoli) non è quella che prende i colpi. La hitbox copre **tutto lo sprite**: ghoul
  1,0 × 2,0 m (il collider è 0,7 m), Malocchio un cubo di 1,3 m attorno all'occhio (prima 0,8 m),
  pupilla con raggio 0,25 m (prima 0,15). Regola: un colpo che tocca visibilmente il disegno deve
  contare. Tasto **H** per vederle.
- **Malocchio**: **stessa salute del ghoul** (50, stessi gradini), quindi stessi colpi per uccidere:
  1 colpo nelle ondate 1–9, dalla 30 4 al corpo o 2 nella pupilla. La sua difficoltà è colpirlo
  (piccolo, in alto, in movimento), non la resistenza. Il critico si calcola
  come distanza tra la traiettoria del proiettile e il centro dell'occhio (lo sprite guarda
  sempre verso di te, quindi il centro visto da te è la pupilla): raggio 0,15 m.
- **Sparo del Malocchio**: ogni ~2,5–3,5 s, solo se ti vede (entro 30 m). **Preavviso di 0,7 s**
  (pupilla dilatata, iride sempre più accesa, sibilo crescente; intanto rallenta: è il momento
  migliore per colpirgli la pupilla). Palla di fuoco a **12 m/s** (tu corri a 8+), 15 danni,
  **mirata dove sarai** (tiro d'anticipo, `eyebatLeadFactor` 0,9): se continui dritto o in tondo
  alla stessa velocità ti prende. Per schivarla devi **cambiare direzione** dopo il preavviso
  (salto, slide, inversione). Prima mirava dove eri: bastava muoversi, e al playtest girare in
  tondo rendeva immortali (0 colpi su 190 col bot di prova).
- **Ghoul: artigliata e balzo.** L'artigliata (20 danni) non lo ferma più: continua a camminare
  al 60% della velocità mentre colpisce, quindi passargli accanto non è gratis. Tra **2 e 6 m**,
  con la linea libera, **balza**: 0,45 s accovacciato a braccia alzate con uno **stridio che sale**
  (il preavviso), poi un salto basso e veloce (fino a 13 m/s, ~0,4 s in aria, preavviso 0,45 s) mirato **dove sarai**
  all'atterraggio. Ti ferisce se ti tocca in volo (20 danni). Atterrato resta **a terra 0,6 s**:
  è il momento di punirlo. Ricarica di 3–4,5 s. Resta un nemico che punisce le distrazioni:
  per chi lo vede arrivare è schivabile (salto, slide di lato).
- **Cane infernale: l'agguato.** Salute 50 come il ghoul (la difficoltà è la sorpresa, non la
  resistenza). Ciclo **pedina → carica → morso → fuga**:
  - **Pedina** a ~12 m girandoti attorno **verso le spalle** (9,5 m/s: a piedi non lo semini).
  - Quando resta **fuori dalla tua vista** per 0,5 s (oltre 55° da dove guardi, cioè fuori dallo
    schermo, o dietro un muro) **ulula** e **carica** a 12 m/s. L'ululato è il preavviso, con il
    panning stereo: ti dice da dove arriva. Carica comunque se gli lasci arrivare a 5 m o se ti pedina
    da più di 7 s (fissarlo non basta a tenerlo lontano per sempre).
  - **La carica è impegnata** (playtest: prima era un missile a ricerca, ti mordeva nel ~93% delle
    cariche qualunque cosa facessi, e i cani erano la prima causa di morte). All'ululato punta
    **dove sarai** e poi può curvare solo di **70°/s**. Bot di prova su terreno aperto, cane a 14 m:
    fermo ti morde il 94% delle volte, strafe in linea retta l'82%; uno **scatto di lato o
    un'inversione quando è a ~5 m** (~0,4 s prima) lo fa mancare 85–90% delle volte; a 3 m è tardi.
    Se ti manca (o sbatte contro un muro) **sbanda** frenando per 0,7 s, sollevando terra: è il
    momento di sparargli.
  - **Morso** (15 danni, preavviso 0,25 s), poi **scappa** per 1,2 s e ricomincia.
  - Non si arrampica: se sei su un tetto raggiungibile solo arrampicandosi, ti aspetta sotto.
  - **Aspetto**: segugio scheletrico color carbone, costole e spina dorsale scoperte, cornetti, collare
    d'ottone chiodato, crepe di brace. **Deve vedersi bene** (playtest: di giorno spariva, marrone su marrone):
    occhi grandi, **criniera di brace** luminosa lungo la schiena che ne disegna la sagoma, **scia di braci**
    mentre corre; tutto si accende di più quando carica. Sprite con **tre viste** (lato,
    fronte, retro) scelte dall'angolo, perché ti gira attorno e va visto di profilo.
  - **Critico**: colpi sopra **0,7 m** (testa e orecchie) = ×3, come la testa del ghoul.
  - Bot di prova (non spara mai), 3 cani: ululato in media a ~90° da dove guardi (di lato o alle
    spalle), a 10–20 m; tra ululato e morso **~0,8–1,3 s**: il tempo per girarsi e sparare.
    Fermo: 525 danni in 40 s; correndo in tondo: 150.
- **Toro: la carica.** L'eccezione voluta alla regola "niente spugne": **300 di salute** (6 colpi di
  revolver al corpo), ma non va affrontato a colpi mentre arriva. Priorità: **schivarlo, poi ucciderlo**.
  Ciclo **avvicinamento → mira → carica → sbandata / stordito**:
  - **Avvicinamento** a 3,5 m/s (più lento di te) sul flow field; non si arrampica e non usa gli sfiatatoi.
  - **Mira** (il preavviso, 1,1 s), quando ti ha in linea retta entro 22 m: si ferma, **raspa il terreno e
    sbuffa**, abbassa la testa e si gira verso **dove sarai** (tiro d'anticipo vero, con l'intercettazione
    del Malocchio; gira al massimo di 160°/s). Negli **ultimi 0,3 s smette di girare**: testa giù, occhi
    accesi = direzione bloccata, è il momento di muoversi.
  - **Carica** a **17 m/s** (più veloce anche del bhop) in linea retta, senza sterzare. Se ti prende:
    **40 danni** e vieni lanciato (14 m/s lungo la carica, un po' di lato, 7 m/s in alto).
    Ti prende solo coi piedi sotto **0,9 m**: con un **salto al momento giusto** ti passa sotto.
  - Se ti manca e ti supera di 5 m **sbanda** (0,9 s) e ricomincia. Se **sbatte** contro un muro (o un
    ostacolo basso: in carica non salta) resta **stordito 2,2 s** e **ogni colpo è critico** (×3:
    2 colpi di revolver). È la ricompensa della schivata con un muro dietro.
  - **Troppo pesante** per calcio e doppietta: prende il danno ma non si sposta.
  - **Spinge via gli altri nemici** (ghoul, cani, Malocchi bassi) che trova sulla traiettoria, **senza
    danno**: li lancia di lato e i ghoul restano a terra un attimo, come dopo un calcio. Attirarlo
    attraverso l'orda ti apre un varco, non te la uccide.
  - Bot di prova in campo aperto (bersaglio a 8–20 m): **fermo, che corre dritto di lato, che scappa
    o che gli va incontro: preso**. **Cambia direzione** dopo il blocco (inverte, si ferma, scarta da
    fermo): **mancato**. **Salto**: funziona se parte quando il toro è a 5–7 m (finestra di ~0,15 s).
  - **Aspetto**: toro enorme color carbone con una **gobba** gigantesca sulle spalle, corna a lira, **anello
    d'ottone** al naso, narici e crepe di brace; sulla schiena una **piastra d'ottone rivettata con due tubi di
    scarico** che brillano (il tocco steampunk). Sprite a **tre viste** come il cane; la mira si legge dalla
    posa: raspa il terreno → testa giù e occhi accesi (bloccato) → galoppo; da stordito testa ciondoloni,
    lingua fuori e stelline. Più largo e tondo (pancia a botte, zampe a colonna); hitbox larga **2,4 m** per
    coprire lo sprite (il collider resta 1,3 m, per passare nei vicoli).
  - **Preavviso della carica rinforzato**: durante la mira **trema** sempre di più, ogni raspata **solleva
    terra**, **sbuffi di fuoco** dalle narici e dai tubi sempre più fitti. Al **blocco**: vampata dalle narici,
    colonna di fiamme dai tubi, nuvola di terra e il toro si **gonfia** per un istante. In carica lascia una
    scia di terra e fiamme.
  - **Grafo tutto suo** (vedi Navigazione): col grafo dei ghoul s'incastrava nei passaggi stretti.
- **Tiratore scelto: il laser.** Sostituisce il vecchio "pistolero scheletro". Salute 50 come il ghoul
  (fragile: pericoloso da lontano, facile una volta raggiunto o colpito). Critico sopra **1,55 m** (teschio e cappello).
  Ciclo **attesa → mira → blocco → sparo**:
  - **Mira** (1,3 s), quando ti vede entro **55 m**: si accende un **laser rosso** dalla canna, sempre più
    luminoso, che **ti segue** puntando **dove sarai** quando arriva il colpo (anticipo, come Malocchio e toro).
    Il fucile gira al massimo di **120°/s**: chi si muove regolare viene seguito esatto, uno scatto lo lascia
    indietro per un attimo, e correndogli di traverso **vicino e veloce** lo semini. Se ti nascondi per 0,4 s rinuncia.
  - **Blocco** (0,4 s): il laser **si ferma e lampeggia**. Il colpo andrà esattamente lì: è il momento di
    cambiare direzione (salto, slide, inversione).
  - **Sparo**: proiettile a **90 m/s** (la palla di fuoco va a 12), 30 danni. Non istantaneo (40 m in ~0,45 s) ma
    quasi: la difesa vera è il preavviso. Si vede come una **scia luminosa** (tracer).
  - Bot di prova in campo aperto, a 10 e 18 m: **fermo e in linea retta: preso sempre**; **cambio di
    direzione al blocco: mancato sempre**; correre in tondo: preso ~1 volta su 4.
  - Il laser e la scia **ignorano la nebbia**: un avviso deve leggersi anche a 50 m.
  - **Passo 1** [FATTO]: simulazione, laser, scia, segnaposto fatto di scatole (tasto **L** per farlo apparire).
    Per ora sta fermo dove nasce.
  - **Passo 2** [FATTO]: **sprite pixel art** (scheletro pistolero: cappello, bandana rossa, cartucciera, fondina,
    stivali con speroni, Winchester col castello d'ottone) e **suoni**. La **posa dice lo stato**: a riposo il
    fucile è di traverso sul petto (laser spento, "non ora"); in mira è alla spalla e **ti guarda dentro la canna**
    (anello di ferro con il puntino rosso al centro, disegnato più grande del vero perché si legga da 40 m) e
    l'occhio che mira arde; al blocco **tira la leva** (cla-CLACK: è il suono che vuol dire "muoviti"); sparo
    con rinculo, lampo e braci; da morto **crolla in un mucchio d'ossa** (il cappello resta sospeso un istante).
    Suoni: fucile alla spalla e **ronzio del laser** per tutta la mira (si interrompe se rinuncia), leva, sparo
    secco con eco lunga, **rimbalzo "ptiiing"** quando il colpo ti manca e prende un muro, ossa che crollano.
    I suoni di preavviso e lo sparo sono più forti di quanto direbbe la distanza: deve sentirsi da 50 m.
    Per ora **solo vista frontale** (non cammina e ti guarda sempre). La canna nella simulazione è stata
    avvicinata al corpo (da 0,55 a 0,1 m): lo sprite è piatto, e un punto mezzo metro davanti al cartone
    visto dall'alto non coincide più con la canna disegnata (parallasse).
  - **Passo 3** [FATTO]: **va ad appostarsi**. Appena nasce, e ogni volta che non ti vede per **3 s**, sceglie
    una **postazione**: tra i posti che può raggiungere (camminando, saltando, arrampicandosi fino a 15 m, con
    gli sfiatatoi) tiene quelli **tra 18 e 40 m da te** (più vicino lo raggiungi troppo facilmente, più lontano
    esci dalla sua portata appena ti muovi), lontani almeno 6 m da quelli degli altri tiratori, e dà a ognuno un
    **punteggio = 6 punti per metro di altezza sopra di te − il costo del cammino** (10 m più in alto valgono
    60 m di strada in più). Dal migliore in giù, prende il primo **da cui ti vedrebbe**. Se non c'è niente di
    meglio resta dov'è.
    **Mentre si sposta non spara**: è il momento di raggiungerlo, e a metà di un muro è un bersaglio facile
    (si arrampica a 2,4 m/s, cammina a 3,4: più lento di un ghoul).
    **Ma alle strette reagisce** (passo 174): se mentre cammina ti ha **entro 10 m e in vista** e il fucile è
    pronto, si ferma e ti spara con la mira e il blocco di sempre (stessi tempi, niente scorciatoie: il laser
    avvisa come sempre), poi, tirata la leva, **riprende il cammino verso la stessa postazione**. Raggiungerlo
    resta la mossa giusta, ma non è più un bersaglio gratis: avvicinarsi vuol dire schivare almeno un colpo.
    Soglia `sharpshooterCorneredRange`.
    Provato in simulazione (giocatore fermo, 8 tiratori dagli spawn della città): con il peso dell'altezza a 3
    quasi tutti si fermavano in strada (camminare costava più che salire); con la distanza minima a 12 si
    ammassavano tutti sul tetto più alto accanto a te. Con 6 e 18: tetti da 4 a 8 m, a 24–40 m, quasi tutti
    arrivano; nessuno rimane bloccato a metà strada. Dagli angoli della mappa ci mette 15–20 s.
  - **Tattica** [DECISO]: cambia postazione **solo quando non ti vede più** per un po' (3 s). Niente fuga
    quando ti avvicini, niente "spara e cambia posto": se lo raggiungi, è tuo.
  - **Passo 4** [FATTO]: **tre viste** (fronte, lato, retro) scelte dall'angolo tra dove guarda e la camera,
    con camminata (4 fotogrammi) e arrampicata (2). Mentre si muove porta la **Winchester a tracolla sulla
    schiena**: a colpo d'occhio sai che in quel momento non può spararti (in mano = può). Arrampicandosi
    guarda il muro, quindi di solito lo vedi da dietro; dall'alto (sei sul tetto che sta scalando) lo vedi
    di fronte che guarda su. Di lato ha la mira e la leva col fucile di profilo, e laser e lampo partono
    dalla punta della canna disegnata (sempre sulla linea del proiettile).
  - **Passo 5** [FATTO, da provare in partita]: **nelle ondate**, appena sotto il toro: pesa **4** (cane 3,
    toro 5) e compare **dall'ondata 6** (cane 5, toro 7). Salute a gradini come gli altri. Prova senza
    browser (ondate 6-12, giocatore immortale che gira in tondo): compaiono insieme agli altri, passano
    circa un quarto del tempo a spostarsi (metà se ti muovi molto) e il resto appostati; nessun rallentamento
    (tick peggiore 4-6 ms, a parte la costruzione dei grafi al primo tick).
    Da valutare: schegge d'osso al posto del sangue quando lo colpisci, fischio del proiettile che ti sfiora.
  - **Proiettili più veloci, collisione "a spazzata"**: a 90 m/s il proiettile fa 1,5 m per tick, quindi non
    basta controllare dov'è arrivato (ti passerebbe attraverso): si controlla tutto il segmento percorso
    nel tick contro la scatola del giocatore **ingrandita del raggio del proiettile** (somma di Minkowski).
- **Calcio (melee)** [FATTO, da tarare]: **F** (il tasto destro ora è il **fuoco alternativo** delle armi). Colpisce **tutto** in un cono davanti
  (1,6 m, ±45°), 25 danni (mezzo ghoul base: è uno strumento, non l'arma principale), e **spinge via**
  (13 m/s in avanti, 5 m/s in alto): il ghoul vola via, interrompe artigliata e balzo, e resta a terra
  0,5 s. Si può calciare mentre si ricarica. Ricarica di 0,55 s.
- **Badile (melee potenziato)** [FATTI: simulazione, modello, colpo a schermo, suoni ed effetti; carte FATTE, da provare]:
  si compra all'armeria (600 vildenaro) e **prende il posto dello stivale sul tasto F**, come il
  coltello bowie di CoD Zombies, non è uno slot. Stesso attacco del calcio
  (cono davanti, niente attraverso i muri, spinta), numeri diversi: portata 2,2 m, arco ±60°,
  **75 danni** (il triplo del calcio), spinta 15 m/s in avanti e 6 in alto, 0,24 s di carica, 0,6 s
  di ricarica. Uccisione = premio di Stile "DI BADILE". **Il badile vuole due mani** (deciso dopo il passo 187):
  come il melee di CoD l'arma **scende fuori dallo schermo**, poi parte uno **swing da golf** (il badile arriva
  da dietro la spalla destra, passa basso al centro dove colpisce e finisce in alto a sinistra), poi l'arma
  **torna su con l'estrazione del cambio arma** (anima e suono). Finché l'arma è via non si spara né si
  ricarica, e **una ricarica in corso si annulla** (il calcio invece no: calciare mentre ricarichi è il suo
  senso). Si torna a sparare a `shovelGunBack` + `weaponSwitchTime` (0,36 + 0,25 s). La pala deve **restare a schermo** abbastanza da vedersi (~150 ms): curve d'animazione dolci e la lama che rallenta all'impatto. Le mani non si vedono
  (l'impugnatura resta sotto il bordo dello schermo). **Impatto**: BONK da padella col "doiiing" che vibra, scintille
  (e sangue sui nemici) nel punto colpito, botta della camera e **hit-stop** di 0,07 s (tutto si ferma un
  istante, il suono no: il peso del colpo). Se un giorno servirà, braccio vero in posa come quelli della carabina. Ha il **suo mazzo di carte** (§6c), pensato
  attorno all'idea che **premia la velocità** (il danno × velocità è una carta, non la base):
  - **Slancio** [FATTA, da provare]: il danno cresce con la velocità orizzontale **a gradini** (regola dei
    breakpoint): sotto 9 m/s normale (75), da 9 m/s ×2 (150: un ghoul in un colpo fino all'ondata 19), da 12 ×3,
    da 15 ×4 (tetto). Correndo (6,5 m/s) non scatta: serve uno slide o il bhop. Si sente: il BONK più grave con un
    colpo sordo sotto, più scintille, hit-stop più lungo.
  - **Schianto dal cielo** [FATTA]: colpisci in aria guardando in basso (almeno 35°) e piombi giù a 26 m/s;
    all'atterraggio un'**onda d'urto**: raggio 2,5 m + 0,4 per metro di caduta (tetto 7), danno 50 + 10 per
    metro (tetto 200), contati a **metri interi** (breakpoint). Somiglia al drink Zoccolo del diavolo, ma fa danno
    e serve lo swing: l'utente le ha volute tutte e due (novembre 2026).
  - **Pogo** [FATTA]: colpire un nemico in aria ti fa rimbalzare in su (9 m/s; di testa in testa). Vince sullo Schianto.
  - **Parata** [FATTA]: lo swing rimanda indietro palle di fuoco e proiettili del tiratore, come il drink **Bobby**
    (stessa funzione, `batProjectiles`): la carta è la versione "dell'armeria", solo col badile.
  - **Spazzata in scivolata** [FATTA]: in slide il colpo diventa un arco di ±150° (anche ai lati e un po' dietro),
    portata ×1,3, e chi prende resta a terra 0,8 s (lo stordimento; non il Fabbro).
- **Niente rigenerazione della salute.** La salute torna coi **medikit** lasciati dai nemici (vedi Stile → Risorse).

## 4. La mappa [DECISO: cittadina all'aperto]

**Una cittadina fantasma western sprofondata all'inferno.** Non deve essere realistica: va bene
un tocco **distopico e assurdo** — torri altissime collegate da ponti, edifici enormi che non
avrebbero senso, strutture sospese.

Possibili luoghi: strada principale, saloon, chiesa con campanile, ufficio dello sceriffo,
torre dell'acqua, ingresso di una miniera, binari con vagone, cimitero, forca.

### Tre livelli di altezza
1. **Strade** — spazio ampio, tanti nemici, munizioni. Il piano di battaglia.
2. **Tetti e balconate** — raggiungibili con salti e wall jump; al riparo dalle orde a terra
   ma **esposti** a volanti e pistoleri.
3. **Punti alti** (campanile, torri, ponti sospesi) — raggiungibili con catene di wall jump
   (e in futuro con il lazo). Contengono **ricompense temporanee**: si visitano, non si abitano.

### Stato attuale: greybox (`src/levels/town.ts`)
Cittadina 92 × 92 m chiusa da un canyon. Saloon (tetto 7,3 m, balconata a 3 m), chiesa (9,3 m)
con campanile (22 m), sceriffo (5,3 m), banca (8,3 m), torre dell'acqua (8 m), torri gemelle
(14 m) unite da un ponte sopra Main Street, piattaforme sospese tra i tetti, forca, cimitero,
vagoni. 4 sfiatatoi di vapore. Tutti i percorsi sono stati verificati in simulazione.

### Passata "corpo a corpo" (dopo il playtest dell'ondata 50) [FATTO]
Il playtest ha mostrato che la mappa era **troppo vuota**: interi quadranti di 20×20 m di terra
nuda e strade larghe 20 m, quindi bastava correre in tondo. Ora:
- **Edifici nuovi nei quadranti vuoti**: hotel (con scala di casse, tetto 5,3 m), impresario,
  stalla, deposito ferroviario, casa, bagni pubblici, ufficio del telegrafo, armeria, magazzino (scala
  di casse, tetto 6,3 m), ingresso della miniera. La cittadina diventa una **griglia di strade e
  vicoli** (2,5–10 m) invece di una pista.
- **Linea del treno**: 4 vagoni in fila lungo x = 30, un muro con tre passaggi stretti (5–7 m).
- **Tettoie aperte** (forgia, segheria) e **portici** davanti a sceriffo e banca: ti nascondono
  dai Malocchi (serve la linea libera per sparare), ma non dai ghoul.
- **Ostacoli bassi in strada** (abbeveratoi, casse, diligenza, pozzo, carro, staccionata del
  cimitero): sotto 1 m li scavalcano tutti. Chi salta passa sopra mantenendo la velocità, chi corre
  a terra ci sbatte. Col bot di prova: girando in tondo **senza saltare** ci si incastra (velocità
  media 5,8 m/s invece di 8) e i ghoul ti raggiungono; **saltando** si subisce circa 4 volte meno danno.
- Tutti i vecchi percorsi verso l'alto restano invariati; i punti di spawn sono stati ricontrollati.
- Costo: da ~700 a ~840 draw call nella vista più pesante (+21%). Se pesa: static batching (§9).

![Pianta prima e dopo la passata corpo a corpo](map-close-quarters.png)

### Seconda passata: attraversare la mappa col movimento [FATTO]
Obiettivo: **premiare il movimento preciso** per spostarsi, non solo per schivare.
- **Strada alta**: tetti collegati da salti di precisione. Hotel → due **pilastri da 1×1 m** →
  impresario (si saltella da un pilastro all'altro senza fermarsi); hotel → due piattaforme sospese
  → saloon, che si collega alla rete di prima (piattaforme → chiesa → campanile); banca → armeria
  (salto nel vuoto) → cassa sull'angolo → magazzino.
- **Tetti bassi da wall jump**: un muro fino a ~4,5 m si scala con 3 wall jump ben cadenzati
  (provato col bot: funziona solo col tempismo giusto). Impresario, case, armeria, emporio, telegrafo.
- **Passaggi solo da slide** (1,1 m di luce; i ghoul sono alti 1,8 e fanno il giro): sotto la
  pedana fra i vagoni (varco centrale della ferrovia) e sotto il carro di Cross Street. Sono **vie di
  fuga** per chi sa scivolare.
- **Emporio in cui si entra**: porte a est e ovest, finestre a nord e sud (davanzale 0,8 m, ci si
  salta dentro). Dentro i Malocchi non ti vedono, ma i ghoul ti seguono: corpo a corpo vero, al chiuso.
- **Tetti a capanna (pendenze vere)** [FATTO]: quasi tutti gli edifici. Ripidi su stalla e case,
  **bassi** (0,2–0,3, 11–17°) su saloon, hotel, sceriffo, banca, armaiolo, magazzino, emporio, bagni e
  vagoni; la cresta è girata in modo che **dove si atterra dai salti della strada alta ci sia la gronda
  bassa** (verificato col giocatore simulato). Restano piatti solo la chiesa (lo sfiatatoio sul tetto)
  e le piattaforme sospese. Le falde sono **rampe vere** nella simulazione
  (`Box.rise`: un box tagliato in diagonale), non solo disegnate: ci si cammina sopra (anche i nemici,
  che hanno nodi e link "cammina" sulle falde), **in scivolata si accelera in discesa** (`slopeSlideGravity`),
  e correndo in salita **si viene lanciati oltre la cresta** (la velocità verticale della rampa resta: un
  "ramp jump", e il salto da una rampa ci si somma).
- Tutti i percorsi sono verificati con un giocatore simulato (fisica vera, comandi scritti a mano).
- Draw call: fino a ~930 nella vista più carica. Lo **static batching** (§9) sta diventando utile.

### Materiali e texture [FATTO]
La cittadina non è più un greybox: ogni edificio ha il suo materiale, e il "linguaggio" dei
materiali racconta il posto (`src/levels/town.ts`, disegno in `src/render/materials.ts`).
- **Parte "americana", di legno**: assi orizzontali verniciate e scrostate in tre colori (bianco
  osso: hotel, telegrafo, casa; rosso sangue di bue: saloon, stalla; senape: emporio, deposito),
  assi grezze verticali (impresario, armeria, casa a ovest), tetti a **scandole** o in **lamiera**.
- **Parte "spagnola"**: chiesa (una missione) e bagni pubblici in **adobe** coi **coppi**.
- **Pietra** per la prigione dello sceriffo e il piano terra dell'armaiolo, **mattoni** per banca e
  magazzino, **ferro rivettato** steampunk per torri gemelle e piattaforme sospese, **canyon** a strati rossi.
- **Porte e finestre** (decal, solo disegnate): un quarto delle finestre è acceso, un quarto
  sbarrato o rotto; la banca e le celle hanno le sbarre. Di notte (High Midnight) le finestre accese
  sono il colpo d'occhio della mappa. I buchi veri (emporio, armeria) hanno una cornice.
- **Terreno**: strade in terra battuta, piazza del pozzo e sagrato lastricati, passerelle di legno
  davanti agli edifici, binari sotto i vagoni e verso la miniera.
- Le texture che il pack non aveva (assi verniciate, adobe, lamiera, scandole, pali, ferro, roccia,
  strada, binario) sono **dipinte in codice** (`src/render/levelTextures.ts`).
- Draw call: il livello è unito in una mesh per texture (static batching): su Main Street da 920 a ~600
  per fotogramma, con porte, finestre e terreno compresi.

### Leggibilità controsole (dopo un playtest) [FATTO]
I tester vedevano poco guardando verso il sole. Causa: in High Noon il sole stava a 14°, in fondo a
Main Street **all'altezza dei nemici**, con raggi, bagliore e nebbia fitta: un tiratore a 20 m era una
macchia nel velo arancione. Ora (`src/render/atmospheres.ts`, `HIGH_NOON`) il sole sta a 22° (il bagliore
è sopra i tetti, la strada prende luce e le ombre restano lunghe), raggi e bagliore più deboli, nebbia
da 20 a 110 m invece che da 12 a 85, nebbia a terra quasi dimezzata, luce ambientale un po' più forte.
**Regola**: l'atmosfera non deve nascondere i nemici; un nemico a 20 m deve leggersi anche controsole.

### Regole pratiche emerse (vincoli del movimento attuale)
- **Salto massimo ≈ 1,17 m**: gradini e scalini al massimo **1 m**.
- **Salto in corsa ≈ 5,6 m** di distanza: gap tra piattaforme ≤ 3–4 m per stare comodi.
- **Wall jump in stile Apex**: spinta forte verso l'alto, piccola spinta via dal muro e
  **velocità lungo il muro** nella direzione in cui guardi.
  - Guardando il muro e concatenando i 3 wall jump si sale di **≈4,5 m** su una parete singola.
  - Guardando lungo il muro il wall jump è uno slancio in avanti (+2,5 m/s).
  - Oltre i ~4,5 m servono sfiatatoi, percorsi a gradini o (in futuro) il lazo.
- **Bunny hop facilitato**: finestra di 0,12 s dopo l'atterraggio senza attrito, e ogni hop
  riuscito dà velocità extra che cala con la velocità (8 → 13 m/s in ~8 hop tenendo solo W).
  Nessun tetto rigido.

### Principi
- **Niente vicoli ciechi**: ogni percorso è un anello.
- **Linee di flusso**: percorsi che permettono di concatenare slide, salti e wall jump senza fermarsi.
- **Sfiatatoi di vapore** steampunk che lanciano in alto (jump pad).
- **Punti di aggancio** per il futuro lazo: pali, insegne, travi.

---

## 5. Gameplay loop

### Struttura della partita [FATTO: ondate stile CoD Zombies]
Ondate numerate (`src/sim/waves.ts`), sempre più dure, 10 s di pausa tra una e l'altra
(per lo shop, la Forgia, il saloon), annunciate dalla campana della chiesa. Chi non ha bisogno
della pausa preme **Q** e l'ondata parte subito: il ritmo lo decide il
giocatore. In multiplayer andrà votato (o deciso dall'host). Alla morte: riepilogo (ondata, uccisioni, punti) e
si ricomincia dall'ondata 1.

**Composizione casuale a budget [DECISO]**: niente ondate scritte a mano. Ogni tipo di nemico ha
un **peso** (quanto è pericoloso), ogni ondata un **budget** di peso; a ogni spawn si pesca un tipo
a caso tra quelli che il budget residuo si può permettere. Stesso budget, mix diverso in ogni
partita. Il ghoul pesa **1**, il Malocchio **2** e compare **dall'ondata 3** (`eyebatFromWave`):
le prime due ondate sono di soli ghoul, per scaldarsi. Il cane infernale pesa **3** e compare dall'ondata 5. Il toro pesa **5** e compare dall'ondata 7.

**Probabilità di spawn** [FATTO, da tarare] (stesso playtest: i ghoul erano pochi e innocui, niente
sensazione d'orda). Prima il tipo era pescato **con la stessa probabilità** tra quelli che il budget si
poteva permettere: all'ondata 9, con 5 tipi, il ghoul usciva 1 volta su 5 e l'ondata era ~3 ghoul su ~12
nemici, quasi tutte élite. Ora ogni tipo ha un **peso di spawn** (ghoul 15, Malocchio 3, cane 2, toro 1,
tiratore 1; scelta "a roulette"). Stesso budget, simulato: ondata 5 ≈ 10 ghoul + 3 altri, ondata 9 ≈
15 + 6, ondata 12 ≈ 21 + 9, ondata 20 ≈ 43 + 19. Tanti deboli che circondano, pochi forti che puniscono.

**Cani più leggibili** [FATTO, da tarare] (playtest di novembre 2026: record all'ondata 12, quasi tutti
muoiono alla 9–10, e i cani sono la causa principale). Ogni cane decideva da solo, così tre cani alle
spalle caricavano quasi insieme. Ora: **gettoni d'attacco**, solo **1 cane alla volta** può caricare
(la sbandata conta: il momento per punirlo non lo ruba il cane dopo), gli altri pedinano e aspettano;
e al massimo **3 cani vivi insieme** (arrivati al tetto, il budget dell'ondata va agli altri nemici).
Il caso usa un generatore con **seed** (deterministico: stesso seed = stessa partita).

| Ondata | Budget (peso) | Corridori (tra i ghoul) | Salute (ghoul = Malocchio) |
|---|---|---|---|
| 1 | 6 | 0 | 50 |
| 4 | 13 | ~10% | 50 |
| 8 | 27 | ~50% | 50 |
| 10 | 36 | 60% | 100 |
| 20 | 98 | ~73% | 150 |
| 35+ | 247+ | 90% | 200 |

- Peso vivo insieme: 6 + 2·ondata (**max 40**, raggiunto all'ondata 17; prima era 24, raggiunto
  all'ondata 9, e da lì la pressione non cresceva più). La salute di tutti i nemici sale a gradini
  ogni 10 ondate, fino a ×4. Intervallo di spawn: da 2 s a 0,5 s.
- **Corridori** (dall'ondata 4): 5,4 m/s invece di 3,6, **occhi rossi**. +10% a ondata fino al 60%
  all'ondata 9, poi sempre più lentamente fino al **90% al picco**.
- **Pressione** (`wavePressure`): 0 all'ondata 1, sale fino a 1 all'**ondata 35** (`wavePeak`), poi
  resta lì. Al picco i Malocchi sparano ogni 1,5 s invece di 2,5 e i ghoul balzano ogni 1,5 s invece
  di 3. Il picco è attorno a 30–40 perché l'ondata 50 è già "late game" per un giocatore molto bravo.
- Bot di prova (gira in tondo, **non spara mai**: un limite superiore, un giocatore vero uccide):
  danni al minuto ghoul + palle di fuoco ≈ 340 (ondata 2), 500 (5), 780 (10), 1100 (35+).
  Prima di questi cambi: **0 a qualsiasi ondata**.
- **Dove nascono i nemici** (stile CoD Zombies / Left 4 Dead): 24 punti di spawn sparsi per tutta la
  cittadina (non solo ai bordi). A ogni spawn si preferisce un punto **fuori vista** (un muro tra
  i tuoi occhi e il punto), tra 15 e 40 m, e nel 70% dei casi **davanti a te** (entro 60° dalla
  direzione in cui corri). Girare in tondo non vuol più dire trascinarsi l'orda dietro: ti porta
  dritto nella prossima.
- **Punteggio** stile CoD: 10 per colpo, 100 per uccisione. **Non si spende**: misura solo quanto
  hai giocato bene (riepilogo alla morte, in futuro record e classifica).

### Economia: il vildenaro [DECISO]
Punteggio e moneta sono **separati**:
- **Punteggio**: quanto hai giocato bene.
- **Vildenaro**: la moneta della partita. Si spende negli **shop** per **comprare armi e potenziamenti**.
- **Lo Stile moltiplica entrambi**: chi si muove bene fa più punti *e* diventa più forte prima.
  È un effetto valanga voluto (pilastro "movimento come potere").

**Shop** [DECISO]
- Uno o più, in una parte della mappa. Si comprano le **armi** (si parte col solo revolver; la
  doppietta si compra) e i **potenziamenti**.
- **Venditore**: un **NPC disegnato come sprite** (stile Doom, come i nemici), a tema. I nemici lo
  ignorano. **Aspetto** [FATTO]: mercante infernale pallido col cilindro, finanziera rosso sangue, panciotto
  senape con la catena d'oro, occhi accesi, ghigno coi denti d'oro e un **braccio meccanico d'ottone**
  (ingranaggio al gomito, pistone, artiglio a tre dita che tamburella spazientito sul bancone).
- **Menu che NON mette in pausa**: ti avvicini al venditore, premi **E** e il menu si apre sopra il
  gioco mentre l'orda continua ad arrivare. **Sempre aperto, anche a metà ondata**: chi vuole comprare
  durante il round deve farlo in fretta. Funziona uguale in multiplayer (lì il tempo non si può fermare).
- **Armeria** [FATTO: passo 1, il posto]: al **piano di sopra del GUNSMITH** (sud-est, tra la torre est e
  il magazzino), che ora ha due piani e una pianta più grande (8 × 7 m, dentro 7,4 × 6,4). **Niente
  scale: ci si arriva col parkour**, ma **entrare e uscire non deve essere la parte difficile**: tre
  entrate larghe. **Est**: una scala di casse lungo il muro fino alla porta di carico. **Sud**: gradini
  di casse → tetto del magazzino (6,3 m) → salto di 1,2 m verso ovest sul **balcone** (profondo 1,8 m;
  frena in aria, il salto è corto) → porta larga. **Ovest**: un finestrone basso (davanzale a 0,5 m), per
  chi scende dalla torre est o sale a wall jump. Dal tetto del gunsmith (8 m: dalla banca o dalla torre)
  si scende anche sul balcone. Dentro: bancone lungo la parete nord, lanterna, due rastrelliere, il
  venditore dietro il bancone. (Primo tentativo troppo piccolo, 6 × 5 m con una finestra stretta: bocciato
  in playtest.)
- [PROPOSTO] **Emporio** per i potenziamenti (ci si entra già, e c'è un bancone con la lanterna).
  Lo shop non è un rifugio: i ghoul ti seguono dentro.
- **Menu col mouse libero** [FATTO], come il buy menu di CS:GO: vicino al venditore compare
  "E · COMMERCIA"; premendo E il cursore si libera e il pannello si apre a destra, **sopra il gioco
  che continua** (niente velo scuro: vedi l'orda arrivare). Intanto non miri e non spari, ma **ti muovi
  con WASD**. E (o "Chiudi") richiude e riprende il mouse; Esc chiude e mette in pausa, come sempre.
  Lo shop **si chiude** con E, con **Esc** e **allontanandosi** dal venditore (anche morendo). Chiudendo
  si riprende il mouse; se il browser non lo concede (vuole un click o un tasto recente), il gioco non va
  in pausa: compare "Clicca per riprendere la mira".
  Dentro: saluto del venditore, il tuo vildenaro, gli articoli col prezzo (rosso se non basta).
  **Prezzo della doppietta: 800** [DECISO per ora, da tarare] (un ghoul ne lascia 10, × lo Stile).
- **Acquisto** [FATTO]: **si parte col solo revolver**. Il click su "Compra" non tocca il gioco: diventa
  una richiesta nel comando di input del tick dopo, e la **simulazione** controlla tutto (venditore a
  portata, già tua, vildenaro) e risponde con un evento. Comprata, la doppietta arriva carica, con 12
  cartucce in tasca, e **finisce subito in mano** (la carabina: 1200, carica, con 24 proiettili). Senza soldi: la riga trema e il venditore ti sfotte.
  **Doppio click** [FATTO]: tutto il box dell'articolo è cliccabile; il primo click lo trasforma in
  "CONFERMA · paga 800 vildenaro", il secondo compra (la conferma scade dopo 3 s). Un click sbagliato
  di fretta, con l'orda alla porta, non deve costare 800.
  Le armi comprate si perdono alla morte (si ricomincia da capo). Le **munizioni cadono solo per le armi
  che possiedi** (niente cartucce finché non hai la doppietta).

**Vildenaro come drop** [DECISO]
- **Monete lasciate dai nemici**, raccolte passandoci sopra (prendono il posto delle vecchie "anime"):
  altro motivo per muoversi. Si riusa il sistema dei raccoglibili, ma le monete si raccolgono
  **sempre** (non c'è un massimo) e spariscono anche loro dopo un po'.
- **Quante** [DECISO, da tarare]: ogni nemico lascia **sempre** monete (non è un tiro di dado come
  munizioni e medikit), **tante quanto il suo peso**: ghoul 1, Malocchio 2, cane 3, toro 5. Ogni moneta
  vale **10**. Schizzano fuori dal corpo insieme agli altri drop (ognuna cade dove capita: un toro che muore
  sul bordo di un tetto ne lascia un po' sul tetto e un po' in strada). Restano a terra **15 s** (le altre cose 10).
- **Lo Stile moltiplica il valore al momento dell'uccisione** [DECISO] (il valore è già scritto sulla
  moneta quando cade): conta quanto eri stiloso quando hai ucciso, non quando raccogli. Se la catena si
  spezza prima che tu la raccolga, la moneta vale lo stesso.
- **Passo 1** [FATTO]: monete nella simulazione (`player.money`, si azzera alla morte), sprite di una
  **piletta di monete d'oro** (due pile disordinate, niente moneta che gira alla Mario), pozza di
  luce dorata, "ka-ching", contatore provvisorio sotto le uccisioni.
- **Passo 2** [FATTO]: **contatore nell'HUD**, in alto a destra sotto i punti: la stessa piletta del
  raccoglibile e il numero in oro che **sale come un registratore di cassa** (non salta: i soldi che
  "scorrono" sembrano di più). Sotto, un **"+N"** che somma tutto quello che raccogli di fila (le cinque
  pilette di un toro = un "+50") e poi svanisce.
- **Passo 3** [FATTO, da tarare]: **moltiplicatore dello Stile** su punti e vildenaro: ×1 a D, +0,5 per
  ogni rank (C ×1,5, B ×2, A ×2,5, S ×3, SS ×3,5), **×4 per tutto HIGH NOON**. Si legge col rank che avevi
  quando hai premuto il grilletto (non con quello che quell'uccisione ti fa raggiungere). Sul meter dello
  Stile, sotto la barra, c'è scritto quanto vale il rank ("×2,5").

**Progressione nella partita** [DECISO, novembre 2026]: due strati con ruoli netti.
- **Potenziamenti delle armi**: si comprano all'armeria col vildenaro, scegliendo 1 carta tra 3 pescate
  dal mazzo dell'arma. È lo strato affidabile, quello su cui si pianifica. Vedi §6c.
- **Patti**: vengono dagli **eventi sulla mappa** (sotto). È lo strato di rischio e caso, quello che
  rende diversa ogni partita. [DA DECIDERE: l'elenco dei patti]
- **Niente meta-progressione** che renda più forte la partita dopo (almeno per la v1). Se un giorno
  servirà, solo sblocchi "orizzontali" (carte o patti nuovi nel mazzo), mai statistiche.
- **Niente level-up a esperienza** con un menu ogni 30 s: il gioco non si ferma, e la build non deve
  sostituire mira e movimento (al contrario dei survivor-like come Megabonk, dove l'attacco è automatico).
- Scartato: **arma che sale di livello usandola** (stile Roboquest). Spingerebbe a usare sempre la stessa
  arma (noi vogliamo il contrario: munizioni separate, premio "cambio lampo"), sarebbe un secondo binario
  di potere che non passa dallo Stile, e il livello arriverebbe nel mezzo di uno scontro.

[DA DECIDERE]
- Potenziamenti del **movimento** (wall jump extra, doppio salto, slide più lungo, lazo più lungo):
  carte dell'emporio o patti?
- Si comprano anche le munizioni?

**La Bara del Becchino: le reliquie** [FATTO: passo 1, da tarare; novembre 2026]. Terzo strato di progressione,
pensato perché il gioco è molto difficile (quasi tutti muoiono alla 9–10) e serviva più robustezza permanente.
- **Identità** [DECISO]: le **carte** cambiano un'arma, i **patti** sono regole con una condizione ("quando fai X…"),
  le **reliquie sono numeri puri, sempre attivi, che si accumulano**: mai un "se" o un "quando". Così non si
  scontrano coi patti e ogni pescata è utile, anche il decimo doppione.
- **Esclusi apposta**: numeri del movimento che cambiano la portata (salto, gravità, velocità: la mappa è tarata su
  quelli) e aiuti alla mira.
- **Dove**: una bara su due cavalletti nel **cimitero** (sud-ovest), tra la fila di tombe più a sud e il cancello sud dello steccato (`coffin` del livello); prima stava davanti alla porta del becchino, troppo vicina alla Forgia. E per aprirla, sempre,
  anche a metà ondata. **Prezzo** 300 × 1,25^(aperture), si azzera alla morte; Debito col diavolo vale anche qui.
- **Pescata del tutto a caso** [DECISO dall'utente], con il generatore con seed. La reliquia **arriva subito** (niente
  raccoglibile da inseguire): il coperchio salta via con un calcio da dentro, la reliquia sale girando e vola in mano.
- **Si accumulano** in due modi: **lineare** (n copie = n × il bonus) per ciò che non ha un tetto naturale;
  **iperbolico** per riduzioni e probabilità, che non devono mai arrivare al 100%: scala = 1/(1 + k·n).
  Con le altre fonti (Corazza di vapore, Tamburo veloce…) **si moltiplicano**, mai si sommano.
- **Le otto reliquie** (numeri in `config.ts`, cartella "Shop" del pannello debug):

| Reliquia | Per copia | Pila | 1 / 5 / 10 copie |
|---|---|---|---|
| Cuore del bandito | +15 salute massima | lineare | 115 / 175 / 250 |
| Pelle conciata | danni subiti × 1/(1+0,08n) | iperbolica | −7% / −29% / −44% |
| Polvere fine | danno delle armi × 1,1^n | composta | ×1,10 / ×1,61 / ×2,59 |
| Cinturone del pistolero | tasche +25% | lineare | 68 / 122 / 189 proiettili |
| Guanti di daino | ricarica × 1/(1+0,12n) | iperbolica | −11% / −37% / −55% |
| Calamita del cercatore | raccolta +0,6 m | lineare, tetto 5 m | 2,1 / 4,5 / 5 m |
| Zampa di coniglio | drop di oggetti verso il 100% | iperbolica | ghoul 30% → 39% / 60% / 72% |
| Sangue freddo | +1 salute ogni 3 s | lineare | 1 / 5 / 10 ogni 3 s |

  Attenzione ai **breakpoint** (§3) con la Polvere fine: conta solo quando toglie un colpo per uccidere (revolver 50
  contro un ghoul da 150 all'ondata 20: 3 colpi; con 5 copie, 80,5, ne bastano 2).
- **HUD** [DECISO dall'utente: come Risk of Rain]: una fila di icone in alto al centro, "×N" nell'angolo, e un
  avviso col nome e l'effetto quando ne arriva una. La bara è anche sulla mappa (Tab).
- Scartato: buff che durano un'ondata (nessuno li comprerebbe); scelta 1 su 2 (l'utente preferisce il caso puro).
- [DA TARARE] prezzo e crescita contro i prezzi dell'armeria; quanto vale ogni reliquia.

**Eventi sulla mappa** [DECISO, da progettare nei dettagli; novembre 2026]: ogni tot ondate compare un
evento (stile gli eventi di Diablo 4) **durante un'ondata**.
- **Quando**: compare **a inizio ondata**, annunciato in alto con una scritta come il Fabbro (`showBanner`),
  **ogni 4–5 ondate, a caso**: dopo un evento il prossimo arriva fra 4 o 5 ondate (tirato col generatore con
  seed del `GameState`, così `?seed=` rigioca anche gli eventi). [PROPOSTO: mai nelle ondate del Fabbro
  (9, 19, 29…): se ci cade, slitta all'ondata dopo]
- **Avvio** [DECISO]: **gratis**. Il costo è il rischio (tempo e attenzione tolti all'orda); il vildenaro
  resta per armeria e carte. Dove l'evento ha un oggetto fisico (cristallo, prima campana, pozzo, predicatore)
  si avvia **andandoci** (scelta volontaria), lo Sciacallo e la Taglia partono da soli.
- **Ricompensa** [DECISO]: le **fiches** (da poker, una valuta nuova nell'inventario),
  accanto a vildenaro e Ferro Dannato. Si spende al **saloon**: dentro c'è un NPC, **il barista**, e i
  **patti sono i drink** che ti propone (stesso schema delle carte dell'armeria: qualche drink sul bancone,
  ne scegli uno; prendere di nuovo lo stesso drink = il livello successivo del patto).
  Un drink dura **tutta la partita** (come le carte). **Due tipi di patti**: **buff puri** e **buff con un
  lato negativo** (il patto col diavolo: più forte, ma costa qualcosa). L'elenco è in `docs/PATTI.md`.
- Gli obiettivi devono **far muovere**, non tenere fermi in un cerchio (sarebbe camping per regolamento).
  "Resta qui" solo se la zona si sposta.
- Fallire non deve voler dire solo tempo buttato: dove si può, qualcosa resta (il goblin perde monete a ogni colpo).
- I livelli dei patti salgono **a salti interi** ("rimette 1 colpo" → "2 colpi"), mai +10%.

**Elenco degli eventi** [DECISO l'elenco, da progettare uno per uno]. Verbi diversi, così non sono tutti "uccidi X":
- **Il Cuore di Brace** (zona che si sposta) [FATTO, da tarare: passo 12]: un cristallo infernale cammina per la mappa sul grafo dei ghoul,
  un po' più lento di te; bisogna uccidere N nemici **stando dentro il suo raggio** (15–20 m, anello a terra come
  l'onda del Fabbro). **Conta la TUA posizione, non quella del nemico** [DECISO dall'utente dopo il passo 12, che
  contava il nemico]: niente cecchinaggio da fuori, devi camminare col cuore in mezzo all'orda che si trascina dietro.
- **Lo Sciacallo** (bersaglio in fuga) [FATTO, da tarare: passo 13]: un diavoletto veloce col sacco del vildenaro scappa per la mappa
  (salta, si arrampica, prende gli sfiatatoi: sfuggente col movimento, non con una hitbox minuscola); va ucciso
  prima che finisca l'ondata o che scappi. Perde monete a ogni colpo. IA: **mappa di fuga** (il flow field
  verso di te moltiplicato per ~−1,2 e ricalcolato: scappa verso le vie aperte invece che negli angoli).
- **Le Campane del Giudizio** (sequenza): 3–4 campane sui tetti da suonare in ordine entro 60 s (sparo o calcio).
- **Pony Express dell'Inferno** (percorso): anelli/checkpoint da attraversare in tempo, ognuno aggiunge secondi.
- **La Taglia** (élite) [FATTO, da tarare]: un manifesto WANTED; un nemico con un modificatore (più veloce, scudo, esplode)
  da uccidere entro l'ondata, segnato sulla mappa (Tab). I "miniboss come eventi" di §3. Vedi il passo 16.
- **La Testa del Ricercato** (trasporto): un teschio da portare all'altare o all'ufficio dello sceriffo;
  mentre lo porti solo revolver e i nemici puntano te; un colpo forte te lo fa cadere. Non rallenta.
- **Il Pozzo delle Anime** (raccolta) [FATTO, da tarare: passo 14]: i nemici uccisi lasciano un'anima che si spegne in 8 s; portane N al pozzo.
- **Spettacolo Cruento** (Stile) [FATTO, da tarare: passo 15; sulla carta era "Il Sermone di Sangue"]: un predicatore vuole
  spettacolo: **raggiungi HIGH NOON nel suo cerchio** [DECISO dall'utente, al posto di "rank S o catena viva per 45 s"].
- **La Scommessa del Diavolo** (rischio): sopravvivi alla prossima ondata con una maledizione (niente medikit,
  nemici più veloci, una sola arma, buio). Riusa tutto: cambia solo dei numeri.
- Scartati per ora (troppo pesanti): **treno fantasma** sui binari (servono piattaforme mobili), **carro
  della polvere** da scortare.

**Passo 1** [FATTO]: lo scheletro nella simulazione (`src/sim/mapEvents.ts`): quando compare, attivo → riuscito/fallito,
eventi `mapEventStart`/`mapEventEnd`; senza obiettivi (si prova coi bottoni del pannello debug).
**Passo 2** [FATTO]: l'annuncio. Scritta in alto come il Fabbro (titolo dell'evento + obiettivo), **dopo** "ONDATA N"
(una coda di scritte: arrivano nello stesso tick), e a fine evento "EVENTO COMPLETATO" / "EVENTO FALLITO".
Suono suo: un **triangolo da saloon** battuto veloce (le ondate hanno la campana grave, il Fabbro l'incudine).
**Passo 3** [FATTO, da tarare]: le **fiches**. Un evento riuscito ne dà **1** (`mapEventFiches`: per ora una fiche = un
drink), dritte in tasca (niente raccoglibile: l'evento ti ha già fatto correre); si perdono alla morte. Contatore
sotto il Ferro Dannato (una pila di gettoni d'osso con le strisce rosse), nascosto a zero; la scritta di fine evento
dice "+1 fiche · spendile al saloon".
**Passo 4** [FATTO, da tarare]: **le Campane nella simulazione** (`src/sim/bells.ts`). 3 campane tra 14 punti sui tetti
(saloon, chiesa, banca, torri gemelle, serbatoio...), ognuna ad almeno 20 m dalla precedente; la prima avvia il timer
di 60 s, le altre vanno suonate in ordine. Si suonano **sparando** (un proiettile che passa entro 0,8 m), con
un'**esplosione** o **toccandole** (correndoci contro, calciandole): sparare da lontano va bene, ma prima devi trovarle.
**Passo 5** [FATTO]: **le Campane a schermo**. Campana d'ottone su un telaio di legno; la prossima da suonare brilla
e ha una **colonna di luce** fino al cielo (la vedi da tutta la città); suonata, oscilla e rintocca (ogni campana più
acuta: senti a che punto sei). Riga dell'evento sotto l'ondata ("suona la campana che brilla", poi
"CAMPANA 2 / 3 · 0:42", rossa negli ultimi 10 s) e le campane sulla mappa (Tab).
**Passo 6** [FATTO]: **il saloon e il barista**. Nel saloon ora si entra (piano terra: porta su Main Street, porta sul
retro, una finestra a sud; bancone, scaffali, tavoli; dentro i nemici ti seguono come nell'emporio). Dietro il bancone il
**barista**: un oste infernale con i cornetti tra i capelli impomatati e i baffi a manubrio, che lucida un bicchiere.
"E · ORDINA" apre il pannello del saloon (le fiches al posto del vildenaro); i drink nel passo dopo.
**Passo 7** [FATTO, da tarare]: **i drink** (`src/sim/drinks.ts`). Sul bancone 3 drink pescati a caso (sempre gli
stessi finché non ne bevi uno: niente reroll gratis), **1 fiche** l'uno; tutto perso alla morte.
**Il mazzo sono i patti di `docs/PATTI.md`** (decisione dell'utente, novembre 2026): i 16 dell'utente più 4 proposte
di Claude scelte da lui. Il primo mazzo inventato da Claude (Whiskey del Becchino, Acquavite Fulmine, Rum del Morto,
Latte del Diavolo, Bourbon Infernale) è stato tolto. **Ogni drink ha un livello solo, per ora** [DECISO]: il
meccanismo dei livelli (bere di nuovo = livello dopo) resta nel codice, pronto (`DRINK_INFO` in `drinks.ts`).
Idea per dopo: un drink "maledetto" che il barista ti offre solo dopo un evento fallito.
**Passo 8** [FATTO, da tarare]: **il Pony Express nella simulazione** (`src/sim/ponyExpress.ts`), il secondo evento.
Una scia di **8 anelli**, ognuno a 12–22 m dal precedente; il primo avvia il timer con **10 s**, ogni anello dopo ne
aggiunge **5**, mai più di **15 s** sull'orologio (una partenza veloce non mette da parte un minuto). Gli anelli
stanno 1,2 m sopra i **nodi del grafo dei ghoul**, quindi sono sempre raggiungibili e su qualsiasi livello senza
piazzarli a mano, ma solo sui nodi che raggiungi **tu** (i ghoul si arrampicano fino a 15 m, tu ~3 m coi wall jump:
niente anelli in cima alle pareti del canyon; il campanile sì, c'è lo sfiatatoio). Attraversato = il **segmento**
percorso dal petto nel tick passa entro 1,5 m dal centro (come i proiettili: a velocità alte non si salta un anello).
Lo scheletro ora **sceglie il tipo** a caso tra quelli che il livello può ospitare, **mai lo stesso due volte di
fila**. A schermo per ora solo la riga dell'HUD ("ANELLO 3 / 8 · 0:12"); gli anelli 3D e la mappa nel passo dopo.
**Passo 9** [FATTO]: **il Pony Express a schermo**. Anelli di fuoco (un toro che gira, orientato lungo la scia: lo
attraversi nel verso della corsa), centro a 1,6 m dal pavimento perché il bordo non affondi. **Solo due alla volta**:
il prossimo acceso, con la colonna di luce delle Campane e senza nebbia (lo vedi da tutta la città), e quello dopo in
trasparenza, così sai già dove girare (la "traiettoria" dei giochi di corse). Passato, l'anello esplode in una
fiammata con un "whoosh" e una nota che sale di un gradino della scala pentatonica a ogni anello (all'ultimo una
fanfara). Negli ultimi 3 s l'anello sfarfalla veloce e la riga dell'HUD diventa rossa. Sulla mappa (Tab) il prossimo
anello e una linea tratteggiata verso quello dopo.
**Passo 10** [FATTO, da tarare]: **la Scommessa del Diavolo nella simulazione** (`src/sim/wager.ts`), il terzo evento.
Quando viene estratto compare un **tavolo da gioco nella piazza del pozzo** (centro della città, `wagerTable` del
livello) con la posta già sopra: **una maledizione** tirata a caso. Ci vai e premi **E** (il tasto dello shop,
"E · SCOMMETTI") = scommessa accettata: **l'ondata dopo** la giochi con la maledizione; finita viva, vinci le fiches.
Puoi accettare durante l'ondata dell'evento o nella pausa dopo. **Se non ci vai non succede niente**: all'inizio
dell'ondata dopo il tavolo sparisce, niente premio e **niente penalità** (rifiutare non è perdere: la Mano del baro
non ti fa pagare). È l'unico evento che vive **due ondate**: gestisce da solo i `waveStart`/`waveEnd`. La maledizione
sta sul **giocatore** (`player.curse`, letta con `hasCurse` come `hasDrink`). Maledizioni fatte: **niente medikit**
(non cadono, e quelli a terra non curano) e **una sola arma** (resti con quella che hai in mano a inizio ondata; un'arma
comprata nel frattempo resta nella fondina). A schermo: la scritta "E · SCOMMETTI", la riga dell'HUD, le scritte al
centro e il tavolo sulla mappa (Tab).
**Passo 11** [FATTO, da tarare]: **la Scommessa completa**. Il **tavolo 3D** (`src/render/wagerTable.ts`): panno
verde con l'anello rosso al centro, carte a ventaglio, pile di fiches d'osso, un teschio con la candela, la tua sedia
scostata e, dall'altra parte, il **trono del diavolo** (schienale di velluto rosso e due corna), vuoto. Sopra il tavolo
gira **la posta**: una carta grande col segno della maledizione (croce verde barrata, revolver col "1", clessidra,
occhio rosso), che brilla; luce rossa e **colonna di luce rossa** fino al cielo finché la scommessa aspetta. Accettata:
la carta gira vorticosamente e brucia più forte, mescolata di carte, fiches spinte e **risata del diavolo**. All'inizio
dell'ondata maledetta (o se nessuno ha scommesso) il tavolo **sprofonda nel terreno tra le fiamme**; gong della
maledizione con un dettaglio suo (orologio che corre, cane del revolver, bottiglia rotta, vento). **Le altre due
maledizioni**: **nemici più veloci** (×1,3: non si toccano le velocità, si accelera **il tempo dei nemici**, un passo
d'IA in più ogni ~3 tick, così camminata, salti, cariche e preavvisi accelerano insieme) e **buio** (notte fonda sopra
qualsiasi atmosfera, `DEVIL_NIGHT`: nebbia a 4–24 m, solo le lanterne accese; sulla mappa niente nemici). La Scommessa
vinta dà **2 fiches** (`wagerFiches`: dura due ondate, e una la giochi maledetto).
**Passo 12** [FATTO, da tarare]: **il Cuore di Brace**, il quarto evento (`src/sim/emberHeart.ts`, `src/render/emberHeart.ts`).
Un cristallo di brace **dorme** su una strada a cielo aperto, con la colonna di luce sopra. **Lo tocchi e si sveglia**: il suo
**cerchio di 16 m** si apre (anello di fuoco a trattini che gira a terra + una cortina di fiamme bassa lungo il bordo, che si
vede anche dietro casse e portici), e il cristallo comincia a **vagare per le strade** a 4,5 m/s (tu corri a 6,5): sceglie una
meta a 18–40 m, ci va (solo camminando sul grafo: niente salti né tetti, una zona che salta su un tetto ti lascerebbe indietro),
si ferma 2 s, riparte. **Ogni nemico che uccidi mentre TU sei nel cerchio gli dà le sue anime = il suo peso** nelle ondate
(ghoul 1, toro 5; dove sta il nemico non conta: anche un tiratore su un tetto lontano, se gli spari da dentro): anime e non
uccisioni, così un toro vale di più. Ne vuole **metà del peso dell'ondata** (`emberHeartShare` 0,5: ~8 all'ondata 4, ~19 alla 10).
Il cerchio è una **colonna** (conta solo la distanza a terra: su un tetto dentro il cerchio sei dentro). **Niente orologio:
l'ondata è l'orologio**, e ogni nemico ucciso stando fuori è un'anima persa. Quando esci dal cerchio la riga dell'HUD diventa
rossa ("FUORI DAL CERCHIO: torna dentro!") e la cortina di fiamme pulsa più forte per richiamarti.
(Prima versione: contava la posizione del nemico, così si poteva restare fuori e sparare dentro; cambiata su richiesta dell'utente.)
A schermo: il cristallo **batte come un cuore** (più veloce man mano che si riempie), da ogni uccisione un'**anima di fuoco** vola
nel cristallo su un arco e lui la ingoia con una nota che sale; pieno, **scoppia**; fallito, si spegne e sprofonda. Riga
dell'HUD "ANIME 3 / 9", sulla mappa (Tab) il cerchio intero in scala.
**Passo 13** [FATTO, da tarare]: **lo Sciacallo**, il quinto evento (`src/sim/jackal.ts`, `src/render/enemies/jackals.ts`).
Parte da solo: a inizio ondata un diavoletto rosso con le orecchie da sciacallo e un **sacco di vildenaro** col "$" compare
a 30–55 m da te, su un punto che raggiungi anche tu. Da lontano **ti aspetta e ti prende in giro** (scuote il sacco, ride);
quando arrivi a 22 m **scappa**, e si ferma di nuovo a ridere se ti allontani oltre 32 m. Hai **75 s** (o fino alla fine
dell'ondata, che non lo aspetta: non conta tra i nemici). Più lento di te in strada (6 m/s contro 6,5), ma **colpito
scatta** a 9 m/s per 1,2 s; si arrampica sui muri che scali anche tu (fino a 3,3 m), salta e **prende gli sfiatatoi**: lo
prendi quando si arrampica. **Ogni colpo gli fa perdere 3 monete**, ucciso **scoppia il sacco** (20 monete) e vinci la
fiche; se scappa sparisce in una fiammata col resto del sacco, ma le monete che gli hai fatto cadere restano.
**IA: la mappa di fuga** (il "safety map" di Brogue, `computeFleeField` in `nav.ts`): le distanze del flow field verso di
te × −1,2, più un **premio per l'altezza** (3 m di distanza per ogni metro sopra il suolo: gli piacciono i tetti), poi di
nuovo Dijkstra da tutti i nodi insieme. Così corre verso le vie aperte e i tetti invece che negli angoli, anche passandoti
accanto. Il premio è sull'altezza **dal suolo** e non **sopra di te**: con "sopra di te" quando salivi sul tetto la strada
tornava "lontana" e lui faceva su e giù dallo stesso sfiatatoio. Senza strade migliori resta fermo a guardarti, e se gli
arrivi a 10 m scappa dritto via. Per trovarlo: una **colonna di luce dorata** che svanisce da vicino, la risata e il
tintinnio del sacco a ogni passo (posizionali), la moneta "SCIACALLO" sulla mappa (Tab), la riga dell'HUD ("TI ASPETTA" /
"IN FUGA" e l'orologio). Provato con una simulazione: un inseguitore che segue il grafo a 6,2 m/s lo tiene in media a
14–16 m; in 60 s lui corre ~250 m, si arrampica, prende 3 sfiatatoi e salta 6–8 volte.
**Passo 14** [FATTO, da tarare]: **il Pozzo delle Anime**, il sesto evento (`src/sim/soulWell.ts`, `src/render/soulWell.ts`).
Il pozzo è **quello della piazza** (`soulWell` del livello: niente oggetti nuovi, il pozzo c'era già). Si avvia **andandoci**:
finché dorme ha una spirale di luce verde spettrale nella bocca e la colonna di luce sopra il tettuccio. Sveglio, **ogni nemico
ucciso lascia la sua anima** (da qualunque arma, ovunque): un fantasmino di luce che galleggia a 1,1 m dal pavimento sotto il
punto in cui è morto (un raggio in giù trova il pavimento, come il fuoco santo; quella di un Malocchio scende dal cielo; sopra
un burrone si perde) e **si spegne in 8 s**, lampeggiando negli ultimi 2. **Vale il peso del nemico** (ghoul 1, toro 5), come
le anime del Cuore di Brace. Si prende passandoci attraverso, e **entro 3,5 m vola da sola verso di te** (10 m/s, attraverso i
muri: è un fantasma), così basta passarci vicino correndo. **In mano non si spengono e non si perdono**: valgono solo quando le
butti nel pozzo, cioè **passandogli entro 3,5 m** (si svuotano da sole). Il pozzo ne vuole **il 40% del peso dell'ondata**
(`soulWellShare`: 7 all'ondata 5, 15 alla 10). Niente orologio: l'ondata è l'orologio. Il ciclo è quello della bandiera di
"cattura la bandiera": esci a uccidere, raccogli, torna; restare al pozzo non basta (le anime lontane si spengono), restare fuori
nemmeno. A schermo: le anime coi loro occhi e la bocca, più grandi per i nemici pesanti, una scia di faville; quelle **in mano
girano attorno a te in basso** (le vedi passare in fondo allo schermo); la riga dell'HUD "POZZO 3 / 7 · IN MANO 2", **rossa finché
porti anime**, e allora la colonna di luce torna forte per ritrovare la strada; buttate dentro **volano nella bocca ad arco**, il
pozzo le ingoia con un lampo e una nota che sale con quanto è pieno. Pieno: un **geyser di anime** e il coro dei fantasmi su un
accordo maggiore; fallito, un lungo lamento e il buio. Suoni fatti con le "voci di fantasma" (`ghostVoice`: un seno con un
vibrato lento che entra e svanisce). Sulla mappa (Tab) il pozzo (pulsa finché dorme o finché porti anime) e le anime a terra.
Provato con una simulazione (risveglio, l'anima scende a 1,1 m, la calamita la porta in 11 tick, deposito, si spegne a 8 s, il
toro vale 5, pieno = riuscito, fine ondata = fallito) e con screenshot in Chrome headless senza errori.

**Passo 15** [FATTO, da tarare]: **Spettacolo Cruento**, il settimo evento (`src/sim/sermon.ts`, `src/render/sermon.ts`,
sprite in `src/render/preacherSprite.ts`). Sulla carta era "Il Sermone di Sangue"; **rinominato e con l'obiettivo deciso
dall'utente: raggiungere HIGH NOON**. Un predicatore infernale (cappello piatto a tesa larga, pelle da cadavere, occhi
accesi, collarino bianco con una goccia di sangue, finanziera nera, libro rosso con la croce d'oro) sta su una cassa sul
**sagrato della chiesa**, tra due candelabri (`preacher` del livello). Si avvia **andandoci** (entro 4 m): chiude il libro di
scatto e comincia a predicare, e si apre il suo **cerchio di 22 m** (`sermonRadius`; una colonna come quella del Cuore di
Brace: valgono anche i tetti intorno, a partire da quello della chiesa). **Conta il momento in cui HIGH NOON comincia**: deve
cominciare dentro il cerchio. Uno acceso fuori non conta ("NON TI HA VISTO", torna a leggere offeso), ed entrare già in HIGH
NOON nemmeno: va acceso sotto i suoi occhi. Finito il climax lo Stile riparte da zero e si può riprovare; niente orologio,
**l'ondata è l'orologio**. Perché fa muovere: HIGH NOON si costruisce col movimento e con la varietà, e il cerchio tiene lo
spettacolo davanti a lui mentre l'orda ti segue dentro. A schermo: cerchio di sangue a terra a trattini che corrono più
veloci col rank, e un muro di luce rossa lungo il bordo che **pulsa quando sei fuori**; colonna di luce rossa finché dorme.
**A ogni rank che sali dentro il cerchio** grida "A-MEN!" (più acuto a ogni rank) con le braccia al cielo, un accordo d'organo
e uno **spruzzo di sangue** dalle mani; più sali, più gesticola veloce. **Gloria**: "HAL-LE-LU-JAH" sull'organo (cadenza
Do-Fa-Sol), si solleva dalla cassa grondando sangue e **prende fuoco in estasi**; il cerchio esplode verso fuori. **Fallito**:
sbatte il libro, l'organo scende in un accordo stonato, sprofonda nel fumo e le candele si spengono. Suoni con l'**organo**
(`organChord`: canne sinusoidali a ottave, come i registri) e la **voce del predicatore** (`preacherSyllable`: dente di sega
con **due formanti** che scivolano da una vocale all'altra). Riga dell'HUD "RANK B → HIGH NOON", rossa fuori dal cerchio;
sulla mappa (Tab) una croce rossa e il cerchio in scala. Provato con una simulazione (sveglia, HIGH NOON fuori = `sermonMissed`,
dentro = riuscito con la fiche, fine ondata = fallito) e con screenshot in Chrome headless senza errori né shader compilati
durante il gioco.

**Passo 16** [FATTO, da tarare]: **La Taglia**, l'ottavo evento (`src/sim/bounty.ts`, a schermo `src/render/bounty.ts` e
`src/render/bountyPoster.ts`). A inizio ondata un **manifesto RICERCATO** entra a sinistra dello schermo: foto segnaletica
(lo sprite del nemico ritagliato e stampato "a inchiostro"), un nome western a caso, che nemico è, il modificatore e cosa
vuol dire, la taglia. Dopo **4 s** il ricercato arriva in città (fuori vista, come gli altri, con un fischio da spaghetti
western): un nemico già comparso in quell'ondata (mai il Fabbro), con **5× la salute** (un miniboss: un ghoul all'ondata 5
= 5 colpi, 2 alla testa) e **un modificatore**:
- **Lesto**: il suo **tempo** corre 1,6 volte più veloce (lo stesso trucco della maledizione della Scommessa, per lui solo);
- **Corazzato**: uno **scudo** grande quanto la sua salute para i colpi prima della carne (fanno "tink" e non danno
  punti) e **ricresce** se smetti di colpirlo per 2,5 s: bisogna tenere la pressione;
- **Polveriera**: **ti lancia la dinamite**. Ogni 3 s, se ti vede (3–28 m), accende un candelotto (0,7 s di preavviso:
  bagliore nella mano, fiammifero, miccia che sfrigola, freccia se è fuori schermo) e te lo lancia ad arco **dove
  stai per andare**; il candelotto rimbalza, la miccia brucia 0,6 s dopo l'atterraggio e scoppia (o subito se ti
  tocca): 35 danni al centro, raggio 3,5 m, **solo a te**. Il **ghoul** Polveriera tiene la distanza (gli altri tipi
  combattono già da lontano): se ti vede entro 11 m si ferma e lancia, sotto i 6 m indietreggia (più lento di te: caricarlo
  funziona), sotto i 3 m torna a graffiare. Prima versione [SCARTATA, decisione dell'utente]: esplodeva
  da morta, ferendo anche i nemici intorno; era un regalo al giocatore, non un rafforzamento del nemico.
Sopra la testa una **stella da sceriffo** sempre visibile, anche attraverso i muri, con la gemma del colore del
modificatore; sulla mappa (Tab) una stella d'oro (anche col buio); nell'HUD nome, modificatore e **distanza**.
**Il ricercato non tiene aperta l'ondata** [DECISO]: se la tenesse, l'ondata non finirebbe mai prima di ucciderlo e la
taglia non si potrebbe perdere. Quindi la gara è "uccidilo prima dell'ultimo degli altri": quando ne restano 3 o meno
la riga dell'HUD diventa rossa; finita l'ondata **scappa** (fumo, galoppo e fischio beffardo). **La taglia**: 30 monete
che esplodono dal corpo (300 vildenaro senza Stile, moltiplicate dallo Stile come tutte) più la fiche dell'evento.

**Ordine proposto**: prima lo **scheletro comune** con l'evento più semplice (Campane o Scommessa): comparsa e
annuncio, timer, successo/fallimento, valuta nuova nell'HUD; poi il barista e i drink; poi gli eventi con un'IA
loro (Cuore di Brace, Sciacallo).

---

### Classifica [IN CORSO]
Una mini classifica online tra amici: alla morte si manda nome, punti, ondata e uccisioni; top 10
nel menu (pagina "Classifica") e il piazzamento sulla schermata di morte.
- **Servizio: Cloudflare Worker + D1** (gratuito, non va in pausa): un piccolo endpoint in
  TypeScript (`POST /scores`, `GET /scores`) con un database SQLite. Scelto rispetto a Firebase
  e Supabase perché è un vero mini-backend: la validazione sta sul server, ed è il primo pezzo
  del futuro server autoritativo. Il sito resta statico su GitHub Pages.
- **Il client non è fidato**: chiunque può mandare un punteggio falso dalla console. Tra amici
  va bene; il server farà solo controlli di buon senso (nome pulito, numeri plausibili, un invio
  ogni tanto per IP).
- **Dopo**: verifica col **replay** (seed + `InputCommand` di ogni tick): il server rigioca la
  partita e calcola lui il punteggio. Possibile perché la simulazione è deterministica (serve
  però un seed per partita: ora dopo la morte la partita continua con lo stesso generatore).
- Passi: (1) [FATTO] classifica finta nel `localStorage` dietro `submitScore`/`fetchTop`
  (`src/leaderboard.ts`), nome nel menu, piazzamento alla morte; (2) [FATTO] Worker + D1 (`server/`);
  (3) [FATTO] `fetch` veri al posto dei finti; (4) [FATTO] partite di prova fuori classifica (`fairPlay.ts`), le tue righe evidenziate e il tuo piazzamento anche oltre il 10°, **schermata di fine partita** alla CoD Zombies con statistiche e classifica (`endScreen.ts`, `stats.ts`). **Una riga per nome** (il record; si salvano comunque tutte le partite). **Chi non sceglie un nome ne riceve uno western a caso** ("Randy Coffin", `randomName.ts`), salvato e fisso; il nome si cambia anche **dalla schermata di fine partita**, e la partita appena giocata passa al nome nuovo (ricevuta firmata dal server, `PATCH /scores/:id`). Prossimo, se serve: limite di invii per IP sul server.

### Bersagli d'acciaio [DECISO: tenerli]
I bersagli di prova (piatti d'acciaio su palo, 3 colpi, si rialzano) restano: serviranno per un
futuro **poligono di tiro / tutorial**.

## 6. Armi (bozza)

- **Revolver** — preciso, hitscan. **Fanning** [FATTO, da tarare] col tasto destro: una pressione svuota
  **tutto il tamburo** in raffica (un colpo ogni 0,08 s invece di 0,22), ma ogni proiettile devia a caso
  fino a 5° dalla mira. Tanto danno in un attimo, solo da vicino (ghoul addosso, toro stordito). Dopo
  la raffica 0,3 s di recupero; R durante la raffica aspetta che finisca; cambiare arma la interrompe.
- **Doppietta (canne mozze)** [FATTO] — tasto 2. Due colpi, 12 pallini in una **rosata fissa** (non casuale:
  impari cosa fa) **a ellisse larga e bassa** (10° × 4°; prima un cerchio di 7°, cambiata dopo il playtest di
  novembre 2026 per renderla un'arma ad area: i nemici stanno affiancati a terra, e i pallini che andavano
  sopra e sotto la testa ora prendono i vicini). **Il danno in eccesso attraversa**: appena i pallini di
  un colpo bastano a uccidere un nemico, i successivi gli passano attraverso e colpiscono chi sta dietro
  (a 4 m un ghoul ne prende 9: 4 lo uccidono, gli altri 5 uccidono quello dietro), danno pieno fino a 6 m e poi in calo fino al 25% a 22 m: devastante da vicino, quasi
  inutile lontano. Ricarica da sola quando le canne sono vuote. **A bruciapelo (entro 5 m) i nemici volano
  via** come col calcio, più forte quanto più sei vicino e quanti più pallini vanno a segno.
  **Contraccolpo che non frena mai**: sparare indietro ti dà un piccolo boost in avanti, sparare dove stai
  andando non ti rallenta; in aria, sparare verso il basso ti spinge su (annulla la caduta: shotgun jump),
  sparare in alto non ti schiaccia a terra.
  **Si compra all'armeria** per 800 vildenaro (si parte col solo revolver).
- **Carabina a leva** [FATTO, da tarare] — tasto 3. L'arma **per i nemici lontani e i colpi critici**:
  **100 danni al corpo** (il doppio del revolver; prima 75, alzato dopo il playtest di novembre 2026: al corpo
  uccide ghoul, cani e Malocchi **con un colpo fino all'ondata 19**, quando al revolver ne servono già due),
  **critico ×4** (400: una testa uccide un ghoul a qualsiasi ondata), 8 colpi nel
  serbatoio, un colpo ogni **0,62 s** (il tempo di **azionare la leva**, che è il pezzo forte
  dell'animazione). **Usa gli stessi proiettili del revolver** (.44-40, come Colt e Winchester del 1873:
  la tasca è una sola), così non serve un nuovo tipo di munizione a terra. **Dall'anca non è precisa**
  (fino a 2,5° fuori mira, a caso); **col tasto destro si mira dal mirino (ADS)**: zoom (FOV 75 → 50),
  mouse più lento in proporzione, precisione perfetta, mirino a croce nascosto, meno rinculo. Mirare
  richiede 0,18 s e non si può durante la ricarica. **Ricarica un colpo alla volta** dallo sportello
  laterale (0,3 s per portarla allo sportello + 0,38 s a colpo): un click la interrompe e spari (dopo
  0,12 s). **Si compra all'armeria** per 1200 vildenaro, con 24 proiettili in tasca.
- **Lancia-dinamite** [IN CORSO: passi 1–5a: candelotto, esplosione, arma vera (tasto 4), all'armeria per 1500, il modello in mano] — tasto 4, l'ultima arma per ora.
  Ispirato al lanciagranate di Junkrat ma western: un lanciatore steampunk a tamburo che spara i classici
  **candelotti rossi**. L'arma **ad area e a traiettoria** (le altre tre sono hitscan): vola ad arco con la
  gravità, si tira dietro i muretti, sui tetti, in mezzo all'orda. Decisioni [DECISO, novembre 2026]:
  - **Esplode all'impatto solo contro i nemici**; sul terreno e sui muri **rimbalza**, rotola e scoppia
    allo scadere della miccia (1,2 s dallo sparo): si può tirare di sponda.
  - **Niente danno a se stessi, solo la spinta**: il **dynamite jump** (il rocket jump di Quake) è
    gratis, un'altra tecnica di movimento come lo shotgun jump.
  - **Niente fuoco alternativo** per ora.
  - Munizioni: una **terza tasca** (candelotti), poche e rare. Danno pieno al centro e in calo verso il
    bordo, niente attraverso i muri; i nemici volano via (tori e Fabbro no); il Fabbro prende meno (corazza).
  **Numeri** [FATTO, da tarare]: raggio 4 m (misurato fino al punto più vicino della hitbox), **150 danni al
  centro** e il 40% al bordo (60): un ghoul base muore in tutto il raggio fino all'ondata 9, al centro fino alla
  29; mezzo toro; il Fabbro ne prende la metà. **Dynamite jump**: un candelotto ai piedi ti alza di ~2,8 m da
  fermo, **~7,5 m col salto** (un tetto), nessun danno.
  Piano: 1. candelotto nella simulazione (volo, rimbalzi, rotolamento, miccia) [FATTO] → 2. esplosione
  (danno, spinta, colpo diretto, dynamite jump) [FATTO] → 3. candelotto a schermo e suoni (carta rossa in pixel
  art, **la miccia si accorcia**: leggi quanto manca; sfrigolio, "tonk" sui rimbalzi; esplosione grande con palla di
  fuoco, luce, fumo, scossone e boato) [FATTO] → 4a. arma vera nella simulazione: **tasto 4**, **tamburo da 5**,
  un candelotto ogni **0,6 s**, ricarica del tamburo intero in **1,6 s**, terza tasca (10 all'inizio, massimo 20),
  forma nell'HUD e silhouette nella barra; non si rinforza alla Forgia (per ora) [FATTO] → 4b. **all'armeria per
  1500 vildenaro** (l'arma più cara: carabina 1000, doppietta 600) con 10 candelotti, e il **fascio di dinamite** che
  cade dai nemici (solo se hai il lancia-dinamite, **raro**: peso 1 contro 5/4/3 di proiettili, cartucce e medikit,
  3 candelotti) [FATTO] → 5a. **il modello in mano**, fatto in Blender come le altre armi (`tools/blender/dynamite_launcher.py`):
  **un'arma pesante a due mani** alla lanciagranate (la prima versione con l'impugnatura del revolver sembrava un
  revolver "gonfiato": scartata), tenuta con le braccia della carabina: calcio di noce, grande ponticello ad anello,
  **gabbia girevole d'ottone con cinque candelotti** a vista, canna grossa a bocca svasata, serbatoio d'aria compressa
  di rame dentro l'astina dove sta la mano sinistra, manometro: è l'aria che spara il candelotto (steampunk) [FATTO] → 6. animazioni: **sparo** [FATTO: sobbalzo pesante, arma ribaltata sul fianco, tamburo lanciato
  di una camera dal cricchetto che sbatte con un CLACK, il candelotto sparato sparisce dalla camera], **ricarica** [FATTO: colpo di polso, il tamburo si apre di lato
  per inerzia sul braccetto, candelotti infilati uno alla volta, colpo di polso inverso che lo richiude, giro da ruota
  della fortuna], **cambio arma** [FATTO: entra col tamburo che gira forte, il cricchetto rallenta, si blocca con
  un CLACK prima che l'arma sia pronta] →
  7. premi dello Stile e taratura. Dopo: carte e Forgia.
- **Fuoco alternativo (tasto destro)** [DECISO]: ogni arma può averne uno. Revolver: fanning;
  carabina: mira dal mirino; doppietta: da decidere.
- **Armi melee impugnabili** [DECISO e FATTO]: badile e lazo si impugnano come le armi, sul **tasto 5**.
  **Se ne porta UNA sola**: comprare l'altra la sostituisce; quella vecchia resta all'armeria, e una volta
  comprate tutte e due si **scambiano gratis** dal bancone ("SCAMBIA"). Le carte restano a ciascuna.
  In mano: **sinistro = il loro attacco** (come F), **destro = il loro fuoco alternativo**. **F usa sempre
  un'arma melee**: quella in mano, oppure (con una pistola in mano) l'ultima impugnata o comprata; senza armi
  melee lo stivale. Da F con una pistola in mano l'arma scende e torna su come per il badile.
- **Lazo / rampino** [FATTO: simulazione, modello Blender, mani e corda a schermo, suoni; da fare: carte]:
  si compra all'armeria a **400**. **Sinistro / F**: il cappio parte davanti a **media distanza** (9 m) e prende
  **un** nemico (un cilindro attorno alla mira, più largo di un proiettile): poco danno e lo **strattona verso di
  te** in volo, fino a ~2 m davanti alle canne (combo con la doppietta). I pesanti (toro, Fabbro) non si
  trascinano: la corda li **tiene fermi** un attimo (un toro in carica si ferma). **Destro (tenuto)**:
  **rampino**, il cappio vola dove guardi (30 m) e si aggancia a **qualsiasi superficie** (niente punti di
  aggancio da piazzare) o **a un nemico** (ti tira da lui, come il meat hook di Doom Eternal); finché tieni
  premuto ti tira (accelerazione fino a una velocità massima lungo la corda) e la corda non si allunga mai
  (pendolo); mollando **tieni tutta la velocità** (fionda). Si stacca se arrivi, se la corda si incastra in
  uno spigolo o dopo 3 s. Premio di Stile "AL LAZO" quando si aggancia, uccisione "YEEHAW".
  **Mazzo del lazo** (7 carte) [FATTE, da provare, novembre 2026]:
  - **Rampino lungo**: portata ×1,5 (48 m), avvolgi più forte (accelerazione e velocità massima ×1,3).
  - **Fionda**: mollando la corda in aria la velocità cresce di 9 m/s nella direzione in cui vai.
  - **Laccio doppio**: il cappio prende anche il nemico più vicino al primo (entro 4 m, in vista).
  - **Strattone che schianta**: chi trascini, se sbatte contro un muro o contro un altro nemico mentre vola
    (0,9 s), prende 60 danni, e anche l'altro.
  - **Corda rovente**: chi finisce nel cappio o sotto il rampino prende fuoco (il fuoco di Fiato di drago).
  - **Arrivo di stivale**: agganciato a un nemico, arrivi con un calcio (75 danni, spinta, stordito 1,2 s).
  - **Scia Napalm** (idea dell'utente): mentre la corda ti tira lasci pozze di fuoco sul terreno sotto di te,
    una ogni 2,2 m (le pozze del drink Scia di brace).

---

## 6c. Potenziamenti delle armi [DECISO il sistema, PROPOSTO il dettaglio]

> **[CAMBIATO dicembre 2026] Niente più mazzi casuali: due sentieri fissi per arma.** Le carte pescate a caso non
> si comprava nessuno (quasi tutte moltiplicatori, non verbi nuovi). Ora ogni arma ha **2 sentieri da 3 carte**
> (tier I → II → III) sempre visibili per intero all'armeria; **la prima carta scelta chiude l'altro sentiero**
> fino alla morte. Regole per ogni carta: si sente nei primi 10 secondi, **cambia il verbo dell'arma** (non un
> numero), ogni carta moltiplica la precedente, il tier III si racconta agli amici. Sentieri (**tutte le carte sono scritte**,
> `PATHS` di `src/sim/upgrades.ts`; i numeri sono nella cartella "Shop" del pannello debug):
> - **Revolver**: *Dead Eye* (Mano lesta → **Dead Eye**: la raffica aggancia fino a 8 nemici → Ultimo colpo) ·
>   *Cavaliere* (Colpo da cavaliere → **Ricochet a catena** (4 rimbalzi) → **Angelo della morte**: dopo un wall jump
>   ogni colpo è critico e il tamburo è infinito)
> - **Doppietta**: *Mulo* (Mulo → Doppio botto → **Rampa di piombo**: lo sparo sul pavimento esplode) ·
>   *Spazzaneve* (Calcio di piombo → Spinta di gruppo → **Rosata ardente**: chi muore bruciando esplode)
> - **Carabina**: *Cecchino* (Occhio di falco (+ quickscope) → **Condanna** (5 marchi collegati) → Colpo del boia) ·
>   *Leva* (Leva da pistolero → Perforante (**attraversa anche i muri sottili**) → **Leva lampo**: ogni kill azzera la leva)
> - **Lancia-dinamite**: *Razzo* (Razzo → **Salva** di 3 razzi → **Razzo guidato**) ·
>   *Mina* (Appiccicosa (anche ai nemici) → **Detonatore** → **Reazione a catena**: un candelotto che scoppia fa scoppiare quelli vicini; sostituisce A grappolo)
> - **Badile**: *Cielo* (Pogo → Schianto dal cielo → **Catena aerea**) · *Terra* (Slancio → Spazzata in scivolata → **Onda di slancio**)
> - **Lazo**: *Rampino* (Fionda → Arrivo di stivale → Scia Napalm) · *Cappio* (**Laccio multiplo** (4) → Strattone che schianta → Corda rovente)
>
> Tagliate: Tamburo veloce, Tamburo del becchino, Ricarica in scivolata, Canne lunghe, Bruciapelo fortunato, Volo di piombo,
> Pallini rimbalzanti, Quickscope (assorbita), Due alla volta, Miccia corta, Botte di polvere, Rimbalzo infernale (parcheggiata:
> si esclude con Razzo e Appiccicosa, forse un terzo sentiero), Parata (la fa già il drink Bobby), Rampino lungo. Il
> rimescolamento a pagamento non esiste più. La descrizione che segue è **quella vecchia** (mazzi casuali), buona per
> sapere cosa fa ogni carta.

**Come funziona**
- All'**armeria**, per ogni arma che possiedi c'è "Potenzia". Il bancone mostra **2 carte pescate a caso**
  dal **mazzo di quell'arma**: ne compri una. Il prezzo **sale a ogni livello** dell'arma (come il
  Pack-a-Punch). [DA TARARE: es. 500 / 1000 / 2000; quanti livelli al massimo per arma]
- **Rimescolare costa** (es. 100 vildenaro): il caso diventa una decisione, non una condanna.
- La pescata resta **salvata nello stato** finché non compri o rimescoli: chiudere e riaprire lo shop
  non pesca carte nuove gratis. La pesca usa il generatore col seed (`rng` del `GameState`).
- Ogni carta si prende **una volta sola**; presa, esce dal mazzo. Alcune carte sono **esclusive tra loro**:
  prenderne una toglie l'altra dal mazzo (è lì che sopravvivono i "bivi").
- Si perdono alla morte, come le armi. Tutto deciso dalla **simulazione** (un domani lo fa il server).
- Regole per ogni carta: cambia **come** giochi, non solo quanto sei forte; il danno sale **a salti interi**
  (regola dei breakpoint, §3), mai a percentuali; l'effetto **si vede o si sente**.

**Mazzo del revolver** (7 carte)
- **Tamburo del becchino**: 8 colpi invece di 6; il fanning svuota tutto il tamburo. [FATTA]
- **Mano lesta**: fanning più stretto e veloce; ogni uccisione durante la raffica aggiunge un colpo alla raffica (gratis). [FATTA]
- **Ricochet**: dopo un headshot (o un critico) il colpo rimbalza sul corpo del nemico più vicino (entro 12 m, in vista, danno 50, un rimbalzo solo). [FATTA]
- **Ricarica in scivolata**: scivolare rimette un colpo nel tamburo ogni 0,3 s. [FATTA]
- **Ultimo colpo**: l'ultimo proiettile del tamburo esplode (raggio 3 m, 100 danni = due colpi al corpo, non attraverso i muri). [FATTA]
- **Tamburo veloce**: ricarica più rapida di un terzo. [FATTA]
- **Colpo da cavaliere**: il primo colpo dopo un wall jump è un critico garantito (finché non tocchi terra). [FATTA]

**Mazzo della doppietta** (9 carte) [FATTO]
- **Canne lunghe**: rosata stretta (×0,6), danno pieno fino a 8 m (oggi 6).
- **Fiato di drago**: pallini incendiari, il nemico brucia per 2 s (10 danni ogni 0,5 s). Come carta **senza
  il malus** "meno spinta" che aveva come bivio [DECISO].
- **Mulo**: contraccolpo doppio, shotgun jump enorme. **Esclusiva con Calcio di piombo.**
- **Calcio di piombo**: nessun contraccolpo, spinta doppia sui nemici; chi sbatte contro un muro entro 0,8 s prende 50 danni.
- **Bruciapelo fortunato**: uccidere a bruciapelo (entro 5 m) rimette la cartuccia.
- **Doppio botto**: con due cartucce in canna il primo sparo fa partire le due canne insieme (due rosate, doppio contraccolpo).
- **Volo di piombo**: lo shotgun jump (sparo verso il basso in aria) non consuma la cartuccia se uccidi qualcuno prima di
  toccare terra (torna nella canna, o in tasca se la canna è piena).
- **Pallini rimbalzanti**: i pallini che toccano il pavimento rimbalzano una volta (il calo col danno conta tutto il percorso).
- **Spinta di gruppo**: la spinta a bruciapelo lancia anche chi sta entro 2,5 m dietro al primo nemico (al 70%).

**Mazzo della carabina** (7 carte) [FATTO]
- **Duellante**: dopo 1,5 s senza sparare il colpo successivo fa danno doppio (200 al corpo, 800 critico: al corpo uccide un ghoul a qualsiasi ondata),
  con un "tic" quando è pronto.
- **Leva da pistolero**: niente imprecisione dall'anca (in aria e a terra) e leva più veloce (0,62 → 0,43 s;
  animazione e suoni seguono). Mirare serve ancora per lo zoom e per Occhio di falco.
- **Perforante**: il colpo attraversa tutti i nemici in fila (danno pieno a ognuno).
- **Occhio di falco** (era "Cannocchiale"): mirando fino in fondo il critico vale ×6 invece di ×4. [CAMBIATA,
  novembre 2026] Prima dava anche uno zoom più forte: ora lo zoom forte lo dà l'ottica della Forgia (§6d).
- **Quickscope**: un colpo entro 0,2 s dall'inizio della mira è un critico garantito.
- **Marchio**: il colpo marca il nemico (un sigillo rosso sopra la testa), il colpo successivo su di lui fa danno
  doppio e toglie il marchio.
- **Due alla volta**: la ricarica infila due colpi per volta.

**Tutti i mazzi sono completi** (7 + 9 + 7 = 23 carte). Prossimo: giocarci e tarare; poi rimescolamento ed
eventi/patti.

Scartate: Proiettili d'argento, Rimbalzo (carabina), Colpo di grazia, Polso fermo, Mozzata corta,
Leva in corsa, Sangue freddo, Ottone caldo.

---

## 6d. La Forgia: il rinforzo delle armi [DECISO l'impianto, novembre 2026]

Il playtest ha mostrato che nessuno compra le carte (cambiano *come* giochi, non *quanto* sopravvivi)
e che all'ondata 10 i nemici raddoppiano la salute senza che il giocatore possa fare altrettanto.
Il rinforzo è lo strato di **potere puro**, alla Pack-a-Punch, ma **guadagnato** e non solo comprato.

**Il ritmo** [DECISO]: un **nemico speciale** compare **dentro** le ondate **9, 19, 29…**, quella subito
prima di ogni gradino di salute (`healthForWave`: ×2 alla 10, ×3 alla 20…). Ucciderlo ti dà il modo di
salire di livello proprio quando salgono i nemici. Chi non lo uccide resta indietro.

**Il nemico speciale** [DECISO lo stile, PROPOSTO il dettaglio]: ispirato al Panzer Soldat di CoD Zombies,
cioè **resistente e con attacchi diversi** dagli altri nemici, ma nostro e a tema. Alla morte lascia il
**Ferro Dannato**, che finisce nell'**inventario** (non si perde a terra).

**Stato** [FATTO: passi 1 e 2]: il Ferro Dannato nell'inventario (contatore nell'HUD sotto il vildenaro,
nascosto quando non ne hai; lo lascia il Fabbro Dannato, o il pannello di debug) e il **livello di forgia** di ogni
arma (danno ×2 al livello 1). La Forgia è la **tettoia del fabbro** a ovest (vicino al serbatoio): E vicino
all'incudine apre lo stesso pannello dello shop con le tre armi; 1 Ferro, doppio click, tre martellate e
vapore. Segnaposto: una lanterna sul focolare al posto del fuoco vero, niente cambio di modello delle armi.
Prossimo: il nemico speciale (passo 3).

**Il Fabbro Dannato** [FATTO: passo 3, due attacchi e sprite]: il fabbro dell'inferno. **Aspetto** [DECISO]:
non un cyborg di latta ma un **energumeno grottesco** col ferro conficcato nella carne: ingobbito, testa
piccola affondata tra spalle enormi, braccia da gorilla, pancione sul grembiule di cuoio, pelle grigio-rosa
piena di cicatrici e punti, una placca rivettata sulla spalla (pelle infiammata intorno ai rivetti), una
museruola di ferro sulla bocca, un occhio inchiodato sotto una piastra e l'altro che arde, la catena avvolta
al braccio. Tre viste come toro e cane. Lento (2,8 m/s), un martello enorme. **Punto debole: la testa**, il resto è "corazza"
(1200 di salute all'ondata 9: 24 colpi di revolver al corpo, 8 in testa; 3 teste con la carabina).
Non si fa spingere da calcio, doppietta e cariche dei tori. Compare **a metà** delle ondate 9, 19, 29
(quando metà del budget è uscita), **fuori dal budget**, annunciato da una scritta e da tre colpi d'incudine.
Lascia **sempre** il Ferro Dannato (un lingotto incandescente a terra, dura 90 s) più 10 monete.
**Un Fabbro in più a ogni ondata del Fabbro** [DECISO e FATTO, novembre 2026]: 1 alla 9, 2 alla 19, 3 alla 29…
(`smithExtraPerWave`), a un intervallo di spawn l'uno dall'altro, ognuno dal suo punto di spawn; una sola scritta
("2 FABBRI DANNATI"), l'incudine per ognuno. **E ogni rinforzo alla Forgia costa un Ferro in più** (1, 2, 3, 4:
`forgeIronCost` + `forgeIronCostStep` × armi già rinforzate, su qualsiasi arma): il Ferro arriva come 1, 2, 3, 4,
quindi chi uccide tutti i Fabbri rinforza **un'arma per ogni ondata del Fabbro** (totali 1, 3, 6, 10).
**Le ondate del Fabbro hanno l'Eclisse di fuoco** [FATTO, novembre 2026]: all'inizio dell'ondata una luna nera
scivola davanti al sole in 6 s, resta una corona di fiamme, il cielo si fa scuro con l'orizzonte che brucia e
cadono braci; a ondata finita la luna se ne va (`src/render/eclipse.ts`, preset `FIRE_ECLIPSE`). Annuncia l'ondata
speciale prima ancora che il Fabbro compaia. **High Midnight resta libero per un altro boss.**
- **Martellata** (l'unico attacco per ora): entro 9 m si ferma e **alza il martello** (0,9 s: trema e si
  scalda, freccia arancio se è fuori schermo), poi lo schianta a terra davanti a sé e parte un'**onda
  d'urto ad anello** che si allarga sul terreno (12 m/s, fino a 13 m): chi è a terra quando passa prende
  35 e viene sbalzato. **Si schiva saltando**: da lontano vedi l'anello arrivare, da vicino devi essere in
  aria quando il martello scende (provato con un giocatore simulato). Sul suo terreno soltanto: dal tetto
  non ti prende. Dopo la martellata resta **1,1 s col martello piantato**: è il momento per la testa.
- **Catena con l'uncino** [FATTO, da tarare]: la risposta a chi tiene le distanze (e a chi si rifugia sui
  tetti). Oltre la portata del martello (9–22 m), se ti vede, **fa roteare la catena** (0,7 s, il preavviso)
  e lancia un uncino rovente a 30 m/s **verso dove sarai, ma solo in parte** (anticipo 0,5): uno **scatto
  laterale** al lancio lo fa mancare, un **muro** lo ferma (provato col giocatore simulato: fermo a 15 m
  vieni preso, scartando di lato no). Se ti prende: 10 danni e **ti tira verso di sé** (13 m/s, anche giù dai
  tetti) finché sei a 3 m, per al massimo 1,5 s, o finché un muro non spezza la catena. Appena ti ha tirato
  vicino **può martellare subito**: la combo uncino → salto.
- [DA FARE] Il fiato della fornace (forse), l'anello che si ferma contro i muri (ora li attraversa).

**La Forgia** [DECISO]: un **posto fisso nuovo** sulla mappa. Porti il Ferro Dannato (più vildenaro?),
scegli un'arma, e l'arma si **trasforma**:
- **Revolver → akimbo** (due revolver). [FATTO, da provare] Due tamburi (12 colpi, carte comprese: 16 con
  Tamburo del becchino), le pistole **sparano alternate** destra/sinistra, un colpo ogni 0,24 s invece di
  0,32 (ogni pistola ogni 0,48). Il fanning le svuota tutte e due. La seconda pistola è la prima **specchiata**
  (niente modelli nuovi). **Ricarica da pistolero**: le due pistole fanno tre giri attorno al dito (la sinistra
  un attimo dopo) e tornano in mano cariche, 1,3 s: non è una vera ricarica, ma è più bella.
- **Doppietta → fucile a pompa**. [IN CORSO: meccanica fatta; in mano con la pompata (astina che scorre col braccio sinistro, cartuccia espulsa, "ch-CHK"); ricarica fatta: **dal tubo, da sotto**, arma lanciata in alto con la pancia verso di te, ogni cartuccia spinta su con uno schiaffo (l'arma sobbalza), pompata completa "ch-CHK" alla fine. [SCARTATO] Caricare dalla finestra di espulsione sul fianco: la mano, posata a coppa sotto l'astina, o affondava le dita nell'arma o, tenuta a distanza, restava enorme in mezzo allo schermo (quel fianco guarda la camera); la ricarica finisce con 0,15 s di chiusura (`pumpReloadClose`) prima di poter sparare, anche se la interrompi con un click] Una canna, **6 cartucce** nel serbatoio
  tubolare, **una pompata tra un colpo e l'altro** (0,55 s: la doppietta spara due colpi quasi insieme e poi
  ricarica tutto, la pompa ha un ritmo costante), **ricarica una cartuccia alla volta** come la carabina
  (interrompibile con un click). **Doppio botto**: sul primo colpo a serbatoio pieno partono due cartucce
  insieme. Modello: "Shotgun" di Quaternius (CC0).
- **Carabina → ottica** (cannocchiale montato). [FATTO, da provare] Un cannocchiale d'acciaio brunito con
  gli anelli d'ottone sopra il castello; mirando l'occhio va sull'asse del tubo e, **a mira completa, l'arma
  sparisce e vedi dentro il cannocchiale** (nero intorno, finestra rotonda, reticolo a pali, un punto
  rovente al centro), con uno **zoom forte** (FOV 24 invece di 50, il mouse rallenta in proporzione). La
  carta Cannocchiale perde lo zoom e diventa **Occhio di falco** (solo il critico ×6).
  [SCARTATO] La mira "picture-in-picture" dei CoD moderni (l'arma resta in mano, solo dentro la lente il
  mondo è ingrandito, con una seconda camera renderizzata in una texture): bella da vedere ma illeggibile.
  La lente era piccola (~120 pixel su 270) e mostrava solo 7° di mondo (3,7 m di larghezza a 30 m): in un
  gioco dove ci si muove sempre, un bersaglio esce dalla lente in due passi. Tornati alla vista nera.
- **Carabina → Tesla** [FATTO, da provare, novembre 2026] Oltre all'ottica, **bobine di rame** attorno alla
  canna: anelli separati tenuti da due binari, che alla bocca diventano due **elettrodi a forcella** tra cui salta
  la scintilla; a ogni sparo gli anelli si accendono uno dopo l'altro verso la bocca. [SCARTATA] Una bobina
  unica, piena, con un anello in punta: la sagoma ricordava tutt'altro. E **proiettili
  elettrici**: un colpo che prende un nemico fa saltare una **scossa** al nemico più vicino in vista (entro 7 m),
  poi al prossimo, fino a 4 salti. Ogni scossa fa una parte del danno del colpo (30%, poi ×0,75 a salto) e
  **stordisce** per 0,8 s (anche il primo colpito; il Fabbro no). Una "Wunderwaffe" **depotenziata** apposta:
  pochi salti, portata corta, danno che cala, una sola catena per colpo anche con Perforante, niente scossa
  se il colpo va a vuoto. Numeri `tesla*` in `config.ts`.
Oltre al cambio di modello, un **aumento di danno netto** che segue i gradini (regola dei breakpoint, §3).

- **Lancia-dinamite → Acqua santa** [FATTO, da provare, novembre 2026] Il doppio del danno, e i
  candelotti **bagnati nell'acqua santa**: dove scoppiano l'acqua cade sul pavimento e resta una **pozza di fuoco
  blu** (5 s, 2,6 m di raggio). Ogni nemico che ci passa **prende fuoco** (15 danni ogni 0,5 s, finché ci sta e
  1,5 s dopo); **il giocatore no**: è santo, brucia solo i dannati. Il Malocchio vola sopra le pozze. Nega lo spazio:
  un vicolo in fiamme è un muro per l'orda. A schermo [FATTO]: pozza blu col bordo frastagliato, lingue di fuoco
  azzurre, luce blu, suono continuo; nemici che bruciano di blu con un sibilo; esplosione col nucleo azzurro.
  I candelotti benedetti [FATTO]: carta avorio con nastri blu e croce blu, miccia che brucia azzurra, in volo, nel
  tamburo dell'arma (con un leggero bagliore) e nell'HUD munizioni.
**Le carte del lancia-dinamite** [FATTO, da provare, novembre 2026]: **Miccia corta** (la miccia dura metà),
**Botte di polvere** (raggio +40%), **Rimbalzo infernale** (+25% di danno a ogni rimbalzo, fino a quattro),
**Appiccicosa** (si incolla al primo muro o pavimento), **Razzo** (vola dritto e più veloce per mezzo secondo,
dynamite jump una volta e mezza più forte, **esplode al primo contatto, anche col terreno**), **A grappolo**
(l'esplosione lancia tre mini-candelotti intorno, che scoppiano uno dopo l'altro: 40% del danno, raggio 2,2 m) [FATTE]. Esclusive: Appiccicosa ↔ Rimbalzo infernale, Razzo ↔ Appiccicosa e Rimbalzo infernale (il razzo non si
incolla e non rimbalza). Scartate: Tamburo da sei e Detonatore.
**Livelli successivi** [DA DECIDERE]: come il doppio Pack-a-Punch di CoD, forse **proiettili con abilità
speciali** (fuoco, rimbalzo, esplosivi…).

[DA DECIDERE]
- (La meccanica delle tre trasformazioni è decisa, vedi sopra.)
- Le carte restano valide sull'arma trasformata?
- Prezzo in vildenaro oltre al Ferro, e cosa succede col Ferro se hai già rinforzato tutto.

---

## 6b. HUD [FATTO]
- **Stile "sangue e cenere"**: niente cornici né targhe (risultavano comiche), elementi appoggiati
  sullo schermo come in Prodeus, colori presi dalla scena (rosso sangue secco, ottone opaco, cenere),
  leggibili grazie a una macchia scura sfumata negli angoli e a ombre sfocate, non a contorni da fumetto.
- **Basso a sinistra**: numero della salute (pulsa come un battito quando è bassa) e barra con la
  fascia "fantasma" del colpo subito. [FATTO]
- **In alto**: a sinistra l'**ondata** (numero rosso, come il conteggio dei round di CoD Zombies),
  a destra **punti e uccisioni**. [FATTO]
- **Basso a destra**: munizioni, colpi disegnati con forma diversa per arma + riserva. [FATTO]
- **Attacco in arrivo da fuori schermo**: freccia arancio lampeggiante intorno al mirino dalla parte
  del nemico durante i preavvisi (balzo del ghoul, carica del Malocchio, carica del cane, mira e carica
  del toro). Sparisce appena il nemico è sullo schermo. [FATTO]
- **Al centro**: scritte delle ondate (titolo rosso sangue con animazione a timbro, riga color cenere),
  HIGH NOON color ferro rovente, conto alla rovescia; **morte**: sipario scuro con le statistiche
  e un rintocco funebre, che nasconde il ritorno all'ondata 1. [FATTO]
- **Vita bassa** (sotto il 35%): stile CoD, sangue scuro che entra dai bordi, immagine che perde colore,
  battito del cuore (visivo e sonoro) sempre più veloce. [FATTO]
- **Colpo subito**: deve sentirsi e deve dire **da dove** arriva: arco rosso intorno al mirino che punta
  verso il colpo (anche mentre ti giri), la testa spinta via dal colpo (molla smorzata), lampo rosso. [FATTO]
- **Mappa (tieni premuto Tab)**: la cittadina vista dall'alto con il nord in alto, edifici più chiari
  quanto più sono alti; nemici come puntini rossi, tu come freccia, shop (piletta di monete + nome) e
  sfiatatoi. Serve soprattutto a fine ondata per trovare l'ultimo nemico: con 3 o meno rimasti ogni
  puntino manda un "ping" radar. Il gioco non si ferma mentre la guardi. [FATTO]
  [DA DECIDERE] mostrare se un nemico è sopra o sotto di te (tetti); minimappa sempre visibile in un angolo?

## 7. Ordine di sviluppo

1. **Mappa in greybox** — la cittadina fatta di box, per provare percorsi e verticalità col movimento attuale.
2. **Revolver** — viewmodel segnaposto, sparo hitscan, feedback.
3. **Due nemici prototipo**: avvoltoio (volante) e ghoul che salta (grafo di navigazione).
4. **Loop minimo**: ondate, anime, salute dalle uccisioni, meter dello stile.
5. Altri nemici, potenziamenti, lazo, boss.

### Prossimi passi [PROPOSTO, novembre 2026]
1. **Stile**: punti e catena nella simulazione (numeri nella riga di debug). [FATTO]
2. Barra e rank dello stile nell'HUD. [FATTO, col timer della catena]
3. Fonti dal movimento (velocità, tempo in aria, wall jump) + premio calante per le azioni ripetute.
4. **Climax HIGH NOON** (5 s di caricatore infinito). [FATTO: meccanica, tinta, suoni, fine]
5. **Vildenaro**: monete lasciate dai nemici + contatore nell'HUD; lo Stile moltiplica punti e vildenaro.
   [FATTO: monete, contatore, moltiplicatore]
6. **Shop**: venditore (sprite), tasto E, menu che non mette in pausa, primo acquisto: la doppietta.
   [FATTO: armeria, venditore, tasto E e menu, acquisto della doppietta]
7. **Potenziamenti delle armi** all'armeria (mazzi di carte, §6c), poi **eventi e patti**.
8. Lazo / rampino.

---

## 8. Domande aperte

- Struttura definitiva della partita (ondate vs run a tempo) e cosa succede tra le ondate.
- Nomi definitivi dei rank di stile.
- Morte: si ricomincia da capo (niente progressione persistente per la v1, vedi §5).
- Elenco dei patti (i drink del barista). Gli eventi: vedi §5, "Elenco degli eventi".
- Multiplayer co-op alle orde (in futuro): come si condivide lo stile?

---

## 9. Prestazioni: regole e ottimizzazioni rimandate

**Regola: prima misura, poi ottimizza.** Le ottimizzazioni complicano il codice: si fanno solo
quando una misura (l'indicatore in basso a sinistra: fps, ms di simulazione e di disegno,
draw call) mostra che servono, e solo nel punto che costa. Eccezione: le scelte corrette per
costruzione che non complicano nulla (es. il limite di voci per i versi dei nemici).

### Misure (simulazione, novembre 2026)
| Ghoul | Costo per tick | Quota di un fotogramma a 60 fps |
|---|---|---|
| 100 | 0,24 ms | 1,4% |
| 200 | 0,8 ms | 5% |
| 400 | 2,6 ms | 16% |
| 800 | 10,4 ms | 63% |

### Misure del disegno (novembre 2026, `src/render/perfMeter.ts`)
Inizio partita sulla cittadina, ondata 10: **~820 draw call per fotogramma con solo ~33k triangoli**
(troppi oggetti piccoli, non troppa geometria). Delle ~430 mesh visibili, **~330 sono i props**
(lanterne 136, torce 84, insegne 36, barili 36, forgia e incudine 34, sfiatatoi 8), quasi tutte
proiettano ombra: ognuna è disegnata **due volte** (shadow map + scena) → ~650 draw call solo di props.
Nel Chrome dell'utente, ondata 26: frame 10 ms, sim ~0, scena 0,6, **draw 4,4 ms (CPU)**, GPU 3,6 ms,
624 draw call: il costo più grande era la CPU che manda le draw call. **Batching dei props FATTO**
(`src/render/props/batch.ts`): 285 mesh → 14, draw call da ~820 a ~230 a inizio partita.

### Ottimizzazioni pronte all'uso (quando servono)
| Ottimizzazione | Quando farla | Cosa risolve |
|---|---|---|
| **Static batching**: unire tutte le mesh statiche del livello e dei props in poche mesh (una per materiale) | **livello: FATTO** (`createLevelMeshes` in `src/render/materials.ts`: da ~330 mesh a una per texture; su Main Street da 920 a 588 draw call per fotogramma). **props: FATTO** (`src/render/props/batch.ts`: 285 mesh → 14, da ~820 a ~230 draw call) | costo per-oggetto della geometria che non si muove mai |
| **Instancing degli sprite** (un'unica draw call per tutti i ghoul) | draw call > ~300 o fps che calano con molti nemici | costo per-oggetto del disegno (oggi 2 draw call per ghoul: corpo + ombra) |
| **Griglia spaziale** per la separazione | > ~200 nemici insieme | costo O(N²) della separazione (ogni ghoul controlla tutti gli altri) |
| **Ombre "a macchia"** per i nemici lontani | se le ombre pesano (molti nemici visibili) | ogni nemico viene disegnato 2 volte (scena + shadow map) |
| **IA a frequenza ridotta** per i nemici lontani | > ~300 nemici | ricalcoli inutili per chi è lontano |
| **Interest management** di rete | multiplayer | banda: mandare a ogni client solo i nemici vicini |
