import { describe, expect, test } from "bun:test";
import { UserError } from "../shared/errors";
import { parse } from "../shared/validation";
import { GameNameSchema } from "./schemas";

describe("GameNameSchema", () => {
	test("trims surrounding whitespace", () => {
		expect(parse(GameNameSchema, "  Hollow Knight ")).toBe("Hollow Knight");
	});

	test("rejects empty and whitespace-only names", () => {
		for (const input of ["", "   "]) {
			expect(() => parse(GameNameSchema, input)).toThrow(
				new UserError("A game name is required"),
			);
		}
	});
});
