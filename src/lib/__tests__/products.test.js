import { pickRandom, sortNewestFirst } from "@/lib/products";

jest.mock("@/lib/firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({}));

const ts = (millis) => ({ toMillis: () => millis });

describe("products helpers", () => {
  it("pickRandom returns the requested number of distinct items", () => {
    const items = Array.from({ length: 25 }, (_, i) => ({ id: `p${i}` }));
    const picked = pickRandom(items, 10);
    expect(picked).toHaveLength(10);
    expect(new Set(picked.map((item) => item.id)).size).toBe(10);
    picked.forEach((item) => expect(items).toContain(item));
  });

  it("pickRandom is random: a different random source gives a different pick", () => {
    const items = Array.from({ length: 25 }, (_, i) => i);
    expect(pickRandom(items, 10, () => 0)).not.toEqual(pickRandom(items, 10, () => 0.999));
  });

  it("pickRandom returns everything when there are fewer items than requested", () => {
    expect(pickRandom([1, 2, 3], 10)).toHaveLength(3);
  });

  it("sortNewestFirst orders by createdAt descending", () => {
    const sorted = sortNewestFirst([
      { id: "old", createdAt: ts(1) },
      { id: "new", createdAt: ts(3) },
      { id: "mid", createdAt: ts(2) },
    ]);
    expect(sorted.map((p) => p.id)).toEqual(["new", "mid", "old"]);
  });
});
