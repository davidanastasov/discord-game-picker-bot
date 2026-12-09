import * as v from "valibot";

export const GameNameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty("A game name is required"),
);

const TRIES_MESSAGE = "N must be between 1 and 100";

/** Best-of-N count for /random: digits only, 1..100, defaults to 1 when omitted. */
export const TriesSchema = v.optional(
	v.pipe(
		v.string(),
		v.regex(/^\d+$/, TRIES_MESSAGE),
		v.transform(Number),
		v.minValue(1, TRIES_MESSAGE),
		v.maxValue(100, TRIES_MESSAGE),
	),
	"1",
);
