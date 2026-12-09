import { randomInt } from "node:crypto";

/** Returns a uniformly random integer in [0, max). */
export type Rand = (max: number) => number;

/**
 * Makes n draws (with replacement) among count games and returns the index drawn most often.
 * Ties are broken uniformly at random.
 */
export const pick = (
	count: number,
	n: number,
	rand: Rand = randomInt,
): number => {
	const tally = new Array<number>(count).fill(0);
	for (let i = 0; i < n; i++) {
		const drawn = rand(count);
		tally[drawn] = (tally[drawn] ?? 0) + 1;
	}

	const best = Math.max(...tally);
	const tied = tally.flatMap((votes, index) => (votes === best ? [index] : []));
	return tied[rand(tied.length)] ?? 0;
};
