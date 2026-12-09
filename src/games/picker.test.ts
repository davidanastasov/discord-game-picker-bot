import { describe, expect, test } from "bun:test";
import { pick, type Rand } from "./picker";

/** A fake RNG that returns the given values in order and records each max it was called with. */
const scripted = (values: number[]) => {
	const maxes: number[] = [];
	const rand: Rand = (max) => {
		maxes.push(max);
		const value = values.shift();
		if (value === undefined) throw new Error("rand called too often");
		return value;
	};
	return { rand, maxes };
};

describe("pick", () => {
	test("a single game is always picked", () => {
		for (let i = 0; i < 50; i++) expect(pick(1, 3)).toBe(0);
	});

	test("the most drawn game wins", () => {
		const { rand, maxes } = scripted([2, 2, 0, 0]);
		expect(pick(3, 3, rand)).toBe(2);
		expect(maxes).toEqual([3, 3, 3, 1]);
	});

	test("ties are broken randomly among the tied games only", () => {
		// Draws 0 and 1 once each (game 2 never), then the tie-break chooses among [0, 1].
		const first = scripted([0, 1, 0]);
		expect(pick(3, 2, first.rand)).toBe(0);
		const second = scripted([0, 1, 1]);
		expect(pick(3, 2, second.rand)).toBe(1);
		expect(second.maxes.at(-1)).toBe(2);
	});

	test("results stay in range with the real RNG", () => {
		for (let i = 0; i < 200; i++) {
			const index = pick(4, 5);
			expect(index).toBeGreaterThanOrEqual(0);
			expect(index).toBeLessThan(4);
		}
	});
});
