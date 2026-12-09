import { EmbedBuilder, type Message } from "discord.js";

const send = async (message: Message, color: number, text: string) => {
	if (!message.channel.isSendable()) return;
	await message.channel.send({
		embeds: [new EmbedBuilder().setDescription(text).setColor(color)],
	});
};

export const ok = (message: Message, text: string) =>
	send(message, 0xffff00, text);

export const fail = (message: Message, text: string) =>
	send(message, 0xff0000, text);
