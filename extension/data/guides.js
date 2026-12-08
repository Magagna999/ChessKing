// Guide brevi per le aperture principali: idea, piano, cosa evitare. Chiave = famiglia del database Lichess.
// Scritte per ChessKing (italiano e inglese; le altre lingue mostrano l'inglese).
export const GUIDES = {
  "Italian Game": {
    it: ["Il Bianco punta l'alfiere su c4 contro f7 e prepara il centro con c3 e d4. Gioco sviluppato e naturale, adatto a chi comincia.", "Sviluppa i pezzi, arrocca presto e gioca c3 + d4 per prendere il centro. Con d3 e Nbd2 si ottiene invece un gioco lento e solido (Giuoco Pianissimo).", "Non attaccare f7 troppo presto con pezzi non sviluppati: il Nero risponde con ...d5 e ...Nxe4. Attenzione a ...Ng4, che minaccia f2."],
    en: ["White aims the bishop at f7 from c4 and prepares the centre with c3 and d4. Natural, developing play, good for beginners.", "Develop, castle early and play c3 + d4 to take the centre. With d3 and Nbd2 you get a slower, solid set-up (Giuoco Pianissimo).", "Do not hit f7 too early with undeveloped pieces: Black answers with ...d5 and ...Nxe4. Watch for ...Ng4 against f2."],
  },
  "Ruy Lopez": {
    it: ["Il Bianco mette pressione sul cavallo c6, che difende e5. È l'apertura classica con più teoria: ricca di piani strategici.", "Arrocca, gioca c3 e d4 e mantieni la pressione sul centro. Spesso il Bianco ha un piccolo vantaggio di spazio e il Nero un gioco solido ma passivo.", "Dopo ...a6 non perdere tempo: decidi se tenere l'alfiere (Ba4) o cambiarlo. Prendere su c6 troppo presto di solito concede la coppia degli alfieri."],
    en: ["White pressures the c6 knight, which defends e5. The classic opening with the most theory and rich strategic plans.", "Castle, play c3 and d4 and keep pressure on the centre. White often has a small space advantage, Black a solid but passive game.", "After ...a6 do not lose time: decide whether to keep the bishop (Ba4) or trade. Taking on c6 too early usually gives up the bishop pair."],
  },
  "Scotch Game": {
    it: ["Il Bianco apre subito il centro con d4 per ottenere spazio e sviluppo rapido.", "Dopo la presa su d4 sviluppa con Nc3 o Bc4 e punta al gioco aperto con i pezzi attivi.", "Con Qh5 o mosse di donna precoci si perde tempo. Evita di aprire il gioco se il Nero è più sviluppato."],
    en: ["White opens the centre at once with d4 to gain space and fast development.", "After the capture on d4 develop with Nc3 or Bc4 and aim for open play with active pieces.", "Early queen moves like Qh5 lose time. Avoid opening the game when Black is ahead in development."],
  },
  "Sicilian Defense": {
    it: ["Il Nero risponde a 1.e4 con ...c5: lotta per il centro in modo asimmetrico e cerca il contrattacco. La difesa più ambiziosa contro 1.e4.", "Il Bianco cerca l'attacco sul re, spesso con d4 e Nxd4. Il Nero gioca sull'ala di donna (colonna c) e sulle debolezze del Bianco. Le partite sono tese e spesso decise da tattica.", "Richiede teoria: in varianti come la Najdorf una mossa sbagliata si punisce subito. Per chi comincia, scegli una sola variante e impara le sue idee."],
    en: ["Black answers 1.e4 with ...c5: an unbalanced fight for the centre aiming for counterplay. The most ambitious defence to 1.e4.", "White often attacks the king after d4 and Nxd4. Black plays on the queenside (c-file) and against White's weaknesses. Games are sharp and tactical.", "It needs theory: in lines like the Najdorf one wrong move is punished quickly. Choose a single variation and learn its ideas."],
  },
  "French Defense": {
    it: ["Il Nero costruisce una catena di pedoni con ...e6 e ...d5 e contrattacca il centro bianco. Solida ma l'alfiere di c8 può restare chiuso.", "Colpisci la base della catena con ...c5 e ...f6. Il Bianco spesso avanza con e5 per prendere spazio e attaccare sul lato di re.", "L'alfiere di c8 è il pezzo problematico: pensa a come attivarlo. Evita di restare passivo senza ...c5."],
    en: ["Black builds a pawn chain with ...e6 and ...d5 and counters White's centre. Solid, but the c8 bishop can stay shut in.", "Attack the base of the chain with ...c5 and ...f6. White often pushes e5 to gain space and attack on the kingside.", "The c8 bishop is the problem piece: plan how to activate it. Avoid staying passive without ...c5."],
  },
  "Caro-Kann Defense": {
    it: ["Il Nero gioca ...c6 e ...d5: centro solido e struttura sana, senza lasciare l'alfiere di c8 chiuso come nella Francese.", "Dopo lo scambio in d5 attiva l'alfiere di c8 prima di giocare ...e6 (per esempio ...Bf5). Poi sviluppa con calma e punta a un finale sano.", "Il gioco può risultare un po' passivo: cerca contromosse come ...c5 al momento giusto. Non chiudere l'alfiere fuori dalla catena."],
    en: ["Black plays ...c6 and ...d5: a solid centre and healthy structure, without locking in the c8 bishop as in the French.", "After the exchange on d5 activate the c8 bishop before playing ...e6 (for example ...Bf5). Then develop calmly and aim for a sound endgame.", "Play can be a bit passive: look for counter-breaks like ...c5 at the right time. Do not lock the bishop behind the pawn chain."],
  },
  "Scandinavian Defense": {
    it: ["Il Nero sfida subito e4 con ...d5. Poca teoria da imparare e idee chiare.", "Dopo exd5 Qxd5 la donna esce presto: sviluppala con ...Qa5 o ...Qd6 e dopo Nc3 evita di perdere tempo inutile.", "La donna nera è esposta ai tempi guadagnati con Nc3: non lasciarla a ripetere mosse. Sviluppa i pezzi minori prima di attaccare."],
    en: ["Black challenges e4 at once with ...d5. Little theory to learn and clear ideas.", "After exd5 Qxd5 the queen comes out early: retreat it to a5 or d6 and avoid wasting time after Nc3.", "The black queen is exposed to tempo-gaining moves like Nc3: do not let it move twice for nothing. Develop minor pieces before attacking."],
  },
  "Queen's Gambit": {
    it: ["Il Bianco offre un pedone (c4) per deviare il pedone d nero e controllare il centro. In realtà il pedone si riprende quasi sempre: non è un vero gambetto.", "Se il Nero accetta (...dxc4), riprendi il pedone con e3 e Bxc4 e sviluppa. Se rifiuta (...e6), gioca Nc3, Nf3 e cerca spazio nel centro.", "Non correre a riprendere c4 con pezzi non sviluppati: prima sviluppa. Occhio a ...c5, che mette sotto pressione il centro bianco."],
    en: ["White offers a pawn (c4) to deflect Black's d-pawn and control the centre. In practice White almost always regains it: it is not a true gambit.", "If Black accepts (...dxc4), regain the pawn with e3 and Bxc4 and develop. If declined (...e6), play Nc3, Nf3 and seek central space.", "Do not rush to win back c4 with undeveloped pieces: develop first. Watch ...c5, which pressures White's centre."],
  },
  "Slav Defense": {
    it: ["Il Nero difende d5 con ...c6 e tiene aperta la diagonale dell'alfiere di c8. Struttura solida e piani chiari.", "Sviluppa l'alfiere di c8 fuori dalla catena (...Bf5 o ...Bg4) prima di giocare ...e6. Poi cambia i pezzi e punta al finale.", "Se giochi subito ...e6 chiudi l'alfiere come nella Semi-Slava. Controlla che il Bianco non prenda il centro con e4."],
    en: ["Black defends d5 with ...c6 and keeps the c8 bishop's diagonal open. Solid structure and clear plans.", "Develop the c8 bishop outside the chain (...Bf5 or ...Bg4) before playing ...e6. Then trade pieces and aim for the endgame.", "Playing ...e6 too soon shuts the bishop in, like in the Semi-Slav. Make sure White does not take the centre with e4."],
  },
  "King's Indian Defense": {
    it: ["Il Nero lascia il centro al Bianco, fianchetta l'alfiere di re e poi lo attacca. Difesa dinamica con contrattacco sul re.", "Dopo ...e5 e ...Nbd7 prepara ...f5 e attacca sul lato di re. Il Bianco di solito spinge sull'ala di donna (c5).", "Se il Bianco chiude il centro, devi essere veloce con ...f5 o ...c5. Non attaccare senza aver sviluppato i pezzi."],
    en: ["Black lets White take the centre, fianchettoes the king's bishop and then attacks. A dynamic defence with kingside counterplay.", "After ...e5 and ...Nbd7 prepare ...f5 and attack the kingside. White usually pushes on the queenside (c5).", "If White closes the centre you must be quick with ...f5 or ...c5. Do not attack before developing your pieces."],
  },
  "Nimzo-Indian Defense": {
    it: ["Il Nero inchioda il cavallo c3 con ...Bb4 e lotta per e4. Difesa flessibile e rispettata a ogni livello.", "Spesso si cede la coppia degli alfieri per rovinare la struttura del Bianco (pedoni doppiati su c). Punta al controllo di e4.", "Dopo Bxc3 il Bianco ha la coppia degli alfieri: tieni il gioco chiuso e non aprirlo troppo presto."],
    en: ["Black pins the c3 knight with ...Bb4 and fights for e4. A flexible defence respected at every level.", "Often you give up the bishop pair to damage White's structure (doubled c-pawns). Aim to control e4.", "After Bxc3 White has the bishop pair: keep the position closed and do not open it too soon."],
  },
  "Grünfeld Defense": {
    it: ["Il Nero attacca il centro bianco con ...d5 e ...Nxd5 invece di occuparlo. Difesa ipermoderna molto dinamica.", "Dopo che il Bianco costruisce un grande centro, ricorri a ...c5 e all'alfiere in g7 per attaccarlo.", "Teoria molto precisa: una mossa imprecisa può fare perdere. Per chi comincia è difficile da gestire."],
    en: ["Black attacks White's centre with ...d5 and ...Nxd5 instead of occupying it. A very dynamic hypermodern defence.", "After White builds a big centre, use ...c5 and the g7 bishop to attack it.", "Very precise theory: an inaccurate move can lose. Hard to handle for beginners."],
  },
  "London System": {
    it: ["Il Bianco gioca Bf4, e3 e Nf3 con un sistema fisso contro quasi tutto. Poca teoria e posizioni solide.", "Sviluppa c3, Nbd2, Bd3 e arrocca, poi punta a e4 o a un attacco sul re.", "Se il Nero gioca ...c5 e ...Qb6 l'alfiere f4 e il pedone b2 possono essere deboli. Non diventare troppo passivo."],
    en: ["White plays Bf4, e3 and Nf3 as a fixed set-up against almost anything. Little theory and solid positions.", "Develop with c3, Nbd2, Bd3 and castle, then aim for e4 or a kingside attack.", "If Black plays ...c5 and ...Qb6 the f4 bishop and b2 pawn can become weak. Do not become too passive."],
  },
  "English Opening": {
    it: ["Il Bianco comincia con c4 e controlla il centro dai lati. Si può trasporre in molte altre aperture.", "Con g3, Bg2 e Nc3 si punta al controllo di d5. Spesso il gioco è posizionale e i pezzi pesano più della teoria.", "Non lasciare un centro troppo libero al Nero. Fai attenzione a trasposizioni che non conosci."],
    en: ["White starts with c4 and controls the centre from the flank. It can transpose into many other openings.", "With g3, Bg2 and Nc3 aim to control d5. Play is often positional and understanding matters more than theory.", "Do not leave Black too free a centre. Beware of transpositions you do not know."],
  },
  "King's Gambit": {
    it: ["Il Bianco sacrifica un pedone con 2.f4 per aprire la colonna f e avere un attacco rapido. Apertura romantica e rischiosa.", "Sviluppa in fretta, controlla il centro con d4 e usa la colonna f contro il re nero.", "Il tuo re resta esposto: un attacco fallito si paga in finale. Il Nero dovrebbe accettare il pedone e restituirlo al momento giusto."],
    en: ["White sacrifices a pawn with 2.f4 to open the f-file and attack quickly. A romantic, risky opening.", "Develop fast, control the centre with d4 and use the f-file against the black king.", "Your own king stays exposed: a failed attack is paid for in the endgame. Black should accept the pawn and return it at the right time."],
  },
  "Pirc Defense": {
    it: ["Il Nero lascia al Bianco un grande centro e lo attacca dopo con ...c5 o ...e5. Difesa flessibile e dinamica.", "Sviluppa ...Nf6, ...g6, ...Bg7, arrocca e poi contrattacca il centro. Il Bianco può attaccare con f4 (Attacco Austriaco).", "Se il Bianco costruisce un attacco forte, devi reagire subito con ...c5 o ...e5. Non lasciare il centro troppo a lungo."],
    en: ["Black lets White build a big centre and then attacks it with ...c5 or ...e5. A flexible, dynamic defence.", "Develop ...Nf6, ...g6, ...Bg7, castle and then counter the centre. White may attack with f4 (Austrian Attack).", "If White builds a strong attack react at once with ...c5 or ...e5. Do not leave the centre alone too long."],
  },
};
