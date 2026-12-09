import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { UserError } from "../shared/errors";

// Not COLLATE NOCASE: it only folds ASCII. Upper-then-lower also folds ς/Σ/σ and ß/SS alike.
export const foldCase = (name: string) => name.toUpperCase().toLowerCase();

/** createdBy is a Discord user ID; createdAt is Unix seconds. */
export type Game = { name: string; createdBy: string; createdAt: number };

/** Opens (creating if needed) the SQLite game store. Names must already be validated and trimmed. */
export const openGameStore = (path: string) => {
	if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });

	const db = new Database(path);
	db.run(`CREATE TABLE IF NOT EXISTS games (
		id         INTEGER PRIMARY KEY,
		channel_id TEXT NOT NULL,
		name       TEXT NOT NULL,
		name_key   TEXT NOT NULL,
		created_by TEXT NOT NULL,
		created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
		UNIQUE (channel_id, name_key)
	)`);

	const insert = db.query(
		"INSERT INTO games (channel_id, name, name_key, created_by) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
	);
	const deleteOne = db.query(
		"DELETE FROM games WHERE channel_id = ? AND name_key = ?",
	);
	const selectAll = db.query<Game, [string]>(
		"SELECT name, created_by AS createdBy, unixepoch(created_at) AS createdAt FROM games WHERE channel_id = ? ORDER BY id",
	);
	const deleteAll = db.query("DELETE FROM games WHERE channel_id = ?");

	return {
		/** createdBy is the Discord user ID of whoever added the game. */
		add(channelId: string, name: string, createdBy: string): void {
			if (
				insert.run(channelId, name, foldCase(name), createdBy).changes === 0
			) {
				throw new UserError("Game already added");
			}
		},

		remove(channelId: string, name: string): void {
			if (deleteOne.run(channelId, foldCase(name)).changes === 0) {
				throw new UserError("Game not found");
			}
		},

		/** Games in the order they were added; throws if the list is empty. */
		getAll(channelId: string): Game[] {
			const games = selectAll.all(channelId);
			if (games.length === 0) throw new UserError("No games added");
			return games;
		},

		/** Names in the order they were added; empty when there are none (for autocomplete). */
		names(channelId: string): string[] {
			return selectAll.all(channelId).map((game) => game.name);
		},

		/** Removes every game in the channel and returns how many were removed. */
		clear(channelId: string): number {
			return deleteAll.run(channelId).changes;
		},

		close(): void {
			db.close();
		},
	};
};

export type GameStore = ReturnType<typeof openGameStore>;
