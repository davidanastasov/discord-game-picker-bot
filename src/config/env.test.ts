import { describe, expect, test } from "bun:test";
import { loadConfig } from "./env";

describe("loadConfig", () => {
	test("missing token names DISCORD_TOKEN", () => {
		expect(() => loadConfig({})).toThrow("DISCORD_TOKEN is required");
	});

	test("empty or whitespace-only token is rejected", () => {
		expect(() => loadConfig({ DISCORD_TOKEN: "" })).toThrow(
			"DISCORD_TOKEN is required",
		);
		expect(() => loadConfig({ DISCORD_TOKEN: "   " })).toThrow(
			"DISCORD_TOKEN is required",
		);
	});

	test("lists every problem", () => {
		expect(() => loadConfig({ DB_PATH: "" })).toThrow(
			/DISCORD_TOKEN is required[\s\S]*DB_PATH must not be empty/,
		);
	});

	test("defaults DB_PATH", () => {
		expect(loadConfig({ DISCORD_TOKEN: "t" })).toEqual({
			token: "t",
			dbPath: "./data/games.db",
		});
	});

	test("uses a custom DB_PATH", () => {
		expect(
			loadConfig({ DISCORD_TOKEN: "t", DB_PATH: "/data/games.db" }).dbPath,
		).toBe("/data/games.db");
	});
});
