import { describe, expect, test } from "bun:test";
import { messageEchecInconnu, messageProtectionAbsente } from "./messages.ts";

describe("messages de la réservation", () => {
  test("donnent le téléphone et l'adresse de repli, et vouvoient le visiteur", () => {
    for (const message of [
      messageProtectionAbsente("contact@exemple.fr"),
      messageEchecInconnu("contact@exemple.fr"),
    ]) {
      expect(message).toContain("contact@exemple.fr");
      expect(message).toContain("Appelez-moi au 06 32 21 37 11");
      expect(message).not.toMatch(/\b(tu|ton|ta|tes|écris-moi)\b/iu);
    }
  });
});
