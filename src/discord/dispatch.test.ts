import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { type Interaction, MessageFlags } from "discord.js";
import { type GameStore, openGameStore } from "../games/store";
import { createInteractionHandler } from "./dispatch";

const YELLOW = 0xffff00;
const RED = 0xff0000;

type Reply = {
	color?: number;
	text?: string;
	ephemeral: boolean;
	title?: string;
	url?: string;
	image?: string;
};
type Options = Record<string, string | number>;
type Where = { channelId?: string; userId?: string };

/** Drives the handler with fake interactions and collects what it sends back. */
const harness = (store: GameStore) => {
	const handle = createInteractionHandler(store);
	const replies: Reply[] = [];

	const fake = (
		kind: "command" | "autocomplete",
		commandName: string,
		options: Options,
		{ channelId = "channel-a", userId = "user-1" }: Where,
	) => {
		let choices: { name: string; value: string }[] | undefined;
		const interaction = {
			isChatInputCommand: () => kind === "command",
			isAutocomplete: () => kind === "autocomplete",
			commandName,
			channelId,
			user: { id: userId },
			replied: false,
			deferred: false,
			options: {
				getString: (name: string) => options[name] ?? null,
				getInteger: (name: string) => options[name] ?? null,
				getFocused: () => options.focused ?? "",
			},
			reply: async (payload: {
				embeds: {
					data: {
						color?: number;
						description?: string;
						title?: string;
						url?: string;
						image?: { url: string };
					};
				}[];
				flags?: number;
			}) => {
				const data = payload.embeds[0]?.data;
				replies.push({
					color: data?.color,
					text: data?.description,
					ephemeral: payload.flags === MessageFlags.Ephemeral,
					title: data?.title,
					url: data?.url,
					image: data?.image?.url,
				});
			},
			respond: async (list: typeof choices) => {
				choices = list;
			},
		};
		return {
			interaction: interaction as unknown as Interaction,
			choices: () => choices,
		};
	};

	const run = async (
		name: string,
		options: Options = {},
		where: Where = {},
	) => {
		const before = replies.length;
		await handle(fake("command", name, options, where).interaction);
		return replies.length > before ? replies.at(-1) : undefined;
	};

	/** Returns the suggested names, or undefined when the bot did not respond. */
	const suggest = async (name: string, focused: string, where: Where = {}) => {
		const { interaction, choices } = fake(
			"autocomplete",
			name,
			{ focused },
			where,
		);
		await handle(interaction);
		return choices()?.map((choice) => choice.value);
	};

	return { run, suggest, replies };
};

describe("interaction handler", () => {
	let store: GameStore;
	let bot: ReturnType<typeof harness>;
	beforeEach(() => {
		store = openGameStore(":memory:");
		bot = harness(store);
	});
	afterEach(() => store.close());

	const ok = (text: string) => ({ color: YELLOW, text, ephemeral: false });
	const err = (text: string) => ({ color: RED, text, ephemeral: true });
	const add = (name: string, where?: Where) => bot.run("add", { name }, where);

	test("game-list scenarios", async () => {
		expect(await add("Hollow Knight")).toEqual(
			ok("Added Hollow Knight to the poll by <@user-1>"),
		);
		expect(await add("    ")).toEqual(err("A game name is required"));
		expect(await add("hollow knight")).toEqual(err("Game already added"));
		expect(await add("C++")).toEqual(ok("Added C++ to the poll by <@user-1>"));
		expect(await bot.run("remove", { name: ".*" })).toEqual(
			err("Game not found"),
		);
		expect(await bot.run("remove", { name: "C++" })).toEqual(
			ok("C++ has been removed"),
		);
		expect(await bot.run("remove", { name: "HOLLOW KNIGHT" })).toEqual(
			ok("HOLLOW KNIGHT has been removed"),
		);
		expect(await bot.run("list")).toEqual(err("No games added"));

		await add("Hades");
		await add("Celeste", { userId: "user-2" });
		await add("Hades", { channelId: "channel-b" });
		const list = await bot.run("list");
		expect(list?.color).toBe(YELLOW);
		expect(list?.ephemeral).toBe(false);
		expect(list?.text).toMatch(
			/^1\. Hades \(<@user-1> · <t:\d+:R>\)\n2\. Celeste \(<@user-2> · <t:\d+:R>\)$/,
		);
		expect(await bot.run("clear")).toEqual(ok("Removed 2 games!"));
		expect(await bot.run("clear")).toEqual(ok("Removed 0 games!"));
		expect(
			(await bot.run("list", {}, { channelId: "channel-b" }))?.text,
		).toStartWith("1. Hades (<@user-1> · ");
		expect(await bot.run("clear", {}, { channelId: "channel-b" })).toEqual(
			ok("Removed 1 game!"),
		);
	});

	test("game-picker scenarios", async () => {
		expect(await bot.run("random")).toEqual(err("No games added"));
		await add("Hades");
		expect(await bot.run("random", { n: 3 })).toEqual(
			ok("Best of 3\nPicked: **Hades**"),
		);
		await add("Celeste");
		const reply = await bot.run("random");
		expect(reply?.color).toBe(YELLOW);
		expect(reply?.text).toMatch(/^Best of 1\nPicked: \*\*(Hades|Celeste)\*\*$/);
	});

	test("game names are shown literally, not as Discord formatting", async () => {
		expect((await add("**Hades**"))?.text).toBe(
			"Added \\*\\*Hades\\*\\* to the poll by <@user-1>",
		);
		expect((await add("_x_"))?.text).toBe(
			"Added \\_x\\_ to the poll by <@user-1>",
		);
		expect((await bot.run("list"))?.text).toMatch(
			/^1\. \\\*\\\*Hades\\\*\\\* \(.*\n2\. \\_x\\_ \(/,
		);
		expect((await bot.run("remove", { name: "# big" }))?.text).toBe(
			"Game not found",
		);
		await add("# big");
		expect((await bot.run("remove", { name: "# big" }))?.text).toBe(
			"\\# big has been removed",
		);
		await bot.run("clear");
		await add("*Celeste*");
		expect((await bot.run("random"))?.text).toBe(
			"Best of 1\nPicked: **\\*Celeste\\***",
		);
	});

	test("/remove suggests this channel's games, filtered case-insensitively, at most 25", async () => {
		expect(await bot.suggest("remove", "")).toEqual([]);
		await add("Hades");
		await add("Half-Life");
		await add("Celeste");
		expect(await bot.suggest("remove", "")).toEqual([
			"Hades",
			"Half-Life",
			"Celeste",
		]);
		expect(await bot.suggest("remove", "HA")).toEqual(["Hades", "Half-Life"]);
		expect(await bot.suggest("remove", "", { channelId: "channel-b" })).toEqual(
			[],
		);

		await bot.run("clear");
		for (let i = 1; i <= 30; i++) await add(`Game ${i}`);
		const suggested = await bot.suggest("remove", "");
		expect(suggested).toHaveLength(25);
		expect(suggested?.[0]).toBe("Game 1");
		expect(suggested?.[24]).toBe("Game 25");
	});

	test("suggestions show names as typed, unescaped", async () => {
		await add("**Hades**");
		expect(await bot.suggest("remove", "")).toEqual(["**Hades**"]);
	});

	test("ignores unknown commands and commands without autocomplete", async () => {
		expect(await bot.run("dance")).toBeUndefined();
		expect(await bot.suggest("dance", "")).toBeUndefined();
		expect(await bot.suggest("clear", "")).toBeUndefined();
		expect(bot.replies).toEqual([]);
	});

	test("failing autocomplete is logged and gets no response", async () => {
		const log = spyOn(console, "error").mockImplementation(() => {});
		const broken = harness({
			...store,
			names: () => {
				throw new Error("disk on fire");
			},
		});
		expect(await broken.suggest("remove", "")).toBeUndefined();
		expect(log).toHaveBeenCalled();
		log.mockRestore();
	});

	test("unexpected errors get a generic reply, are logged, and the bot keeps working", async () => {
		const log = spyOn(console, "error").mockImplementation(() => {});
		const broken = harness({
			...store,
			getAll: () => {
				throw new Error("disk on fire");
			},
		});
		expect(await broken.run("list")).toEqual(
			err("Something went wrong, please try again."),
		);
		expect(log).toHaveBeenCalled();
		log.mockRestore();
		expect(await broken.run("clear")).toEqual(ok("Removed 0 games!"));
	});

	describe("Steam suggestions", () => {
		const HOLLOW_KNIGHT = {
			title: "Hollow Knight",
			url: "https://store.steampowered.com/app/367520",
			image: "https://cdn.akamai.steamstatic.com/steam/apps/367520/header.jpg",
		};
		let fetchMock: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;
		let warnMock: ReturnType<typeof spyOn<Console, "warn">>;
		const steamAnswers = (body: unknown) =>
			fetchMock.mockImplementation((() =>
				Promise.resolve(Response.json(body))) as unknown as typeof fetch);
		beforeEach(() => {
			fetchMock = spyOn(globalThis, "fetch");
			warnMock = spyOn(console, "warn").mockImplementation(() => {});
		});
		afterEach(() => {
			fetchMock.mockRestore();
			warnMock.mockRestore();
		});

		test("/add suggests Steam games and adds the chosen one with a preview", async () => {
			steamAnswers({
				items: [
					{ id: 367520, name: "Hollow Knight" },
					{ id: 598190, name: "Hollow Knight - Official Soundtrack" },
				],
			});
			expect(await bot.suggest("add", "hollow kn")).toEqual(["steam:367520"]);

			expect(await add("steam:367520")).toEqual({
				...ok("Added Hollow Knight to the poll by <@user-1>"),
				...HOLLOW_KNIGHT,
			});
			expect(store.getAll("channel-a")[0]?.steamAppId).toBe(367520);
			expect(await add("hollow knight")).toEqual(err("Game already added"));

			expect(await bot.run("random")).toEqual({
				...ok("Best of 1\nPicked: **Hollow Knight**"),
				...HOLLOW_KNIGHT,
			});
		});

		test("free text is added as typed, without a preview", async () => {
			const reply = await add("1942");
			expect(reply).toEqual(ok("Added 1942 to the poll by <@user-1>"));
			expect(reply?.image).toBeUndefined();
			expect(store.getAll("channel-a")[0]?.steamAppId).toBeNull();
			expect(fetchMock).not.toHaveBeenCalled();
		});

		test("an unresolvable chosen game is not added", async () => {
			fetchMock.mockImplementation((() =>
				Promise.reject(new TypeError("down"))) as unknown as typeof fetch);
			expect(await add("steam:777777")).toEqual(
				err("Couldn't look up that Steam game, please try again"),
			);
			expect(store.names("channel-a")).toEqual([]);
			expect(await bot.suggest("add", "hades")).toEqual([]);
		});
	});
});
