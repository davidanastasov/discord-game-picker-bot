import * as v from "valibot";
import { UserError } from "./errors";

/** Validates input against a schema; invalid input throws a UserError with the first issue's message. */
export const parse = <S extends v.GenericSchema>(
	schema: S,
	input: unknown,
): v.InferOutput<S> => {
	const result = v.safeParse(schema, input);
	if (!result.success) throw new UserError(result.issues[0].message);
	return result.output;
};
