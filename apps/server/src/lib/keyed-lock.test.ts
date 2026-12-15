import { describe, expect, it } from "vitest";
import { KeyedLock } from "./keyed-lock";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("KeyedLock", () => {
  it("exécute les tâches d'une même clé l'une après l'autre", async () => {
    const lock = new KeyedLock();
    const order: string[] = [];

    const first = lock.run("k", async () => {
      order.push("début A");
      await wait(20);
      order.push("fin A");
    });
    const second = lock.run("k", async () => {
      order.push("début B");
      order.push("fin B");
    });

    await Promise.all([first, second]);
    expect(order).toEqual(["début A", "fin A", "début B", "fin B"]);
  });

  it("laisse deux clés différentes tourner en parallèle", async () => {
    const lock = new KeyedLock();
    const order: string[] = [];

    const first = lock.run("a", async () => {
      order.push("début A");
      await wait(20);
      order.push("fin A");
    });
    const second = lock.run("b", async () => {
      order.push("début B");
    });

    await Promise.all([first, second]);
    expect(order).toEqual(["début A", "début B", "fin A"]);
  });

  it("continue après une tâche en erreur", async () => {
    const lock = new KeyedLock();

    const failing = lock.run("k", async () => {
      throw new Error("échec");
    });
    const next = lock.run("k", async () => "suite");

    await expect(failing).rejects.toThrow("échec");
    await expect(next).resolves.toBe("suite");
  });
});
