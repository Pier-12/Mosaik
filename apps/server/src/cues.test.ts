import { describe, expect, it } from "vitest";
import { mergeCue, pickActiveCue, pruneCues, type Cue } from "@mosaik/shared";

const solid = (id: string, startAt: number): Cue => ({
  id,
  type: "SOLID",
  params: { color: "#ffffff" },
  startAt,
});

describe("pickActiveCue", () => {
  it("ne renvoie rien avant la première consigne", () => {
    expect(pickActiveCue([solid("a", 100)], 99)).toBeNull();
  });

  it("renvoie la dernière consigne démarrée et ignore celles à venir", () => {
    const cues = [solid("a", 100), solid("b", 200), solid("c", 300)];
    expect(pickActiveCue(cues, 250)?.id).toBe("b");
    expect(pickActiveCue(cues, 100)?.id).toBe("a");
    expect(pickActiveCue(cues, 1000)?.id).toBe("c");
  });
});

describe("mergeCue", () => {
  it("trie par départ et remplace à identifiant égal", () => {
    const merged = mergeCue([solid("b", 200), solid("a", 100)], solid("c", 50));
    expect(merged.map((cue) => cue.id)).toEqual(["c", "a", "b"]);

    const replaced = mergeCue([solid("a", 100)], solid("a", 150));
    expect(replaced).toHaveLength(1);
    expect(replaced[0]?.startAt).toBe(150);
  });
});

describe("pruneCues", () => {
  it("garde la consigne en cours et celles à venir", () => {
    const cues = [solid("a", 100), solid("b", 200), solid("c", 300)];
    expect(pruneCues(cues, 250).map((cue) => cue.id)).toEqual(["b", "c"]);
    expect(pruneCues(cues, 50).map((cue) => cue.id)).toEqual(["a", "b", "c"]);
  });
});
