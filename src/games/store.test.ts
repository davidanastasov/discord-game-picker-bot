import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UserError } from "../shared/errors";
import { type GameStore, openGameStore } from "./store";

const A = "channel-a";
const B = "channel-b";

describe("game store", () => {
	let store: GameStore;
	beforeEach(() => {
		store = openGameStore(":memory:");
	});
	afterEach(() => store.close());

	test("lists are scoped per channel", () => {
		store.add(A, "Hades");
		store.add(B, "Hades");
		store.clear(B);
		expect(store.getAll(A)).toEqual(["Hades"]);
	});

	test("duplicates are rejected case-insensitively", () => {
		store.add(A, "Hades");
		expect(() => store.add(A, "hades")).toThrow(
			new UserError("Game already added"),
		);
	});

	test("duplicates are rejected case-insensitively for non-ASCII letters", () => {
		store.add(A, "Ōkami");
		expect(() => store.add(A, "ōKAMI")).toThrow(
			new UserError("Game already added"),
		);
	});

	test("case-insensitive matching folds Greek sigma and German sharp s", () => {
		store.add(A, "Σ");
		expect(() => store.add(A, "ς")).toThrow(
			new UserError("Game already added"),
		);
		store.add(A, "ΘΕΟΣ");
		store.remove(A, "θεοσ");
		store.add(A, "Straße");
		expect(() => store.add(A, "STRASSE")).toThrow(
			new UserError("Game already added"),
		);
		expect(store.getAll(A)).toEqual(["Σ", "Straße"]);
	});

	test("names are matched literally", () => {
		store.add(A, "C++");
		store.add(A, "Hades");
		expect(() => store.remove(A, ".*")).toThrow(
			new UserError("Game not found"),
		);
		expect(store.getAll(A)).toEqual(["C++", "Hades"]);
	});

	test("remove matches case-insensitively", () => {
		store.add(A, "Hades");
		store.remove(A, "HADES");
		expect(() => store.getAll(A)).toThrow(new UserError("No games added"));
	});

	test("removing a missing game fails", () => {
		expect(() => store.remove(A, "Celeste")).toThrow(
			new UserError("Game not found"),
		);
	});

	test("lists in insertion order", () => {
		store.add(A, "Hades");
		store.add(A, "Celeste");
		store.add(A, "Antichamber");
		expect(store.getAll(A)).toEqual(["Hades", "Celeste", "Antichamber"]);
	});

	test("empty list fails", () => {
		expect(() => store.getAll(A)).toThrow(new UserError("No games added"));
	});

	test("clear reports how many were removed", () => {
		store.add(A, "Hades");
		store.add(A, "Celeste");
		store.add(A, "Antichamber");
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
		first.add(A, "Hades");
		first.close();

		const second = openGameStore(path);
		expect(second.getAll(A)).toEqual(["Hades"]);
		second.close();
	});
});
