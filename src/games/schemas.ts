import * as v from "valibot";

export const GameNameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty("A game name is required"),
);
