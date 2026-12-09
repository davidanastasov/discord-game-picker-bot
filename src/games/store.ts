import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { UserError } from "../shared/errors";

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

	// Not COLLATE NOCASE: it only folds ASCII. Upper-then-lower also folds ς/Σ/σ and ß/SS alike.
	const key = (name: string) => name.toUpperCase().toLowerCase();

	const insert = db.query(
		"INSERT INTO games (channel_id, name, name_key, created_by) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
	);
	const deleteOne = db.query(
		"DELETE FROM games WHERE channel_id = ? AND name_key = ?",
	);
	const selectAll = db.query<{ name: string }, [string]>(
		"SELECT name FROM games WHERE channel_id = ? ORDER BY id",
	);
	const deleteAll = db.query("DELETE FROM games WHERE channel_id = ?");

	return {
		/** createdBy is the Discord user ID of whoever added the game. */
		add(channelId: string, name: string, createdBy: string): void {
			if (insert.run(channelId, name, key(name), createdBy).changes === 0) {
				throw new UserError("Game already added");
			}
		},

		remove(channelId: string, name: string): void {
			if (deleteOne.run(channelId, key(name)).changes === 0) {
				throw new UserError("Game not found");
			}
		},

		/** Names in the order they were added; throws if the list is empty. */
		getAll(channelId: string): string[] {
			const names = selectAll.all(channelId).map((row) => row.name);
			if (names.length === 0) throw new UserError("No games added");
			return names;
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
