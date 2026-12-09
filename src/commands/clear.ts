import { ok } from "../discord/reply";
import type { Command } from "./types";

export const clear: Command = {
	name: "clear",
	description: "Clear all the games",
	async execute(message, _args, store) {
		const n = store.clear(message.channelId);
		await ok(message, `Removed ${n} game${n === 1 ? "" : "s"}!`);
	},
};
