/**
 * OPPOSITION À LA MESURE EXEMPTÉE, choisie sur la page Cookies.
 *
 * La mesure d'audience sans cookie tourne sans consentement parce que la CNIL
 * l'en dispense (délibération n° 2020-091, art. 5). Cette dispense suppose que
 * le visiteur soit informé et puisse s'y opposer. Les signaux « Ne pas suivre »
 * et Global Privacy Control du navigateur valaient déjà opposition ; cet
 * interrupteur la rend possible à tous, en un clic, sans réglage du navigateur.
 *
 * Stocké dans `localStorage` et non dans un cookie : il ne quitte jamais le
 * navigateur. Il ne contient qu'un drapeau, sans date ni identifiant : c'est
 * lui-même un traceur exempté, puisqu'il ne sert qu'à respecter un choix.
 */
export const OPPOSITION_STORAGE_KEY = "eb-opposition-mesure";

const listeners = new Set<() => void>();

export function lireOpposition(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(OPPOSITION_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function ecrireOpposition(oppose: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (oppose) window.localStorage.setItem(OPPOSITION_STORAGE_KEY, "1");
    else window.localStorage.removeItem(OPPOSITION_STORAGE_KEY);
  } catch {
    // Stockage refusé (navigation privée stricte) : le choix vaut pour la page.
  }
  for (const listener of listeners) listener();
}

export function abonnerOpposition(listener: () => void): () => void {
  listeners.add(listener);
  const surStockage = (event: StorageEvent) => {
    if (event.key === OPPOSITION_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", surStockage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", surStockage);
  };
}

export const oppositionServeur = (): boolean => false;
