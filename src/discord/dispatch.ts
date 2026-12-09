import type { Message } from "discord.js";
import { commands } from "../commands";
import type { GameStore } from "../games/store";
import { UserError } from "../shared/errors";
import { fail } from "./reply";

const PREFIX = "/";

/** Routes "/name args..." messages from non-bot users to their command and reports failures. */
export const createMessageHandler =
	(store: GameStore) => async (message: Message) => {
		if (message.author.bot || !message.content.startsWith(PREFIX)) return;

		const [name = "", ...args] = message.content
			.slice(PREFIX.length)
			.trimEnd()
			.split(/ +/);
		const command = commands.get(name.toLowerCase());
		if (!command) return;

		try {
			await command.execute(message, args, store);
		} catch (error) {
			const isUserError = error instanceof UserError;
			if (!isUserError) console.error(`/${command.name} failed:`, error);
			await fail(
				message,
				isUserError ? error.message : "Something went wrong, please try again.",
			).catch((replyError) => console.error("Reply failed:", replyError));
		}
	};
