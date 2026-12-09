import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { Message } from "discord.js";
import { type GameStore, openGameStore } from "../games/store";
import { createMessageHandler } from "./dispatch";

const YELLOW = 0xffff00;
const RED = 0xff0000;

type Reply = { color: number | undefined; text: string | undefined };

/** Drives the handler with fake messages and collects the embeds it sends. */
const harness = (store: GameStore) => {
	const handle = createMessageHandler(store);
	const replies: Reply[] = [];
	const send = async (
		content: string,
		{ bot = false, channelId = "channel-a" } = {},
	) => {
		const message = {
			content,
			channelId,
			author: { bot, id: "user-1" },
			channel: {
				isSendable: () => true,
				send: async (payload: {
					embeds: { data: { color?: number; description?: string } }[];
				}) => {
					const data = payload.embeds[0]?.data;
					replies.push({ color: data?.color, text: data?.description });
				},
			},
		} as unknown as Message;
		await handle(message);
		return replies.at(-1);
	};
	return { send, replies };
};

describe("message handler", () => {
	let store: GameStore;
	let bot: ReturnType<typeof harness>;
	beforeEach(() => {
		store = openGameStore(":memory:");
		bot = harness(store);
	});
	afterEach(() => store.close());

	const ok = (text: string) => ({ color: YELLOW, text });
	const err = (text: string) => ({ color: RED, text });

	test("game-list scenarios", async () => {
		expect(await bot.send("/add Hollow Knight")).toEqual(
			ok("Added Hollow Knight to the poll"),
		);
		expect(await bot.send("/add")).toEqual(err("A game name is required"));
		expect(await bot.send("/add    ")).toEqual(err("A game name is required"));
		expect(await bot.send("/add hollow knight")).toEqual(
			err("Game already added"),
		);
		expect(await bot.send("/add C++")).toEqual(ok("Added C++ to the poll"));
		expect(await bot.send("/remove .*")).toEqual(err("Game not found"));
		expect(await bot.send("/remove C++")).toEqual(ok("C++ has been removed"));
		expect(await bot.send("/remove HOLLOW KNIGHT")).toEqual(
			ok("HOLLOW KNIGHT has been removed"),
		);
		expect(await bot.send("/list")).toEqual(err("No games added"));

		await bot.send("/add Hades");
		await bot.send("/add Celeste");
		await bot.send("/add Hades", { channelId: "channel-b" });
		expect(await bot.send("/list")).toEqual(ok("1. Hades\n2. Celeste"));
		expect(await bot.send("/clear")).toEqual(ok("Removed 2 games!"));
		expect(await bot.send("/clear")).toEqual(ok("Removed 0 games!"));
		expect(await bot.send("/list", { channelId: "channel-b" })).toEqual(
			ok("1. Hades"),
		);
		expect(await bot.send("/clear", { channelId: "channel-b" })).toEqual(
			ok("Removed 1 game!"),
		);
	});

	test("game-picker scenarios", async () => {
		expect(await bot.send("/random")).toEqual(err("No games added"));
		await bot.send("/add Hades");
		expect(await bot.send("/random 3")).toEqual(
			ok("Best of 3\nPicked: **Hades**"),
		);
		await bot.send("/add Celeste");
		expect((await bot.send("/random "))?.text).toStartWith("Best of 1\n");
		const reply = await bot.send("/random");
		expect(reply?.color).toBe(YELLOW);
		expect(reply?.text).toMatch(/^Best of 1\nPicked: \*\*(Hades|Celeste)\*\*$/);
		for (const n of ["0", "101", "abc", "2.5"]) {
			expect(await bot.send(`/random ${n}`)).toEqual(
				err("N must be between 1 and 100"),
			);
		}
	});

	test("command names are case-insensitive", async () => {
		await bot.send("/add Hades");
		expect(await bot.send("/LIST")).toEqual(ok("1. Hades"));
	});

	test("ignores bots, unknown commands and unprefixed messages", async () => {
		await bot.send("/list", { bot: true });
		await bot.send("/dance");
		await bot.send("list");
		expect(bot.replies).toEqual([]);
	});

	test("unexpected errors get a generic reply, are logged, and the bot keeps working", async () => {
		const log = spyOn(console, "error").mockImplementation(() => {});
		const broken = {
			...store,
			getAll: () => {
				throw new Error("disk on fire");
			},
		};
		const brokenBot = harness(broken);
		expect(await brokenBot.send("/list")).toEqual(
			err("Something went wrong, please try again."),
		);
		expect(log).toHaveBeenCalled();
		log.mockRestore();
		expect(await brokenBot.send("/clear")).toEqual(ok("Removed 0 games!"));
	});
});
