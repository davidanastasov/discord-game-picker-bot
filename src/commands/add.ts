import { SlashCommandBuilder, userMention } from "discord.js";
import { literal, ok } from "../discord/reply";
import { GameNameSchema } from "../games/schemas";
import {
	fromChoice,
	gameName,
	searchGames,
	steamPreview,
	toChoice,
} from "../games/steam";
import { parse } from "../shared/validation";
import type { Command } from "./types";

export const add: Command = {
	data: new SlashCommandBuilder()
		.setName("add")
		.setDescription("Add a game to the random game picker")
		.addStringOption((o) =>
			o
				.setName("name")
				.setDescription(
					"The game to add: pick a Steam suggestion or type any name",
				)
				.setRequired(true)
				.setAutocomplete(true),
		),
	async execute(interaction, store) {
		const value = interaction.options.getString("name", true);
		// A chosen suggestion submits "steam:<id>"; anything else is free text.
		const steamAppId = fromChoice(value);
		const name = parse(
			GameNameSchema,
			steamAppId === null ? value : await gameName(steamAppId),
		);
		store.add(interaction.channelId, name, interaction.user.id, steamAppId);
		await ok(
			interaction,
			`Added ${literal(name)} to the poll by ${userMention(interaction.user.id)}`,
			steamPreview(name, steamAppId),
		);
	},
	async autocomplete(interaction) {
		const games = await searchGames(interaction.options.getFocused());
		await interaction.respond(games.map(toChoice));
	},
};
