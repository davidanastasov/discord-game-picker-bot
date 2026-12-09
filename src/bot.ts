import {
	ApplicationIntegrationType,
	Client,
	Events,
	GatewayIntentBits,
	InteractionContextType,
} from "discord.js";
import { commands } from "./commands";
import { type Config, loadConfig } from "./config/env";
import { createInteractionHandler } from "./discord/dispatch";
import { openGameStore } from "./games/store";

let config: Config;
try {
	config = loadConfig(process.env);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}

const store = openGameStore(config.dbPath);

// Interactions arrive without any intent; Guilds keeps the channel cache discord.js expects.
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async (c) => {
	console.log(`Logged in as ${c.user.tag}!`);
	// Bulk overwrite: registers every command and drops ones this version no longer has.
	const definitions = [...commands.values()].map((command) => ({
		...command.data.toJSON(),
		contexts: [InteractionContextType.Guild, InteractionContextType.BotDM],
		integration_types: [ApplicationIntegrationType.GuildInstall],
	}));
	await c.application.commands
		.set(definitions)
		.then(() => console.log(`Registered ${definitions.length} commands`))
		.catch((error) => console.error("Registering commands failed:", error));
});
client.on(Events.Error, (error) => console.error("Client error:", error));

client.on(Events.InteractionCreate, createInteractionHandler(store));

await client.login(config.token);
