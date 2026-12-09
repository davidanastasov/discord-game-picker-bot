import type { Message } from "discord.js";
import type { GameStore } from "../games/store";

export type Command = {
	name: string;
	description: string;
	/** Throw a UserError to reply with its message; any other error gets a generic reply. */
	execute(message: Message, args: string[], store: GameStore): Promise<void>;
};
