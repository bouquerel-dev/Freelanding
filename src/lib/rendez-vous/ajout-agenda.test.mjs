import { describe, expect, it } from "bun:test";
import { adresseIcs, lienGoogleAgenda, lienOutlook, lireRendezVousConfirme } from "./ajout-agenda.ts";

const RDV = {
  titre: "Premier échange avec Eliott Bouquerel",
  debut: "2026-12-22T09:00:00.000Z",
  fin: "2026-12-22T09:30:00.000Z",
  lienMeet: "https://meet.google.com/abc-defg-hij",
  lienGestion: `https://eliottbouquerel.fr/rdv/gerer/${"j".repeat(43)}`,
};

describe("ajout à l’agenda", () => {
  it("Google Agenda : titre, heures en UTC, visio et page de gestion", () => {
    const url = new URL(lienGoogleAgenda(RDV));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20261222T090000Z/20261222T093000Z");
    expect(url.searchParams.get("location")).toBe(RDV.lienMeet);
    expect(url.searchParams.get("details")).toContain(RDV.lienGestion);
  });

  it("Outlook : début et fin en ISO", () => {
    const url = new URL(lienOutlook(RDV));
    expect(url.searchParams.get("startdt")).toBe(RDV.debut);
    expect(url.searchParams.get("enddt")).toBe(RDV.fin);
    expect(url.searchParams.get("subject")).toBe(RDV.titre);
  });

  it("le fichier .ics se lit, sans visio quand il n’y en a pas", () => {
    const ics = decodeURIComponent(adresseIcs(RDV).replace("data:text/calendar;charset=utf-8,", ""));
    expect(ics).toContain("\r\nDTSTART:20261222T090000Z\r\nDTEND:20261222T093000Z\r\n");
    expect(ics).toContain("LOCATION:https://meet.google.com/abc-defg-hij");
    const sans = decodeURIComponent(adresseIcs({ ...RDV, lienMeet: null }));
    expect(sans).not.toContain("LOCATION");
    expect(sans).not.toContain("Visio");
  });

  it("relit la réponse de la réservation, et rien si elle ne tient pas", () => {
    const rendezVous = { debut: RDV.debut, fin: RDV.fin, lienMeet: RDV.lienMeet, jetonGestion: "j".repeat(43) };
    expect(lireRendezVousConfirme({ ok: true, rendezVous })).toEqual(rendezVous);
    expect(lireRendezVousConfirme({ ok: true })).toBeUndefined();
    expect(lireRendezVousConfirme(null)).toBeUndefined();
    expect(lireRendezVousConfirme({ ok: true, rendezVous: { ...rendezVous, jetonGestion: "../x" } })).toBeUndefined();
    expect(lireRendezVousConfirme({ ok: true, rendezVous: { ...rendezVous, lienMeet: "javascript:alert(1)" } })?.lienMeet).toBeNull();
  });
});
