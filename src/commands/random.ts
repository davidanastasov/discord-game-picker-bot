import { ok } from "../discord/reply";
import { pick } from "../games/picker";
import { TriesSchema } from "../games/schemas";
import { parse } from "../shared/validation";
import type { Command } from "./types";

export const random: Command = {
	name: "random",
	description: "Pick a random game, optionally as best of N draws",
	async execute(message, args, store) {
		const tries = parse(TriesSchema, args[0]);
		const games = store.getAll(message.channelId);
		const picked = games[pick(games.length, tries)];
		await ok(message, `Best of ${tries}\nPicked: **${picked}**`);
	},
};
