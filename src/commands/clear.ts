import { SlashCommandBuilder } from "discord.js";
import { ok } from "../discord/reply";
import type { Command } from "./types";

export const clear: Command = {
	data: new SlashCommandBuilder()
		.setName("clear")
		.setDescription("Clear all the games"),
	async execute(interaction, store) {
		const n = store.clear(interaction.channelId);
		await ok(interaction, `Removed ${n} game${n === 1 ? "" : "s"}!`);
	},
};
