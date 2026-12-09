import { ok } from "../discord/reply";
import { GameNameSchema } from "../games/schemas";
import { parse } from "../shared/validation";
import type { Command } from "./types";

export const add: Command = {
	name: "add",
	description: "Add a game to the random game picker",
	async execute(message, args, store) {
		const name = parse(GameNameSchema, args.join(" "));
		store.add(message.channelId, name, message.author.id);
		await ok(message, `Added ${name} to the poll`);
	},
};
