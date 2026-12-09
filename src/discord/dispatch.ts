import type { Interaction } from "discord.js";
import { commands } from "../commands";
import type { GameStore } from "../games/store";
import { UserError } from "../shared/errors";
import { fail } from "./reply";

/** Routes slash commands and autocomplete requests to their command and reports failures. */
export const createInteractionHandler =
	(store: GameStore) => async (interaction: Interaction) => {
		if (interaction.isAutocomplete()) {
			const command = commands.get(interaction.commandName);
			// No response on failure: Discord then shows that loading the options failed.
			await command
				?.autocomplete?.(interaction, store)
				.catch((error) =>
					console.error(`/${command.data.name} autocomplete failed:`, error),
				);
			return;
		}
		if (!interaction.isChatInputCommand()) return;

		const command = commands.get(interaction.commandName);
		if (!command) return;

		try {
			await command.execute(interaction, store);
		} catch (error) {
			const isUserError = error instanceof UserError;
			if (!isUserError) console.error(`/${command.data.name} failed:`, error);
			await fail(
				interaction,
				isUserError ? error.message : "Something went wrong, please try again.",
			).catch((replyError) => console.error("Reply failed:", replyError));
		}
	};
