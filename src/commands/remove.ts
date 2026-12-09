import { ok } from "../discord/reply";
import { GameNameSchema } from "../games/schemas";
import { parse } from "../shared/validation";
import type { Command } from "./types";

export const remove: Command = {
	name: "remove",
	description: "Remove a game from the list by its name",
	async execute(message, args, store) {
		const name = parse(GameNameSchema, args.join(" "));
		store.remove(message.channelId, name);
		await ok(message, `${name} has been removed`);
	},
};
