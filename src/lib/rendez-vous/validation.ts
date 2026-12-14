/**
 * Validation SERVEUR d'une demande de réservation.
 *
 * MÊME DOCTRINE que `src/lib/contact/validation.ts`, dont ce module reprend les
 * briques (`normaliserTexte`, `LIMITES`, `MOTIF_EMAIL`, les deux délais de
 * remplissage) plutôt que d'en écrire des jumelles qui divergeraient. Ce qui
 * s'ajoute ici est propre au rendez-vous : un type pris dans une liste blanche,
 * et un instant de début qui doit être à la fois lisible, futur et à l'intérieur
 * de l'horizon de réservation, puis les réponses du questionnaire que le type
 * choisi pose, chacune dans sa liste fermée (`questionnaire.ts`).
 *
 * POURQUOI VÉRIFIER L'INSTANT ALORS QUE CAL.COM LE FERA AUSSI. Parce qu'une
 * requête refusée par le cockpit est un aller-retour payé à un tiers pour rien, et
 * surtout parce que rien n'oblige le client à renvoyer un créneau que nous lui
 * avons proposé : le champ arrive tel quel du navigateur. Le cockpit reste
 * l'autorité sur la disponibilité réelle, ce module écarte l'absurde.
 *
 * MODULE PUR. Ni réseau, ni `Date.now()`, ni `process.env`.
 */
import {
  DELAI_MAXIMAL_MS,
  DELAI_MINIMAL_MS,
  LIMITES,
  MOTIF_EMAIL,
  lireTelephone,
  normaliserTexte,
} from "@/lib/contact/validation";
import { estTypeClient, resoudreSujet } from "./config";
import { HORIZON_JOURS } from "./creneaux";
import { estDureePlausible } from "./durees";
import { LONGUEUR_LIGNE_MAX } from "./questionnaire";
import type { IdRendezVous } from "@/content/rendez-vous";

/** Longueur maximale de la ligne libre de la réservation. */
export const LONGUEUR_MESSAGE_MAX = LONGUEUR_LIGNE_MAX;

/**
 * Délai minimal entre maintenant et le créneau demandé.
 *
 * Le cockpit porte le vrai préavis (deux heures). Celui-ci est volontairement
 * PLUS PERMISSIF (une heure) : c'est un filtre à l'absurde, pas la politique
 * d'agenda d'Eliott, qui reste au cockpit.
 */
export const PREAVIS_MINIMAL_MS = 60 * 60 * 1000;

/**
 * INDICES DE ROBOT, PAS DES REFUS (2026-12-14). Le piège, le temps de
 * remplissage et l'horodatage ne refusent plus rien à eux seuls : le 09/12, le
 * remplissage automatique de Chrome a renseigné le champ piège en même temps
 * que le nom et l'e-mail d'un client, qui a été refusé quatre fois de suite
 * avec « Rechargez la page » et n'a jamais pu réserver. Une horloge de PC
 * déréglée fait de même avec l'horodatage. Le captcha, obligatoire sur cette
 * route (503 sans clef), reste la barrière ; ces indices sont journalisés.
 */
export type SignalRobot = "piege_rempli" | "trop_rapide" | "horodatage_invalide";

export interface ReservationValide {
  readonly type: IdRendezVous;
  /** Instant de début, normalisé en ISO 8601 UTC (ce qu'attend le cockpit). */
  readonly debutUtc: string;
  /** Minutes demandées ; absente = durée par défaut du type au cockpit. */
  readonly duree?: number;
  readonly nom: string;
  readonly email: string;
  /** Facultatif ; absent quand le prospect n'a rien saisi. Donnée personnelle. */
  /** Obligatoire au premier rendez-vous ; facultatif pour un client (`/rdv/client`). */
  readonly telephone?: string;
  /** Absent quand le prospect n'a rien écrit. */
  readonly message?: string;
}

export type MotifRejetReservation =
  | { readonly type: "corps_illisible" }
  | {
      readonly type: "champ_invalide";
      readonly champ:
        | "type"
        | "creneau"
        | "duree"
        | "nom"
        | "email"
        | "telephone"
        | "message";
      readonly raison: string;
    };

export type ResultatValidationReservation =
  | {
      readonly ok: true;
      readonly reservation: ReservationValide;
      /** Indices de robot relevés, journalisés par la route, jamais bloquants seuls. */
      readonly signaux: readonly SignalRobot[];
    }
  | { readonly ok: false; readonly motif: MotifRejetReservation };

export interface OptionsValidationReservation {
  /** Types RÉELLEMENT configurés, tels que résolus depuis l'environnement. */
  readonly typesAutorises: readonly IdRendezVous[];
  readonly maintenantMs: number;
}

function lireChaine(corps: Record<string, unknown>, clef: string): string {
  const brut = corps[clef];
  return typeof brut === "string" ? brut : "";
}

function surUneLigne(valeur: string): string {
  return normaliserTexte(valeur).replace(/\s+/g, " ");
}

export function validerReservation(
  corps: unknown,
  options: OptionsValidationReservation,
): ResultatValidationReservation {
  if (typeof corps !== "object" || corps === null || Array.isArray(corps)) {
    return { ok: false, motif: { type: "corps_illisible" } };
  }
  const champs = corps as Record<string, unknown>;

  const signaux: SignalRobot[] = [];
  if (lireChaine(champs, "referenceInterne").trim().length > 0) {
    signaux.push("piege_rempli");
  }
  const debutMs = champs.debutMs;
  const delaiMs =
    typeof debutMs === "number" && Number.isFinite(debutMs)
      ? options.maintenantMs - debutMs
      : Number.NaN;
  if (Number.isNaN(delaiMs) || delaiMs < 0 || delaiMs > DELAI_MAXIMAL_MS) {
    signaux.push("horodatage_invalide");
  } else if (delaiMs < DELAI_MINIMAL_MS) {
    signaux.push("trop_rapide");
  }

  /* Un sujet retiré se traduit : un onglet ouvert avant le 2026-10-31 l'envoie. */
  const type = resoudreSujet(champs.type);
  if (!type || !options.typesAutorises.includes(type)) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "type", raison: "hors_liste" },
    };
  }

  const debutBrut = surUneLigne(lireChaine(champs, "debut"));
  const instant = new Date(debutBrut);
  if (debutBrut.length === 0 || Number.isNaN(instant.getTime())) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "creneau", raison: "format" },
    };
  }
  const avance = instant.getTime() - options.maintenantMs;
  if (avance < PREAVIS_MINIMAL_MS) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "creneau", raison: "passe" },
    };
  }
  if (avance > (HORIZON_JOURS + 1) * 24 * 60 * 60 * 1000) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "creneau", raison: "hors_horizon" },
    };
  }

  // La durée n'est vérifiée ici qu'en forme : seule la route connaît les
  // options du type, lues au cockpit, et c'est elle qui tranche.
  const duree = champs.duree;
  if (duree !== undefined && duree !== null && !estDureePlausible(duree)) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "duree", raison: "format" },
    };
  }

  const nom = surUneLigne(lireChaine(champs, "nom"));
  if (nom.length < LIMITES.nom.min || nom.length > LIMITES.nom.max) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "nom", raison: "longueur" },
    };
  }

  const email = surUneLigne(lireChaine(champs, "email"));
  if (email.length < LIMITES.email.min || email.length > LIMITES.email.max) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "email", raison: "longueur" },
    };
  }
  if (!MOTIF_EMAIL.test(email)) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "email", raison: "format" },
    };
  }

  const telephone = lireTelephone(champs.telephone);
  if (!telephone.ok) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "telephone", raison: telephone.raison },
    };
  }
  // Obligatoire au premier rendez-vous : sans numéro, rien ne rattrape un
  // absent. Un client en cours n'a pas à le redonner (`/rdv/client`).
  if (!telephone.valeur && !estTypeClient(type)) {
    return { ok: false, motif: { type: "champ_invalide", champ: "telephone", raison: "requis" } };
  }

  const message = normaliserTexte(lireChaine(champs, "message"));
  if (message.length > LONGUEUR_MESSAGE_MAX) {
    return {
      ok: false,
      motif: { type: "champ_invalide", champ: "message", raison: "longueur" },
    };
  }

  return {
    ok: true,
    signaux,
    reservation: {
      type,
      // Le cockpit reçoit l'instant en UTC. `toISOString` le garantit quel que soit
      // le décalage écrit par le client (`+02:00` comme `Z`).
      debutUtc: instant.toISOString(),
      ...(estDureePlausible(duree) ? { duree } : {}),
      nom,
      email,
      ...(telephone.valeur ? { telephone: telephone.valeur } : {}),
      ...(message.length > 0 ? { message } : {}),
    },
  };
}
