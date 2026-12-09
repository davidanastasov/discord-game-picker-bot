import {
	type ChatInputCommandInteraction,
	type ContainerBuilder,
	EmbedBuilder,
	escapeMarkdown,
	MessageFlags,
} from "discord.js";

/** The accent colour of every successful reply. */
export const OK_COLOR = 0xffff00;

/** Embed extras for a game with a Steam page: a title linking to the store and its cover. */
export type Preview = { title: string; url: string; image: string };

const embeds = (color: number, text: string, preview?: Preview) => {
	const embed = new EmbedBuilder().setDescription(text).setColor(color);
	if (preview) {
		embed.setTitle(preview.title).setURL(preview.url).setImage(preview.image);
	}
	return [embed];
};

/** Shows user-supplied text as typed, not as Discord formatting. */
export const literal = (text: string) =>
	escapeMarkdown(text, {
		heading: true,
		bulletedList: true,
		numberedList: true,
		maskedLink: true,
	});

/** Replies to the whole channel. */
export const ok = async (
	interaction: ChatInputCommandInteraction,
	text: string,
	preview?: Preview,
) => {
	await interaction.reply({ embeds: embeds(OK_COLOR, text, preview) });
};

/** Replies to the whole channel in Discord's component layout. Mentions in it never notify anyone. */
export const okLayout = async (
	interaction: ChatInputCommandInteraction,
	container: ContainerBuilder,
) => {
	await interaction.reply({
		components: [container],
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: { parse: [] },
	});
};

/** Replies only to the user who ran the command. */
export const fail = async (
	interaction: ChatInputCommandInteraction,
	text: string,
) => {
	const payload = {
		embeds: embeds(0xff0000, text),
		flags: MessageFlags.Ephemeral,
	} as const;
	await (interaction.replied || interaction.deferred
		? interaction.followUp(payload)
		: interaction.reply(payload));
};
