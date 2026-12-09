import { describe, expect, test } from "bun:test";
import * as v from "valibot";
import { UserError } from "./errors";
import { parse } from "./validation";

const Schema = v.pipe(
	v.string(),
	v.trim(),
	v.minLength(2, "Too short"),
	v.transform((s) => s.length),
);

describe("parse", () => {
	test("returns the typed output for valid input", () => {
		expect(parse(Schema, "  abc ")).toBe(3);
	});

	test("throws UserError with the schema's message for invalid input", () => {
		expect(() => parse(Schema, " a ")).toThrow(new UserError("Too short"));
		expect(() => parse(Schema, " a ")).toThrow(UserError);
	});
});
