/**
 * Ajouter un rendez-vous à son agenda : liens Google Agenda et Outlook,
 * fichier `.ics` pour Apple Calendar et les autres. Pur, sans réseau. Servi
 * par l'écran de confirmation et par la page de gestion, où mène le seul lien
 * du mail : des liens d'agenda tiers dans le mail le faisaient classer en Spam.
 */

export const TITRE_AGENDA = "Rendez-vous avec Eliott Bouquerel";

export interface RdvAgenda {
  readonly titre: string;
  readonly debut: string;
  readonly fin: string;
  readonly lienMeet: string | null;
  /** Adresse complète de la page « déplacer ou annuler ». */
  readonly lienGestion: string;
}

/** `20261103T090000Z` : l'instant en UTC, sans séparateurs. */
const utc = (iso: string): string =>
  new Date(iso).toISOString().replaceAll(/[-:]/g, "").replace(/\.\d{3}/, "");

function description(r: RdvAgenda): string {
  return [r.lienMeet ? `Visio : ${r.lienMeet}` : "", `Déplacer ou annuler : ${r.lienGestion}`]
    .filter(Boolean)
    .join("\n");
}

const echapper = (t: string): string =>
  t.replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replaceAll(/\r?\n/g, "\\n");

export function lienGoogleAgenda(r: RdvAgenda): string {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: r.titre,
    dates: `${utc(r.debut)}/${utc(r.fin)}`,
    details: description(r),
  });
  if (r.lienMeet) p.set("location", r.lienMeet);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export function lienOutlook(r: RdvAgenda): string {
  const p = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: r.titre,
    startdt: new Date(r.debut).toISOString(),
    enddt: new Date(r.fin).toISOString(),
    body: description(r),
  });
  if (r.lienMeet) p.set("location", r.lienMeet);
  return `https://outlook.live.com/calendar/0/action/compose?${p.toString()}`;
}

/** Le fichier `.ics`, en adresse `data:` qu'un lien « télécharger » ouvre sans serveur. */
export function adresseIcs(r: RdvAgenda, maintenant = new Date()): string {
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eliott Bouquerel//Rendez-vous//FR",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${utc(r.debut)}-${r.lienGestion.slice(-12)}@eliottbouquerel.fr`,
    `DTSTAMP:${utc(maintenant.toISOString())}`,
    `DTSTART:${utc(r.debut)}`,
    `DTEND:${utc(r.fin)}`,
    `SUMMARY:${echapper(r.titre)}`,
    `DESCRIPTION:${echapper(description(r))}`,
    ...(r.lienMeet ? [`LOCATION:${echapper(r.lienMeet)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

/** Le rendez-vous rendu par `POST /api/rendez-vous`, ou rien s'il manque l'heure ou le jeton. */
export interface RendezVousConfirme {
  readonly debut: string;
  readonly fin: string;
  readonly lienMeet: string | null;
  readonly jetonGestion: string;
}

export function lireRendezVousConfirme(charge: unknown): RendezVousConfirme | undefined {
  if (typeof charge !== "object" || charge === null) return undefined;
  const brut = (charge as Record<string, unknown>).rendezVous;
  if (typeof brut !== "object" || brut === null) return undefined;
  const r = brut as Record<string, unknown>;
  const instant = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
  if (!instant(r.debut) || !instant(r.fin) || typeof r.jetonGestion !== "string" || !/^[\w-]{43}$/.test(r.jetonGestion)) {
    return undefined;
  }
  const lienMeet = typeof r.lienMeet === "string" && r.lienMeet.startsWith("https://") ? r.lienMeet : null;
  return { debut: r.debut, fin: r.fin, lienMeet, jetonGestion: r.jetonGestion };
}
