import { SlashCommandBuilder } from "discord.js";
import { literal, ok } from "../discord/reply";
import { GameNameSchema } from "../games/schemas";
import { foldCase } from "../games/store";
import { parse } from "../shared/validation";
import type { Command } from "./types";

// Discord rejects more than 25 autocomplete choices.
const MAX_CHOICES = 25;

export const remove: Command = {
	data: new SlashCommandBuilder()
		.setName("remove")
		.setDescription("Remove a game from the list by its name")
		.addStringOption((o) =>
			o
				.setName("name")
				.setDescription("The game to remove")
				.setRequired(true)
				.setAutocomplete(true),
		),
	async execute(interaction, store) {
		const name = parse(
			GameNameSchema,
			interaction.options.getString("name", true),
		);
		store.remove(interaction.channelId, name);
		await ok(interaction, `${literal(name)} has been removed`);
	},
	async autocomplete(interaction, store) {
		const query = foldCase(interaction.options.getFocused().trim());
		const choices = store
			.names(interaction.channelId)
			.filter((name) => foldCase(name).includes(query))
			.slice(0, MAX_CHOICES)
			.map((name) => ({ name, value: name }));
		await interaction.respond(choices);
	},
};
