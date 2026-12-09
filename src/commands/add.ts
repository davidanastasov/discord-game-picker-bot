import { SlashCommandBuilder } from "discord.js";
import { literal, ok } from "../discord/reply";
import { GameNameSchema } from "../games/schemas";
import { parse } from "../shared/validation";
import type { Command } from "./types";

export const add: Command = {
	data: new SlashCommandBuilder()
		.setName("add")
		.setDescription("Add a game to the random game picker")
		.addStringOption((o) =>
			o.setName("name").setDescription("The game to add").setRequired(true),
		),
	async execute(interaction, store) {
		const name = parse(
			GameNameSchema,
			interaction.options.getString("name", true),
		);
		store.add(interaction.channelId, name, interaction.user.id);
		await ok(interaction, `Added ${literal(name)} to the poll`);
	},
};
