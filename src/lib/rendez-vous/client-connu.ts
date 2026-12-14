/**
 * Le client d'un lien de rendez-vous personnel (`/rdv/client?c=<jeton>`,
 * demande d'Eliott du 2026-12-14) : il ne retape pas ce qu'Eliott sait déjà.
 *
 * LE NAVIGATEUR NE REÇOIT NI L'ADRESSE NI LE NUMÉRO. La page montre le nom et
 * une adresse masquée ; à l'envoi, notre route relit le client au cockpit et
 * complète elle-même ce que le formulaire n'a pas envoyé. Un lien transféré ne
 * livre donc à son lecteur que le nom de son destinataire.
 *
 * Module pur, sans `fetch` : la lecture au cockpit vit dans `cockpit.ts`.
 */
import { lireTelephone } from "@/lib/contact/validation";

/** Jeton du cockpit : 44 octets en base64url (`lien-client.ts` du cockpit). */
const MOTIF_JETON_CLIENT = /^[\w-]{59}$/;

export function estJetonClient(valeur: unknown): valeur is string {
  return typeof valeur === "string" && MOTIF_JETON_CLIENT.test(valeur);
}

/** Ce que le cockpit dit du client. */
export interface ClientConnu {
  readonly nom: string;
  readonly email: string | null;
  readonly telephone: string | null;
  readonly entreprise: string;
}

/** Ce que la page transmet au formulaire : rien qui permette de joindre le client. */
export interface ClientAffiche {
  readonly nom: string;
  readonly entreprise: string;
  readonly emailMasque: string;
}

const texte = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Relit la réponse de `GET /api/rdv/client/[jeton]`, `undefined` si elle ne tient pas. */
export function lireClientConnu(charge: unknown): ClientConnu | undefined {
  if (typeof charge !== "object" || charge === null) return undefined;
  const o = charge as Record<string, unknown>;
  const nom = texte(o.nom);
  const entreprise = texte(o.entreprise);
  if (!nom || !entreprise) return undefined;
  return { nom: nom.slice(0, 120), entreprise: entreprise.slice(0, 200), email: texte(o.email), telephone: texte(o.telephone) };
}

/** `paule@lien-rdv.fr` → `p•••@lien-rdv.fr`. */
export function masquerEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "•••";
  return `${email[0]}•••${email.slice(at)}`;
}

/** Sans adresse connue, le client la tape : le formulaire reste ordinaire. */
export function clientAffiche(client: ClientConnu | undefined): ClientAffiche | undefined {
  if (!client?.email) return undefined;
  return { nom: client.nom, entreprise: client.entreprise, emailMasque: masquerEmail(client.email) };
}

/** Le prénom pour le chapeau : le premier mot du nom. */
export function prenom(nom: string): string {
  return nom.trim().split(/\s+/)[0] || nom;
}

const vide = (v: unknown) => typeof v !== "string" || v.trim() === "";

/**
 * Complète un corps de réservation avec ce que le cockpit sait, SEULEMENT si
 * le formulaire n'a envoyé ni nom ni adresse : c'est le client du lien. S'il
 * a tapé une identité (« Ce n'est pas vous ? »), rien n'est complété, pas même
 * le numéro : celui du client ne doit jamais partir sous le nom d'un tiers. Le
 * numéro ne se reprend que s'il passe notre propre validation.
 */
export function completerIdentite(corps: unknown, client: ClientConnu): unknown {
  if (typeof corps !== "object" || corps === null) return corps;
  const o = corps as Record<string, unknown>;
  if (!vide(o.nom) || !vide(o.email)) return corps;
  const tel = client.telephone ? lireTelephone(client.telephone) : undefined;
  return {
    ...o,
    nom: client.nom,
    ...(client.email ? { email: client.email } : {}),
    ...(vide(o.telephone) && tel?.ok && tel.valeur ? { telephone: tel.valeur } : {}),
  };
}
