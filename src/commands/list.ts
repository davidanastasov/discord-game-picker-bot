import { ok } from "../discord/reply";
import type { Command } from "./types";

export const list: Command = {
	name: "list",
	description: "List all the games added to the random game picker",
	async execute(message, _args, store) {
		const names = store.getAll(message.channelId);
		await ok(message, names.map((name, i) => `${i + 1}. ${name}`).join("\n"));
	},
};
