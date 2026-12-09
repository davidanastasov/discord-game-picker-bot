import {
	ContainerBuilder,
	SectionBuilder,
	SlashCommandBuilder,
	TextDisplayBuilder,
	ThumbnailBuilder,
	time,
	userMention,
} from "discord.js";
import { literal, OK_COLOR, okLayout } from "../discord/reply";
import { posterUrl } from "../games/steam";
import type { Game } from "../games/store";
import type { Command } from "./types";

// A message holds at most 40 components: frame + heading + 12 rows of 3 (section, text, image) + overflow text = 39.
const ROWS = 12;
// Discord's limit for a thumbnail's alt text.
const MAX_ALT = 1024;

const byline = (game: Game) =>
	`${userMention(game.createdBy)} · ${time(game.createdAt, "R")}`;

/** A game's row: its name, then when it was added and who added it in small grey text, one per line, with its cover beside them. */
const row = (container: ContainerBuilder, game: Game) => {
	const text = new TextDisplayBuilder().setContent(
		`**${literal(game.name)}**\n-# ${time(game.createdAt, "R")}\n-# By ${userMention(game.createdBy)}`,
	);
	if (game.steamAppId === null) {
		container.addTextDisplayComponents(text);
		return;
	}
	container.addSectionComponents(
		new SectionBuilder()
			.addTextDisplayComponents(text)
			.setThumbnailAccessory(
				new ThumbnailBuilder()
					.setURL(posterUrl(game.steamAppId))
					.setDescription(game.name.slice(0, MAX_ALT)),
			),
	);
};

export const list: Command = {
	data: new SlashCommandBuilder()
		.setName("list")
		.setDescription("List all the games added to the random game picker"),
	async execute(interaction, store) {
		const games = store.getAll(interaction.channelId);
		const container = new ContainerBuilder()
			.setAccentColor(OK_COLOR)
			.addTextDisplayComponents((t) =>
				t.setContent(`### Games on this list (${games.length})`),
			);
		for (const game of games.slice(0, ROWS)) row(container, game);

		const rest = games.slice(ROWS);
		if (rest.length > 0) {
			container.addTextDisplayComponents((t) =>
				t.setContent(
					[
						`...and ${rest.length} more`,
						...rest.map((game) => `${literal(game.name)} (${byline(game)})`),
					].join("\n"),
				),
			);
		}
		await okLayout(interaction, container);
	},
};
