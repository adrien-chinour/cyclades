import { defineCatalog } from "@adrien-chinour/vigie";

/** Every event the game sends. A new one is added here in the same PR, with what it means. */
export const catalog = defineCatalog({
  city_opened: {
    description: "La page est chargée et la cité affichée",
    data: { first: "boolean", population: "number", palace: "number", goals: "number", away_min: "number?" },
  },
  city_restarted: {
    description: "Le joueur efface sa cité ; état de la cité abandonnée",
    data: { population: "number", goals: "number" },
  },
  building_ordered: {
    description: "Chantier commandé ; niveau visé, chantiers en file avec celui-ci",
    data: { type: "string", level: "number", sites: "number" },
  },
  building_cancelled: { description: "Chantier annulé", data: { type: "string", level: "number" } },
  building_finished: {
    description: "Chantier terminé sous les yeux du joueur, pas pendant une absence",
    data: { type: "string", level: "number" },
  },
  research_learned: { description: "Recherche découverte", data: { branch: "string", step: "number" } },
  ship_sent: {
    description: "Navire parti échanger ; ressource et quantité données",
    data: { island: "string", resource: "string", amount: "number" },
  },
  colony_settled: { description: "Colons partis fonder une colonie", data: { island: "string" } },
  expedition_sent: { description: "Flotte partie attaquer un repaire" },
  god_chosen: { description: "Dieu protecteur choisi", data: { god: "string" } },
  visitor_answered: {
    description: "Réponse donnée à un visiteur ; rang de la réponse",
    data: { visitor: "string", answer: "number" },
  },
  odyssey_started: { description: "Navire parti dans la brume" },
  city_refounded: { description: "Nouvelle cité fondée sur une autre île", data: { site: "number" } },
  goal_claimed: { description: "Récompense d’un objectif prise ; rang de l’objectif", data: { goal: "number" } },
  screen_opened: { description: "Changement d’écran", data: { screen: "string" } },
  code_used: { description: "Code d’un autre appareil saisi", data: { ok: "boolean" } },
});
