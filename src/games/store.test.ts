import { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UserError } from "../shared/errors";
import { type GameStore, openGameStore } from "./store";

const A = "channel-a";
const B = "channel-b";
const USER = "user-1";

describe("game store", () => {
	let store: GameStore;
	beforeEach(() => {
		store = openGameStore(":memory:");
	});
	afterEach(() => store.close());

	test("lists are scoped per channel", () => {
		store.add(A, "Hades", USER);
		store.add(B, "Hades", USER);
		store.clear(B);
		expect(store.names(A)).toEqual(["Hades"]);
	});

	test("duplicates are rejected case-insensitively", () => {
		store.add(A, "Hades", USER);
		expect(() => store.add(A, "hades", USER)).toThrow(
			new UserError("Game already added"),
		);
	});

	test("duplicates are rejected case-insensitively for non-ASCII letters", () => {
		store.add(A, "Ōkami", USER);
		expect(() => store.add(A, "ōKAMI", USER)).toThrow(
			new UserError("Game already added"),
		);
	});

	test("case-insensitive matching folds Greek sigma and German sharp s", () => {
		store.add(A, "Σ", USER);
		expect(() => store.add(A, "ς", USER)).toThrow(
			new UserError("Game already added"),
		);
		store.add(A, "ΘΕΟΣ", USER);
		store.remove(A, "θεοσ");
		store.add(A, "Straße", USER);
		expect(() => store.add(A, "STRASSE", USER)).toThrow(
			new UserError("Game already added"),
		);
		expect(store.names(A)).toEqual(["Σ", "Straße"]);
	});

	test("names are matched literally", () => {
		store.add(A, "C++", USER);
		store.add(A, "Hades", USER);
		expect(() => store.remove(A, ".*")).toThrow(
			new UserError("Game not found"),
		);
		expect(store.names(A)).toEqual(["C++", "Hades"]);
	});

	test("remove matches case-insensitively", () => {
		store.add(A, "Hades", USER);
		store.remove(A, "HADES");
		expect(() => store.getAll(A)).toThrow(new UserError("No games added"));
	});

	test("removing a missing game fails", () => {
		expect(() => store.remove(A, "Celeste")).toThrow(
			new UserError("Game not found"),
		);
	});

	test("lists in insertion order with who added each game and when", () => {
		const before = Math.floor(Date.now() / 1000);
		store.add(A, "Hades", USER);
		store.add(A, "Celeste", "user-2");
		store.add(A, "Antichamber", USER);
		const games = store.getAll(A);
		expect(games.map((g) => [g.name, g.createdBy])).toEqual([
			["Hades", USER],
			["Celeste", "user-2"],
			["Antichamber", USER],
		]);
		for (const { createdAt } of games) {
			expect(createdAt).toBeGreaterThanOrEqual(before - 1);
			expect(createdAt).toBeLessThanOrEqual(before + 2);
		}
	});

	test("names is empty instead of failing, and scoped per channel", () => {
		expect(store.names(A)).toEqual([]);
		store.add(B, "Hades", USER);
		expect(store.names(A)).toEqual([]);
		expect(store.names(B)).toEqual(["Hades"]);
	});

	test("empty list fails", () => {
		expect(() => store.getAll(A)).toThrow(new UserError("No games added"));
	});

	test("clear reports how many were removed", () => {
		store.add(A, "Hades", USER);
		store.add(A, "Celeste", USER);
		store.add(A, "Antichamber", USER);
		expect(store.clear(A)).toBe(3);
		expect(store.clear(A)).toBe(0);
	});
});

describe("game store on disk", () => {
	let dir: string;
	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "game-store-"));
	});
	afterEach(() => rmSync(dir, { recursive: true, force: true }));

	test("creates missing parent directories and keeps games across reopen", () => {
		const path = join(dir, "nested", "games.db");
		const first = openGameStore(path);
		first.add(A, "Hades", USER);
		first.close();

		const second = openGameStore(path);
		expect(second.names(A)).toEqual(["Hades"]);
		second.close();

		const row = new Database(path, { readonly: true })
			.query("SELECT created_by, created_at FROM games")
			.get() as { created_by: string; created_at: string };
		expect(row.created_by).toBe(USER);
		expect(row.created_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
	});
});
