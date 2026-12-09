import { Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { type Config, loadConfig } from "./config/env";
import { createMessageHandler } from "./discord/dispatch";
import { openGameStore } from "./games/store";

let config: Config;
try {
	config = loadConfig(process.env);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}

const store = openGameStore(config.dbPath);

const client = new Client({
	intents: [
		GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.MessageContent,
		GatewayIntentBits.DirectMessages,
	],
	// DM channels aren't cached, so without this partial discord.js drops DM messages.
	partials: [Partials.Channel],
});

client.once(Events.ClientReady, (c) =>
	console.log(`Logged in as ${c.user.tag}!`),
);
client.on(Events.Error, (error) => console.error("Client error:", error));

client.on(Events.MessageCreate, createMessageHandler(store));

await client.login(config.token);
