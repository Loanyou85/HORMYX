import { describe, expect, it } from "vitest";
import { activeDaysThisMonth, workoutsThisWeek } from "./activity";
import { tipOfDay } from "./tips";
import { weekStart } from "./dates";

describe("série bienveillante", () => {
  it("compte les jours distincts du mois en cours seulement", () => {
    const days = ["2027-02-27", "2027-03-01", "2027-03-01", "2027-03-04", "2027-03-10"];
    expect(activeDaysThisMonth("2027-03-10", days)).toBe(3);
  });
  it("un jour manqué ne remet pas à zéro", () => {
    expect(activeDaysThisMonth("2027-03-20", ["2027-03-01", "2027-03-15"])).toBe(2);
  });
  it("séances de la semaine (lundi → aujourd'hui)", () => {
    expect(weekStart("2027-03-10")).toBe("2027-03-08"); // mercredi -> lundi
    expect(workoutsThisWeek("2027-03-10", ["2027-03-07", "2027-03-08", "2027-03-10"])).toBe(2);
  });
});

describe("conseil du jour", () => {
  it("change d'un jour à l'autre et reste stable dans la journée", () => {
    const a = tipOfDay("sommeil", "2027-01-01", "2027-01-01");
    expect(tipOfDay("sommeil", "2027-01-01", "2027-01-01")).toBe(a);
    expect(tipOfDay("sommeil", "2027-01-01", "2027-01-02")).not.toBe(a);
  });
});
