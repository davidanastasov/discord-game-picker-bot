import { SlashCommandBuilder } from "discord.js";
import { literal, ok } from "../discord/reply";
import { pick } from "../games/picker";
import { steamPreview } from "../games/steam";
import type { Command } from "./types";

export const random: Command = {
	data: new SlashCommandBuilder()
		.setName("random")
		.setDescription("Pick a random game, optionally as best of N draws")
		.addIntegerOption((o) =>
			o
				.setName("n")
				.setDescription("Draw N times and pick the game drawn most often")
				.setMinValue(1)
				.setMaxValue(100),
		),
	async execute(interaction, store) {
		// Discord enforces 1..100 before the command reaches the bot.
		const tries = interaction.options.getInteger("n") ?? 1;
		const games = store.getAll(interaction.channelId);
		const picked = games[pick(games.length, tries)];
		if (!picked) throw new Error("pick returned an index outside the list");
		await ok(
			interaction,
			`Best of ${tries}\nPicked: **${literal(picked.name)}**`,
			steamPreview(picked.name, picked.steamAppId),
		);
	},
};
