import type { Cost } from "./balance.ts";
import type { Unit } from "./war.ts";

/** Visitors: a foreign ship anchors in the bay, asks for something, and waits for an answer as long as it takes. */

/** Palace level that brings them. */
export const VISIT_FROM = 5;
/** Minutes before the first one, then hours between an answer and the next one. */
export const FIRST_VISIT = 20;
export const VISIT_GAP = [6, 12] as const;
/** Goods are counted in units: one is worth this share of a warehouse as high as the palace. */
export const VISIT_UNIT = 0.3;
/** Renown adds as much happiness, up to this. */
export const RENOWN_MOST = 10;

export type VisitorId =
  | "castaways"
  | "merchant"
  | "poet"
  | "sculptor"
  | "general"
  | "mapper"
  | "healer"
  | "pilgrims"
  | "envoy"
  | "inventor"
  | "shipwright"
  | "keeper";
/** What a past answer brings, days later. */
export type SequelId =
  | "rebuilt"
  | "songs"
  | "claimants"
  | "treasure"
  | "mirage"
  | "machine"
  | "smoke"
  | "newship"
  | "present"
  | "harvest";
export type VisitId = VisitorId | SequelId;

export interface Answer {
  text: string;
  /** Goods given and received, in units. */
  give?: Cost;
  get?: Cost;
  /** Newcomers, as a share of the citizens. */
  citizens?: number;
  /** Soldiers per palace level. */
  troops?: Partial<Record<Unit, number>>;
  renown?: number;
  /** One of these comes back in one to three days. */
  later?: readonly SequelId[];
  /** What happens then, told once. */
  reply: string;
}

export interface Visit {
  name: string;
  text: string;
  /** Whose face the sequel shows. */
  face?: VisitorId;
  /** At least one of them costs nothing. */
  answers: readonly Answer[];
}

export const VISITORS: Record<VisitorId, Visit> = {
  castaways: {
    name: "Des naufragés",
    text: "Leur île a brûlé. Ils n’ont sauvé que leurs outils et leurs enfants, et demandent où dormir.",
    answers: [
      {
        text: "Leur ouvrir la cité",
        give: { wine: 0.6 },
        citizens: 0.07,
        renown: 1,
        reply: "Le soir même, on chante dans une langue inconnue sur l’agora.",
      },
      {
        text: "Leur donner de quoi rebâtir",
        give: { wood: 0.8 },
        renown: 1,
        later: ["rebuilt"],
        reply: "Ils repartent la cale pleine de poutres. Le plus vieux note le nom de ta cité.",
      },
      { text: "Leur indiquer une autre île", reply: "Ils remercient quand même, et reprennent la mer." },
    ],
  },
  merchant: {
    name: "Une marchande pressée",
    text: "Le vent tourne ce soir. Elle préfère vendre à perte que rentrer pleine.",
    answers: [
      {
        text: "Acheter son cristal",
        give: { gold: 0.8 },
        get: { crystal: 1.4 },
        reply: "Elle compte les pièces deux fois, puis largue les amarres en riant.",
      },
      {
        text: "Acheter son marbre",
        give: { wine: 0.8 },
        get: { marble: 1.4 },
        reply: "Les blocs s’empilent sur le quai. Elle est déjà loin.",
      },
      { text: "La laisser repartir", reply: "« Tant pis pour toi ! » crie-t-elle depuis la proue." },
    ],
  },
  poet: {
    name: "Une poétesse",
    text: "Elle cherche une cité à chanter. La dernière l’a mal nourrie : son poème aussi était maigre.",
    answers: [
      {
        text: "L’accueillir au palais",
        give: { gold: 0.7, wine: 0.4 },
        renown: 2,
        later: ["songs"],
        reply: "Son chant a douze strophes. Ta cité est dans onze.",
      },
      {
        text: "Lui faire copier ses rouleaux",
        give: { gold: 0.4 },
        get: { science: 0.8 },
        reply: "L’académie range ses rouleaux entre l’astronomie et les recettes.",
      },
      { text: "Écouter, applaudir, saluer", reply: "Elle s’incline et garde ses meilleurs vers pour d’autres." },
    ],
  },
  sculptor: {
    name: "Un sculpteur sans atelier",
    text: "Ses mains vont bien, son marbre a coulé. Il en demande un peu et promet beaucoup.",
    answers: [
      {
        text: "Lui confier du marbre",
        give: { marble: 0.6 },
        renown: 2,
        reply: "Trois jours plus tard, une fontaine a des visages. Les enfants cherchent le leur.",
      },
      {
        text: "Lui acheter ses outils de bronze",
        give: { wine: 0.4 },
        get: { wood: 1.2 },
        reply: "Les charpentiers se disputent les ciseaux. Lui apprend déjà la vigne.",
      },
      { text: "Refuser", reply: "Il repart avec un galet de ta plage : « Il a un bon profil. »" },
    ],
  },
  general: {
    name: "Une stratège en exil",
    text: "Sa cité l’a chassée après une victoire de trop. Ses fidèles l’ont suivie.",
    answers: [
      {
        text: "La prendre à ton service",
        give: { gold: 0.8 },
        troops: { hoplite: 1 },
        later: ["claimants"],
        reply: "Ses hoplites saluent d’un seul geste, puis demandent où l’on mange.",
      },
      {
        text: "Lui faire enseigner à l’académie",
        give: { wine: 0.4 },
        get: { science: 0.9 },
        reply: "Ses leçons sont courtes et personne n’ose bâiller.",
      },
      { text: "Rester en dehors", reply: "« Sage », dit-elle. On ne sait pas si c’est un compliment." },
    ],
  },
  mapper: {
    name: "Un cartographe",
    text: "Il vend une carte. Une croix rouge y marque une crique où, jure-t-il, dort un trésor.",
    answers: [
      {
        text: "Payer la carte et armer une barque",
        give: { gold: 0.9 },
        later: ["treasure", "treasure", "mirage"],
        reply: "La barque part avant l’aube. Il faudra quelques jours.",
      },
      {
        text: "N’acheter que ses relevés de côtes",
        give: { wine: 0.3 },
        get: { science: 0.6 },
        reply: "Les fonds sont exacts à une brasse près. La croix, on verra.",
      },
      { text: "Ne pas y croire", reply: "Il hausse les épaules et propose la même carte au bateau voisin." },
    ],
  },
  healer: {
    name: "Une guérisseuse",
    text: "Elle soigne sans demander d’or. Mais ses remèdes veulent du soufre, et beaucoup.",
    answers: [
      {
        text: "Fournir le soufre",
        give: { sulphur: 0.5 },
        citizens: 0.05,
        renown: 1,
        reply: "Les vieux redescendent au port à pied. Des familles s’installent près de sa porte.",
      },
      {
        text: "Lui acheter ses carnets",
        give: { gold: 0.5 },
        get: { science: 0.9 },
        reply: "Tout y est : les plantes, les fièvres, et une recette de miel.",
      },
      { text: "La remercier", reply: "Elle laisse un sachet d’herbes sur le quai, au cas où." },
    ],
  },
  pilgrims: {
    name: "Des pèlerins",
    text: "Ils font le tour des temples à la rame. Le tien leur a été recommandé.",
    answers: [
      {
        text: "Offrir le banquet",
        give: { wine: 1 },
        renown: 2,
        reply: "On les entend encore remercier quand leur voile a disparu.",
      },
      {
        text: "Leur vendre le séjour",
        get: { gold: 0.5 },
        reply: "Ils paient sans discuter. La vue, disent-ils, était comprise.",
      },
      {
        text: "En garder quelques-uns",
        give: { wine: 0.5 },
        citizens: 0.05,
        reply: "Six ont décidé que le voyage s’arrêtait ici. Leurs rames servent de tuteurs.",
      },
    ],
  },
  envoy: {
    name: "Un ambassadeur",
    text: "Une cité lointaine veut savoir à qui elle a affaire. Il regarde tout, et surtout ce que tu offres.",
    answers: [
      {
        text: "Un présent digne d’un roi",
        give: { gold: 1, crystal: 0.4 },
        renown: 1,
        later: ["present"],
        reply: "Il ne sourit pas, mais il a tout noté.",
      },
      {
        text: "Un traité de commerce",
        give: { wine: 0.8 },
        get: { gold: 1.1 },
        reply: "Le traité tient en quatre lignes. Les deux parties se croient malines.",
      },
      { text: "Une audience, sans plus", reply: "Il repart avec un rapport très court." },
    ],
  },
  inventor: {
    name: "Un inventeur",
    text: "Sa machine tient dans douze caisses. Il ne sait plus tout à fait dans quel ordre les ouvrir.",
    answers: [
      {
        text: "Financer la machine",
        give: { wood: 0.8, sulphur: 0.3 },
        later: ["machine", "machine", "smoke"],
        reply: "Il s’enferme dans un hangar. On entend des coups, puis un silence, puis des coups.",
      },
      {
        text: "Lui acheter ses plans",
        give: { gold: 0.5 },
        get: { science: 0.8 },
        reply: "Les savants y trouvent une pompe, un four et un dessin de chat.",
      },
      { text: "Garder tes distances", reply: "Une caisse fume un peu quand le navire s’éloigne." },
    ],
  },
  shipwright: {
    name: "Un armateur ruiné",
    text: "Une tempête lui a pris sa flotte. Il lui reste un nom et de quoi le remettre à l’eau, avec ton aide.",
    answers: [
      {
        text: "Lui prêter du bois",
        give: { wood: 1.2 },
        later: ["newship"],
        reply: "Il signe d’une ancre. « Tu reverras cette voile. »",
      },
      {
        text: "L’embaucher au chantier",
        give: { gold: 0.6 },
        troops: { trireme: 0.2 },
        reply: "Il bougonne, il corrige tout le monde, et la coque est parfaite.",
      },
      { text: "Lui souhaiter bon vent", reply: "« Du vent, j’en ai eu assez », répond-il." },
    ],
  },
  keeper: {
    name: "Une gardienne d’abeilles",
    text: "Quarante ruches, pas un pré. Elle regarde tes collines avec insistance.",
    answers: [
      {
        text: "Lui prêter une colline",
        give: { wood: 0.4 },
        renown: 1,
        later: ["harvest"],
        reply: "Les ruches s’alignent sous les oliviers. Tout le monde apprend à marcher lentement.",
      },
      {
        text: "Lui acheter sa cire",
        give: { wine: 0.3 },
        get: { gold: 0.5 },
        reply: "De quoi éclairer le port tout un hiver. Le reste part au marché.",
      },
      { text: "Craindre les piqûres", reply: "Une abeille reste. Elle a l’air de se plaire." },
    ],
  },
};

export const SEQUELS: Record<SequelId, Visit> = {
  rebuilt: {
    name: "Les naufragés reviennent",
    face: "castaways",
    text: "Leur île a de nouveau des toits. Ils rapportent ton bois, avec les intérêts.",
    answers: [
      {
        text: "Accepter avec plaisir",
        get: { wood: 1.4, marble: 0.6 },
        reply: "Chaque poutre porte une marque : le nom de ta cité, un peu mal écrit.",
      },
      {
        text: "Leur laisser le bois",
        renown: 3,
        reply: "Le vieux ne trouve plus ses mots. Le lendemain, tout l’archipel connaît l’histoire.",
      },
    ],
  },
  songs: {
    name: "Le poème a voyagé",
    face: "poet",
    text: "Des gens arrivent, un refrain aux lèvres. Ils veulent voir la cité aux onze strophes.",
    answers: [
      {
        text: "Les loger",
        give: { wine: 0.3 },
        citizens: 0.06,
        reply: "Certains trouvent la cité plus belle que le chant. La poétesse le prend mal.",
      },
      { text: "Leur vendre des rouleaux", get: { gold: 1.2 }, reply: "La douzième strophe se vend très cher." },
    ],
  },
  claimants: {
    name: "On réclame la stratège",
    face: "general",
    text: "Son ancienne cité la veut, et offre de l’or. Elle attend ta réponse sans bouger un cil.",
    answers: [
      {
        text: "« Elle est des nôtres »",
        renown: 2,
        reply: "Elle hoche la tête. C’est, paraît-il, sa façon de pleurer.",
      },
      {
        text: "Les convaincre de lui pardonner",
        give: { wine: 0.5 },
        get: { gold: 1 },
        reply: "Trois jours de banquet plus tard, on lui rend son nom. Elle reste quand même.",
      },
    ],
  },
  treasure: {
    name: "La croix disait vrai",
    face: "mapper",
    text: "La barque revient basse sur l’eau. Sous la crique, il y avait bien quelque chose.",
    answers: [
      { text: "Remplir le trésor", get: { gold: 2.4 }, reply: "On compte jusqu’au soir. Le cartographe aussi." },
      {
        text: "Partager avec la cité",
        get: { gold: 1 },
        renown: 2,
        reply: "Chaque famille reçoit une pièce. La plupart sont déjà percées et portées au cou.",
      },
    ],
  },
  mirage: {
    name: "La croix mentait",
    face: "mapper",
    text: "Dans la crique : trois amphores et un mot d’excuse. L’équipage rit encore.",
    answers: [
      { text: "Boire à sa santé", get: { wine: 0.5 }, renown: 1, reply: "Le vin est bon. C’est déjà ça." },
      {
        text: "Garder la carte pour l’académie",
        get: { science: 0.5 },
        reply: "Le trésor est faux, les courants sont justes.",
      },
    ],
  },
  machine: {
    name: "La machine tourne",
    face: "inventor",
    text: "Elle souffle, elle grince, elle soulève un bloc à elle seule. L’inventeur n’en revient pas.",
    answers: [
      {
        text: "L’envoyer à la carrière",
        get: { marble: 1.6 },
        reply: "En une journée, le travail d’un mois. Puis elle tousse et s’arrête.",
      },
      {
        text: "La démonter pour comprendre",
        get: { science: 1.7 },
        reply: "Les savants comprennent presque tout. Il reste une pièce.",
      },
    ],
  },
  smoke: {
    name: "La machine a fumé",
    face: "inventor",
    text: "Un grand bruit, puis une pluie de rouages. Personne n’a rien, sauf le hangar.",
    answers: [
      {
        text: "Recommencer, en mieux",
        give: { wood: 0.5 },
        later: ["machine"],
        reply: "« Cette fois, je lis les étiquettes. »",
      },
      {
        text: "En rire avec toute la ville",
        renown: 1,
        reply: "Les enfants jouent à l’explosion pendant une semaine.",
      },
    ],
  },
  newship: {
    name: "La voile de l’armateur",
    face: "shipwright",
    text: "Son nom est revenu sur la mer. Il vient payer sa dette, et il n’aime pas devoir.",
    answers: [
      {
        text: "Prendre sa part de cargaison",
        get: { sulphur: 1, crystal: 1 },
        reply: "Il vérifie la pesée deux fois.",
      },
      {
        text: "Lui demander un navire de guerre",
        troops: { trireme: 0.4 },
        reply: "Il fait la moue, puis livre la plus belle coque du port.",
      },
    ],
  },
  present: {
    name: "Le retour de l’ambassadeur",
    face: "envoy",
    text: "Sa cité ne reste jamais en dette. Il pose un coffre devant toi, et cette fois il sourit.",
    answers: [
      { text: "Ouvrir le coffre", get: { gold: 1.6, science: 0.6 }, reply: "De l’or, des rouleaux, et un peigne." },
      {
        text: "Demander des colons plutôt",
        citizens: 0.08,
        reply: "Un mois plus tard, ta cité a un quartier de plus et un accent nouveau.",
      },
    ],
  },
  harvest: {
    name: "La première récolte",
    face: "keeper",
    text: "Le miel est clair, presque blanc. Elle en a mis de côté pour toi.",
    answers: [
      { text: "En faire de l’hydromel", get: { wine: 1.6 }, reply: "La taverne n’a jamais été aussi silencieuse." },
      {
        text: "En donner à chaque maison",
        renown: 2,
        reply: "Un pot par porte. Les gens laissent les portes ouvertes.",
      },
    ],
  },
};

export const VISITOR_IDS = Object.keys(VISITORS) as VisitorId[];
export const SEQUEL_IDS = Object.keys(SEQUELS) as SequelId[];
export const visitOf = (id: VisitId): Visit => (id in VISITORS ? VISITORS[id as VisitorId] : SEQUELS[id as SequelId]);
export const faceOf = (id: VisitId): VisitorId => visitOf(id).face ?? (id as VisitorId);
