import { describe, expect, test } from "bun:test";
import { UserError } from "../shared/errors";
import { parse } from "../shared/validation";
import { GameNameSchema, TriesSchema } from "./schemas";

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

describe("TriesSchema", () => {
	test("defaults to 1 when omitted", () => {
		expect(parse(TriesSchema, undefined)).toBe(1);
	});

	test("accepts whole numbers from 1 to 100", () => {
		expect(parse(TriesSchema, "1")).toBe(1);
		expect(parse(TriesSchema, "100")).toBe(100);
	});

	test("rejects out-of-range and non-integer values", () => {
		for (const input of ["0", "101", "abc", "2.5", "-1", ""]) {
			expect(() => parse(TriesSchema, input)).toThrow(
				new UserError("N must be between 1 and 100"),
			);
		}
	});
});
