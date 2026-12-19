/**
 * Repères de protéines par portion courante (valeurs moyennes arrondies, d'après
 * la table Ciqual de l'Anses). À faire valider par la diététicienne partenaire.
 */
export const FOOD_REFS = [
  { label: "2 œufs", g: 13 },
  { label: "Blanc de poulet (100 g)", g: 30 },
  { label: "Poisson (120 g)", g: 25 },
  { label: "Thon en boîte (100 g)", g: 25 },
  { label: "Fromage blanc (150 g)", g: 11 },
  { label: "Yaourt nature", g: 5 },
  { label: "Lentilles cuites (150 g)", g: 13 },
  { label: "Tofu (100 g)", g: 13 },
  { label: "Fromage (30 g)", g: 8 },
  { label: "Jambon (2 tranches)", g: 17 },
] as const;
