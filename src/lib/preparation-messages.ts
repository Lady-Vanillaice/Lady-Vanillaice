/**
 * Vorrat für die Vorbereitungs-Nachrichten (Zusatz zur Session).
 *
 * Jede Nachricht besteht aus: Einstieg + Andeutungen zu seinen Vorlieben + Schluss.
 *  - `topic`: Vorliebe, zu der die Andeutung gehört („allgemein“ passt immer)
 *  - `avoid`: weitere Themen, die im Text vorkommen (fällt weg, wenn sie tabu sind)
 * Alles, was in seinen Tabus steht, wird nie erwähnt – im Zweifel lieber zu vorsichtig.
 * Neue Texte einfach anhängen, die id darf sich nie ändern. Keine echten Namen (Code ist öffentlich).
 */

type TopicDef = { like: RegExp; tabu?: RegExp };

const PAIN = /schmerz|\bpain|schl(ä|ae)ge|schlagen/;

const TOPICS = {
  fessel: { like: /fessel|fixier|bondage|gefesselt|ausgeliefert|hilflos|tying|festgebunden/ },
  sinne: { like: /sinnesentzug|augenbinde|augen verb|\bmaske|blindfold|ohrst(ö|oe)psel|sensory/, tabu: /sinnesentzug|augenbinde|augen verb|\bmaske|blindfold|ohrst(ö|oe)psel|h(ö|oe)rens|sensory/ },
  atem: { like: /atem|breath|w(ü|ue)rgen/, tabu: /atem|breath|w(ü|ue)rg|luft/ },
  strom: { like: /strom|elektro|electro|e-?stim|\btens\b/ },
  trampling: { like: /trampl/, tabu: /trampl|f(ü|ue)(ß|ss)e|fu(ß|ss)|\bfeet|\bfoot/ },
  training: { like: /training|erziehung|gehorsam|regeln|befehl|sklav|slave|f(ü|ue)hrung|devot/ },
  keusch: { like: /keusch|k(ä|ae)fig|\bcage|chastity|denial|\bt&d|tease|edging|orgasmus|ohne zu kommen/ },
  facesitting: { like: /facesit|gesicht sitz|auf mir sitz/, tabu: /facesit|gesicht/ },
  strapon: { like: /strap-?\s?on|pegging/, tabu: /strap-?\s?on|pegging|\banal|penetration/ },
  anal: { like: /\banal|plug|prostata|fisting|dehnung/, tabu: /\banal|plug|prostata|penetration/ },
  demut: { like: /dem(ü|ue)tig|erniedrig|humiliat|ausgelacht|dirty ?talk|verbal|\bsph\b/ },
  spitting: { like: /spitting|spuck/ },
  ns: { like: /\bns\b|natursekt|golden shower|anpiss|anpinkel|\bpiss/, tabu: /\bns\b|natursekt|golden shower|piss|pinkel|urin|dirty (games|play)|toilet|\bklo\b/ },
  nylon: { like: /nylon|strumpf|str(ü|ue)mpf|strapse/ },
  fuesse: { like: /f(ü|ue)(ß|ss)e|fu(ß|ss)|\bfeet|\bfoot|socken/ },
  schuhe: { like: /stiefel|heels|schuh|boots|sneaker|doc martens/ },
  latex: { like: /latex|\black\b|gummi|leder/ },
  spanking: { like: /spank|peitsch|schl(ä|ae)ge|schlagen|rohrstock|paddel|impact|flogg|\bgerte/, tabu: new RegExp(`${PAIN.source}|spank|peitsch|rohrstock|paddel|impact|flogg|gerte`) },
  ohrfeigen: { like: /ohrfeig|face slap/, tabu: new RegExp(`${PAIN.source}|ohrfeig|slap|gesicht`) },
  nippel: { like: /nippel|nipple|brustwarz/, tabu: new RegExp(`${PAIN.source}|nippel|nipple|brustwarz`) },
  cbt: { like: /\bcbt\b|hoden|\beier|ball ?busting|eierbinden/, tabu: new RegExp(`${PAIN.source}|\\bcbt\\b|hoden|\\beier|ball ?bust`) },
  wachs: { like: /wachs/, tabu: new RegExp(`${PAIN.source}|wachs`) },
  klinik: { like: /klinik|medizin|untersuchung|stethoskop|abh(ö|oe)ren|\bekg\b/, tabu: /klinik|medizin|untersuchung|wei(ß|ss)er bereich/ },
  sissy: { like: /siss(y|i)|femini|femeni|damenw(ä|ae)sche|frauentanga/ },
  kitzeln: { like: /kitzel|tickl/ },
  knebel: { like: /knebel|\bgag\b/ },
  liegezeit: { like: /liegezeit|wegsperr|laying time|unbeaufsichtigt/ },
  geruch: { like: /riech|geruch|getragene/ },
  vorfuehren: { like: /vorgef(ü|ue)hrt|vorf(ü|ue)hr|zuschau|(ö|oe)ffentlich/ },
  rollenspiel: { like: /rollenspiel|role ?play/ },
  knien: { like: /\bknie/ },
} satisfies Record<string, TopicDef>;

export type PrepTopic = keyof typeof TOPICS;
type Topic = PrepTopic | "allgemein" | "neu";
type Part = { id: string; text: string; avoid?: PrepTopic[] };
type Teaser = Part & { topic: Topic };
/** start = erste Nachricht, mitte = dazwischen, morgen = Tag vor der Session */
type Stage = "start" | "mitte" | "morgen";

const OPENERS: Array<Part & { stage: Stage }> = [
  { id: "o-start-1", stage: "start", text: "Du hast dich für mich entschieden. Und ich warte ganz sicher nicht, bis du vor meiner Tür stehst, um mit dir anzufangen." },
  { id: "o-start-2", stage: "start", text: "Na, schon nervös? Solltest du sein. Ich habe gerade an dich gedacht, und mir ist einiges eingefallen." },
  { id: "o-start-3", stage: "start", text: "Deine Session hat gerade angefangen. Du merkst es nur noch nicht." },
  { id: "o-mitte-1", stage: "mitte", text: "Ich hoffe, du bist gerade irgendwo, wo du dir nichts anmerken lassen darfst. Lies trotzdem weiter." },
  { id: "o-mitte-2", stage: "mitte", text: "Du hast heute schon an mich gedacht. Streit es gar nicht erst ab." },
  { id: "o-mitte-3", stage: "mitte", text: "Ich sitze gerade hier, die Beine übereinandergeschlagen, und plane, was ich mit dir mache. Soll ich dir einen Vorgeschmack geben?" },
  { id: "o-mitte-4", stage: "mitte", text: "Leg kurz alles weg. Diese Minute gehört mir." },
  { id: "o-mitte-5", stage: "mitte", text: "Stell dir vor, die Tür fällt hinter dir ins Schloss. Es ist still. Und dann hörst du meine Schritte." },
  { id: "o-mitte-6", stage: "mitte", text: "Wieder ein Tag weniger. Spürst du, wie es langsam ernst wird?" },
  { id: "o-mitte-7", stage: "mitte", text: "Ich habe mir noch einmal durchgelesen, was du dir wünschst. Und dabei gelächelt. Das sollte dir Sorgen machen." },
  { id: "o-mitte-8", stage: "mitte", text: "Du dachtest, ich lasse dich heute in Ruhe? Süß." },
  { id: "o-mitte-9", stage: "mitte", text: "Atme einmal tief ein. Und jetzt lies ganz langsam, Wort für Wort.", avoid: ["atem"] },
  { id: "o-morgen-1", stage: "morgen", text: "Morgen. Morgen stehst du vor mir, und dann hilft dir kein Handy und keine Ausrede mehr." },
  { id: "o-morgen-2", stage: "morgen", text: "Nur noch eine Nacht. Ich glaube nicht, dass du viel schlafen wirst." },
  { id: "o-morgen-3", stage: "morgen", text: "Morgen um diese Zeit weißt du, wie es sich anfühlt, mir zu gehören. Heute darfst du nur daran denken." },
];

const TEASERS: Teaser[] = [
  // ---------- passt immer ----------
  { id: "a-1", topic: "allgemein", text: "Ich werde mir Zeit lassen. Erst schaue ich dich nur an, ganz in Ruhe, bis du nicht mehr weißt, wohin mit deinem Blick." },
  { id: "a-2", topic: "allgemein", text: "Ich komme so nah, dass du meine Wärme spürst und meine Stimme direkt an deinem Ohr hast. Anfassen darfst du mich nicht." },
  { id: "a-3", topic: "allgemein", text: "Du wirst mir nichts vormachen können. Ich sehe an deinem Körper sofort, was dich schwach macht." },
  { id: "a-4", topic: "allgemein", text: "Ein Fingernagel, ganz langsam über deine Haut. Mehr brauche ich am Anfang gar nicht." },
  { id: "a-5", topic: "allgemein", text: "Du gibst an der Tür alles ab: deinen Alltag, deinen Stolz, deine Entscheidungen. Um den Rest kümmere ich mich." },
  { id: "a-6", topic: "allgemein", text: "Eine Sache habe ich mir für dich überlegt, die ich dir nicht verrate. Du wirst sie erkennen, wenn es so weit ist." },
  { id: "a-7", topic: "allgemein", text: "Ich mag diesen einen Moment, in dem dein Kopf endlich aufgibt und nur noch dein Körper antwortet. Den hole ich mir von dir." },
  { id: "a-8", topic: "allgemein", text: "Du wirst mich fragen wollen, was als Nächstes kommt. Ich werde nur lächeln." },
  // ---------- erste Session ----------
  { id: "neu-1", topic: "neu", text: "Es ist dein erstes Mal bei mir. Ich führe dich, Schritt für Schritt, und du musst nur eines tun: loslassen." },
  { id: "neu-2", topic: "neu", text: "Das erste Mal vergisst man nie. Ich sorge dafür, dass du noch lange danach an mich denkst." },
  // ---------- Vorlieben ----------
  { id: "fessel-1", topic: "fessel", text: "Ich lege dir die Fesseln an, eine nach der anderen, ganz langsam. Bei der letzten ziehst du kurz daran und merkst: Du kommst hier erst weg, wenn ich es will." },
  { id: "fessel-2", topic: "fessel", text: "Stell dir vor, du kannst keinen Finger mehr bewegen. Und ich gehe um dich herum und überlege laut, wo ich anfange." },
  { id: "fessel-3", topic: "fessel", text: "Fixiert, offen, ausgeliefert. Genau so will ich dich. Dann gibt es kein Wegdrehen mehr, nur noch dich und meine Hände." },
  { id: "sinne-1", topic: "sinne", text: "Irgendwann nehme ich dir das Sehen. Dann bleibt dir nur noch zu lauschen, wo ich gerade bin und wo ich dich als Nächstes berühre." },
  { id: "sinne-2", topic: "sinne", text: "Alles dunkel, alles still. Jede kleine Berührung fühlt sich plötzlich zehnmal so stark an. Und du weißt nie, wann die nächste kommt." },
  { id: "sinne-3", topic: "sinne", text: "Im Dunkeln wird eine Minute sehr lang. Vor allem, wenn du genau weißt, dass ich direkt vor dir stehe und kein Wort sage." },
  { id: "atem-1", topic: "atem", text: "Meine Hand liegt auf deinem Mund, mein Blick in deinem. Sogar dein nächster Atemzug gehört dann mir." },
  { id: "atem-2", topic: "atem", text: "Ich höre so gern, wie dein Atem schneller wird. Und noch lieber entscheide ich, wann du ihn dir holen darfst. Das machst du nur bei mir, nie allein." },
  { id: "atem-3", topic: "atem", text: "Du wirst lernen, um etwas so Einfaches wie Luft zu bitten. Mit den Augen, denn sprechen kannst du dann gerade nicht." },
  { id: "strom-1", topic: "strom", text: "Und dann hörst du dieses leise Klicken. Erst ist es nur ein Kribbeln. Der Regler liegt in meiner Hand, und ich habe sehr viel Geduld." },
  { id: "strom-2", topic: "strom", text: "Strom ist ehrlich: Dein Körper zuckt, bevor du dich zusammenreißen kannst. Ich werde jede einzelne Reaktion genießen." },
  { id: "strom-3", topic: "strom", text: "Eine Stufe höher? Du darfst mir gern antworten. Ob ich darauf höre, ist eine andere Frage." },
  { id: "trampling-1", topic: "trampling", text: "Du liegst unter mir auf dem Boden, und ich verlagere mein Gewicht auf dich, Stück für Stück. Von da unten sehe ich noch besser aus." },
  { id: "trampling-2", topic: "trampling", text: "Du wirst mein Teppich sein. Und du wirst dich bei mir bedanken für jeden Schritt." },
  { id: "trampling-3", topic: "trampling", text: "Ich mag es, wenn du mein ganzes Gewicht spürst und trotzdem willst, dass ich stehen bleibe." },
  { id: "training-1", topic: "training", text: "Ich bringe dir bei, wie man mir dient. Ein Blick von mir, und du weißt, was zu tun ist. Bis das sitzt, üben wir es. So oft es sein muss." },
  { id: "training-2", topic: "training", text: "Meine Regeln sind einfach: Ich sage es einmal. Beim zweiten Mal wird es für dich interessant." },
  { id: "training-3", topic: "training", text: "„Ja, Lady.“ Üb diese zwei Worte schon mal. Du wirst sie bei mir sehr oft sagen, und jedes Mal ein bisschen leiser." },
  { id: "keusch-1", topic: "keusch", text: "Ich bringe dich ganz nah heran. Und dann höre ich auf. Wie oft ich das mache? So oft, bis du richtig schön bettelst." },
  { id: "keusch-2", topic: "keusch", text: "Deine Lust gehört ab jetzt mir. Ob du am Ende darfst, entscheide ich, und zwar erst im letzten Moment." },
  { id: "keusch-3", topic: "keusch", text: "Kurz davor bist du am schönsten. Ich könnte dich stundenlang genau dort festhalten. Vielleicht mache ich das auch." },
  { id: "facesitting-1", topic: "facesitting", text: "Dein Gesicht wird mein Lieblingsplatz. Ich setze mich, mache es mir bequem, und du hast nur noch eine Aufgabe: stillhalten." },
  { id: "facesitting-2", topic: "facesitting", text: "Stell dir vor, wie ich mich langsam auf dich herablasse, bis du nur noch mich siehst, riechst und spürst." },
  { id: "facesitting-3", topic: "facesitting", text: "Ich bleibe sitzen, solange ich Lust habe. Von mir aus kannst du dir das jetzt schon ganz genau ausmalen." },
  { id: "strapon-1", topic: "strapon", text: "Ich schnalle ihn mir um, direkt vor deinen Augen. Und du wirst ganz genau hinsehen, denn du weißt, für wen er ist." },
  { id: "strapon-2", topic: "strapon", text: "Meine Hände an deiner Hüfte, mein Tempo, mein Rhythmus. Du nimmst, was ich dir gebe." },
  { id: "strapon-3", topic: "strapon", text: "Du wirst mich höflich darum bitten müssen. Und ich will hören, dass du es ernst meinst." },
  { id: "anal-1", topic: "anal", text: "Ich nehme mir viel Zeit, dich zu öffnen. Ganz langsam, bis du mir von selbst entgegenkommst." },
  { id: "anal-2", topic: "anal", text: "Es gibt da eine Stelle, bei der du die Kontrolle verlierst. Ich finde sie, keine Sorge. Und dann bleibe ich genau dort." },
  { id: "anal-3", topic: "anal", text: "Handschuhe an, ein Blick von mir, und du weißt, was jetzt kommt. Entspann dich. Oder versuch es wenigstens." },
  { id: "demut-1", topic: "demut", text: "Ich werde dir Dinge ins Ohr sagen, bei denen du rot wirst. Und das Schlimmste daran: Dein Körper wird mir recht geben." },
  { id: "demut-2", topic: "demut", text: "Von deinem Stolz lasse ich dir nichts übrig. Du wirst dich schämen, und du wirst es lieben." },
  { id: "demut-3", topic: "demut", text: "Ich werde über dich lachen. Leise, direkt vor dir. Und du wirst dastehen und dir wünschen, dass ich nicht aufhöre." },
  { id: "spitting-1", topic: "spitting", text: "Mund auf, Blick zu mir. Du bekommst etwas von mir, und du wirst dich artig dafür bedanken." },
  { id: "spitting-2", topic: "spitting", text: "Ich beuge mich ganz dicht über dich, du denkst, es wird ein Kuss. Wird es nicht. Und genau das macht dich verrückt." },
  { id: "ns-1", topic: "ns", text: "Ich trinke vorher extra viel. Warum, das kannst du dir denken. Es wird warm, und es gehört nur dir." },
  { id: "ns-2", topic: "ns", text: "Mein Sekt ist eine Belohnung. Also überleg dir gut, wie du ihn dir verdienst." },
  { id: "nylon-1", topic: "nylon", text: "Ich ziehe die Nylons für dich an, ganz langsam, Zentimeter für Zentimeter. Du hörst, wie sie aneinander reiben, wenn ich die Beine überschlage." },
  { id: "nylon-2", topic: "nylon", text: "Zarter Stoff, glatt und warm von meiner Haut. Ob du ihn berühren darfst, hängt davon ab, wie brav du bist." },
  { id: "nylon-3", topic: "nylon", text: "Du wirst den ganzen Abend auf meine Beine schauen. Erwische ich dich dabei, wird es erst richtig schön." },
  { id: "fuesse-1", topic: "fuesse", text: "Mein Fuß unter deinem Kinn hebt deinen Kopf an. Du weißt, was du zu tun hast. Mit Hingabe, Zehe für Zehe." },
  { id: "fuesse-2", topic: "fuesse", text: "Du wirst meine Füße verehren, bis ich genug habe. Und ich habe nicht so schnell genug." },
  { id: "schuhe-1", topic: "schuhe", text: "Als Erstes hörst du meine Absätze auf dem Boden. Klack. Klack. Und jedes Geräusch heißt: Gleich bin ich bei dir." },
  { id: "schuhe-2", topic: "schuhe", text: "Meine Schuhe müssen glänzen, und du wirst dafür sorgen. Womit, das sage ich dir, wenn du unten bist." },
  { id: "schuhe-3", topic: "schuhe", text: "Welche ich für dich anziehe, verrate ich nicht. Aber du wirst ihnen sehr, sehr nahe kommen." },
  { id: "latex-1", topic: "latex", text: "Glänzend, eng, zweite Haut. Du wirst das Material hören und riechen, bevor du mich überhaupt richtig ansehen darfst." },
  { id: "latex-2", topic: "latex", text: "Stell dir meine Hand in einem glatten Handschuh vor, wie sie langsam über dich gleitet. Kühl am Anfang. Aber nicht lange." },
  { id: "latex-3", topic: "latex", text: "Ich glänze für dich, und du siehst dich darin gespiegelt: klein, brav und genau da, wo ich dich haben will." },
  { id: "spanking-1", topic: "spanking", text: "Du wirst mitzählen. Laut und deutlich. Verzählst du dich, fangen wir wieder bei eins an." },
  { id: "spanking-2", topic: "spanking", text: "Erst streichle ich dich damit. Ganz sanft. Du weißt genau, dass es nicht dabei bleibt, und dieses Warten ist das Schönste." },
  { id: "spanking-3", topic: "spanking", text: "Es wird heiß auf deiner Haut, und meine Hand liegt danach genau dort. Du wirst nicht wissen, ob du weg willst oder mehr." },
  { id: "ohrfeigen-1", topic: "ohrfeigen", text: "Meine Hand streichelt deine Wange. Dann holt sie aus. Und dann siehst du mir in die Augen und bedankst dich." },
  { id: "ohrfeigen-2", topic: "ohrfeigen", text: "Ein falsches Wort, und deine Wange brennt. Ein richtiges, und sie brennt vielleicht auch." },
  { id: "nippel-1", topic: "nippel", text: "Zwei Finger, zwei empfindliche Stellen, und ich drehe ganz langsam. Dein Gesicht dabei will ich mir merken." },
  { id: "nippel-2", topic: "nippel", text: "Deine Brustwarzen werden mein Spielzeug. Fingernägel, Klammern, und dazwischen gerade lang genug Pause, dass du wieder Hoffnung hast." },
  { id: "cbt-1", topic: "cbt", text: "Dein empfindlichstes Stück liegt in meiner Hand. Ein bisschen Druck, und du hörst mir plötzlich sehr aufmerksam zu." },
  { id: "cbt-2", topic: "cbt", text: "Ich spiele zwischen deinen Beinen, mal zärtlich, mal gemein. Welches von beidem kommt, erfährst du immer erst, wenn du es spürst." },
  { id: "wachs-1", topic: "wachs", text: "Ich halte die Kerze schräg, und du siehst den Tropfen, bevor du ihn spürst. Dann der nächste. Ein Stück tiefer." },
  { id: "wachs-2", topic: "wachs", text: "Warmes Wachs auf deiner Haut, Tropfen für Tropfen. Und mein Fingernagel, der es danach wieder ablöst." },
  { id: "klinik-1", topic: "klinik", text: "Handschuhe an, das Licht auf dich gerichtet. Deine Untersuchung wird gründlich, und ich lasse keine Stelle aus." },
  { id: "klinik-2", topic: "klinik", text: "Ich höre dein Herz ab, und es wird rasen. Du kannst mir also gar nichts verheimlichen. Mach dich schon mal frei." },
  { id: "sissy-1", topic: "sissy", text: "Ich mache dich hübsch für mich, vom ersten Stück Stoff bis zum letzten Handgriff. Und dann drehst du dich langsam, damit ich alles sehen kann." },
  { id: "sissy-2", topic: "sissy", text: "Zarte Wäsche auf deiner Haut, und du wirst rot, noch bevor ich etwas sage. So gefällst du mir am besten." },
  { id: "kitzeln-1", topic: "kitzeln", text: "Meine Fingerspitzen finden jede kitzlige Stelle an dir. Du wirst lachen, betteln und wieder lachen. Aufhören tue ich, wenn es mir passt." },
  { id: "kitzeln-2", topic: "kitzeln", text: "Eine Feder, mehr nicht. Und trotzdem wirst du dich winden, als wäre es das Schlimmste auf der Welt." },
  { id: "knebel-1", topic: "knebel", text: "Irgendwann habe ich genug von deinen Worten. Dann stopfe ich dir den Mund, und ab da redet nur noch dein Körper mit mir." },
  { id: "knebel-2", topic: "knebel", text: "Mit dem Knebel klingt dein Betteln noch viel schöner. Verstehen werde ich es natürlich nicht." },
  { id: "liegezeit-1", topic: "liegezeit", text: "Und dann lasse ich dich liegen. Allein mit deinen Gedanken. Du hörst jedes Geräusch und fragst dich, ob ich es bin." },
  { id: "liegezeit-2", topic: "liegezeit", text: "Die Tür geht zu, und du bleibst da, wo ich dich hingelegt habe. Wann ich wiederkomme? Wenn ich Lust auf dich habe." },
  { id: "geruch-1", topic: "geruch", text: "Ich trage heute etwas, das ich für dich aufhebe. Du wirst meinen Duft einatmen und nichts anderes mehr im Kopf haben.", avoid: ["atem"] },
  { id: "geruch-2", topic: "geruch", text: "Augen zu, Nase ganz nah an mir. Mein Geruch wird dir noch Tage später den Kopf verdrehen." },
  { id: "vorfuehren-1", topic: "vorfuehren", text: "Ich werde dich präsentieren wie ein Schmuckstück, das mir gehört. Dreh dich. Langsamer. Ich habe gesagt, langsamer." },
  { id: "vorfuehren-2", topic: "vorfuehren", text: "Stell dir vor, du stehst nackt da, und ich beschreibe laut, was ich sehe. Verstecken gibt es bei mir nicht." },
  { id: "rollenspiel-1", topic: "rollenspiel", text: "Ich habe mir deine Geschichte durch den Kopf gehen lassen. Meine Rolle kenne ich schon. Und das Ende schreibe ich." },
  { id: "rollenspiel-2", topic: "rollenspiel", text: "In unserer kleinen Geschichte wirst du erwischt. Und du ahnst es schon: Das hat Folgen." },
];

const CLOSERS: Array<Part & { stage?: Stage; topic?: PrepTopic }> = [
  { id: "c-1", text: "Antworte mir nur mit: „Ich gehöre dir, Lady.“ Mehr will ich heute nicht von dir hören." },
  { id: "c-2", text: "Schreib mir, welcher Satz dich gerade am meisten erwischt hat. Ehrlich. Ich merke mir das." },
  { id: "c-3", text: "Und jetzt mach ganz normal weiter mit deinem Tag. Falls du das noch kannst." },
  { id: "c-4", text: "Heute Abend, wenn das Licht aus ist, liest du das noch einmal. Und dann träumst du von mir." },
  { id: "c-5", text: "Sag mir in einem Satz, wovor du am meisten Respekt hast. Vielleicht bin ich gnädig. Vielleicht fange ich genau damit an." },
  { id: "c-6", text: "Mehr verrate ich dir nicht. Den Rest darf sich dein Kopf ausmalen." },
  { id: "c-7", text: "Dein Herz schlägt gerade schneller, oder? Gut so. Bis bald." },
  { id: "c-8", text: "Schreib mir drei Worte, die beschreiben, wie du dich gerade fühlst. Drei. Nicht vier." },
  { id: "c-9", text: "Du musst mir nicht antworten. Ich weiß auch so, was das gerade mit dir macht." },
  { id: "c-10", topic: "keusch", text: "Und bis zur Session bleiben deine Hände weg. Du kommst zu mir mit allem, was sich bis dahin angestaut hat." },
  { id: "c-11", topic: "training", text: "Du antwortest mir jetzt mit „Ja, Lady“. Ohne Smiley, ohne Ausrede." },
  { id: "c-m-1", stage: "morgen", text: "Morgen kommst du pünktlich, frisch geduscht und mit klopfendem Herzen. Den Rest übernehme ich. Schlaf gut, falls du kannst." },
  { id: "c-m-2", stage: "morgen", text: "Iss morgen etwas Leichtes, trink genug und sei pünktlich. Du wirst deine Kraft brauchen. Bis morgen." },
  { id: "c-m-3", stage: "morgen", text: "Leg dir heute alles zurecht und geh früh ins Bett. Dein letzter Gedanke vor dem Einschlafen gehört mir. Bis morgen." },
];

/* ---------- Vorlieben und Tabus lesen ---------- */

export type PrepProfile = { vorlieben: string; tabus: string; ersteSession?: boolean };

const NEGATED = /(?:^|[^a-zäöüß])((?:kein(?:e|en|er|es|em)?|ohne|nicht|no|not)\s[^,.;:\n()]*)/g;

/** Seine Themen in der Reihenfolge, in der er sie genannt hat, und alles, was tabu ist. */
export function prepTraits(p: PrepProfile) {
  let likesText = p.vorlieben.toLowerCase();
  let tabuText = p.tabus.toLowerCase();
  // „kein Pegging“ in den Vorlieben ist ein Tabu, keine Vorliebe („ohne zu kommen“ bleibt Vorliebe).
  likesText = likesText.replace(NEGATED, (match, segment: string) => {
    if (segment.startsWith("ohne zu kommen")) return match;
    tabuText += `\n${segment}`;
    return " ";
  });
  const tabus = new Set<PrepTopic>();
  const found: Array<{ topic: PrepTopic; at: number }> = [];
  for (const [topic, def] of Object.entries(TOPICS) as Array<[PrepTopic, TopicDef]>) {
    if ((def.tabu ?? def.like).test(tabuText) || def.like.test(tabuText)) tabus.add(topic);
    const at = likesText.search(def.like);
    if (at >= 0) found.push({ topic, at });
  }
  const likes = found
    .filter((f) => !tabus.has(f.topic))
    .sort((a, b) => a.at - b.at)
    .map((f) => f.topic);
  return { likes, tabus };
}

/* ---------- Nachricht zusammenstellen ---------- */

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

/**
 * Baut eine Nachricht. `used` = schon verwendete Bausteine dieses Kunden:
 * Es kommt immer der am seltensten benutzte Baustein dran.
 */
export function buildPrepMessage(opts: {
  profile: PrepProfile;
  used: string[];
  seed: string;
  stage: Stage;
  /** Wie viele Nachrichten bis zur Session noch kommen (diese mitgezählt). */
  remaining: number;
}): { text: string; ids: string[] } {
  const { profile, used, seed, stage } = opts;
  const { likes, tabus } = prepTraits(profile);
  const counts = new Map<string, number>();
  for (const id of used) counts.set(id, (counts.get(id) ?? 0) + 1);
  const allowed = (part: Part & { topic?: Topic }) =>
    !(part.topic && tabus.has(part.topic as PrepTopic)) && !(part.avoid ?? []).some((t) => tabus.has(t));
  const pick = <T extends Part>(parts: T[]) =>
    [...parts].sort((a, b) =>
      (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0) || hash(`${seed}|${a.id}`) - hash(`${seed}|${b.id}`),
    )[0];

  const opener = pick(OPENERS.filter((o) => o.stage === stage && allowed(o)));

  // Alle Vorlieben sollen bis zur Session drankommen: wenige Nachrichten = mehr pro Nachricht.
  const topicUse = (topic: Topic) =>
    TEASERS.filter((t) => t.topic === topic).reduce((sum, t) => sum + (counts.get(t.id) ?? 0), 0);
  const topics = likes
    .filter((topic) => TEASERS.some((t) => t.topic === topic && allowed(t)))
    .map((topic, order) => ({ topic, order, use: topicUse(topic) }))
    .sort((a, b) => a.use - b.use || a.order - b.order);
  const fresh = topics.filter((t) => t.use === 0).length;
  const perMessage = Math.min(6, Math.max(2, Math.ceil(fresh / Math.max(1, opts.remaining))));
  const teasers = topics
    .slice(0, perMessage)
    .sort((a, b) => a.order - b.order)
    .map((t) => pick(TEASERS.filter((x) => x.topic === t.topic && allowed(x))));
  if (profile.ersteSession && !used.some((id) => id.startsWith("neu-"))) {
    teasers.unshift(pick(TEASERS.filter((t) => t.topic === "neu")));
  }
  while (teasers.length < 2) {
    teasers.unshift(pick(TEASERS.filter((t) => t.topic === "allgemein" && !teasers.includes(t) && allowed(t))));
  }

  const closer = pick(CLOSERS.filter((c) =>
    allowed(c) && (stage === "morgen" ? c.stage === "morgen" : !c.stage) && (!c.topic || likes.includes(c.topic)),
  ));

  const parts = [opener, ...teasers, closer];
  return { text: parts.map((p) => p.text).join("\n\n"), ids: parts.map((p) => p.id) };
}
