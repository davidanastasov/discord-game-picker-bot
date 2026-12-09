import { SlashCommandBuilder, time, userMention } from "discord.js";
import { literal, ok } from "../discord/reply";
import type { Command } from "./types";

export const list: Command = {
	data: new SlashCommandBuilder()
		.setName("list")
		.setDescription("List all the games added to the random game picker"),
	async execute(interaction, store) {
		const games = store.getAll(interaction.channelId);
		await ok(
			interaction,
			games
				.map(
					(game, i) =>
						`${i + 1}. ${literal(game.name)} (${userMention(game.createdBy)} · ${time(game.createdAt, "R")})`,
				)
				.join("\n"),
		);
	},
};
