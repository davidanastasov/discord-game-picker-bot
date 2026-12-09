import type {
	AutocompleteInteraction,
	ChatInputCommandInteraction,
	SlashCommandOptionsOnlyBuilder,
} from "discord.js";
import type { GameStore } from "../games/store";

export type Command = {
	/** Name, description and options, as registered with Discord. */
	data: SlashCommandOptionsOnlyBuilder;
	/** Throw a UserError to reply with its message; any other error gets a generic reply. */
	execute(
		interaction: ChatInputCommandInteraction,
		store: GameStore,
	): Promise<void>;
	/** Suggests values for an option marked with setAutocomplete(true). */
	autocomplete?(
		interaction: AutocompleteInteraction,
		store: GameStore,
	): Promise<void>;
};
