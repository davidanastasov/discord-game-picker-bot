import {
	type ChatInputCommandInteraction,
	EmbedBuilder,
	escapeMarkdown,
	MessageFlags,
} from "discord.js";

const embeds = (color: number, text: string) => [
	new EmbedBuilder().setDescription(text).setColor(color),
];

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
) => {
	await interaction.reply({ embeds: embeds(0xffff00, text) });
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
