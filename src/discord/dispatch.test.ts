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
	/** Layout replies only: thumbnail URLs and alt texts, component count, mention settings. */
	images?: string[];
	alts?: string[];
	components?: number;
	allowedMentions?: unknown;
};

/** The JSON shape of a layout component, as far as these tests read it. */
type LayoutNode = {
	content?: string;
	accent_color?: number;
	components?: LayoutNode[];
	accessory?: LayoutNode;
	media?: { url: string };
	description?: string;
};

/** Flattens a layout reply: text displays joined by newlines, thumbnails in order, every component counted. */
const readLayout = (root: LayoutNode, allowedMentions: unknown): Reply => {
	const texts: string[] = [];
	const images: string[] = [];
	const alts: string[] = [];
	let components = 0;
	const walk = (node: LayoutNode) => {
		components++;
		if (node.content !== undefined) texts.push(node.content);
		if (node.media) {
			images.push(node.media.url);
			alts.push(node.description ?? "");
		}
		for (const child of node.components ?? []) walk(child);
		if (node.accessory) walk(node.accessory);
	};
	walk(root);
	return {
		color: root.accent_color,
		text: texts.join("\n"),
		ephemeral: false,
		images,
		alts,
		components,
		allowedMentions,
	};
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
				components?: { toJSON(): LayoutNode }[];
				allowedMentions?: unknown;
				embeds?: {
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
				const layout = payload.components?.[0];
				if (layout) {
					replies.push(readLayout(layout.toJSON(), payload.allowedMentions));
					return;
				}
				const data = payload.embeds?.[0]?.data;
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
			/^### Games on this list \(2\)\n\*\*Hades\*\*\n-# <t:\d+:R>\n-# By <@user-1>\n\*\*Celeste\*\*\n-# <t:\d+:R>\n-# By <@user-2>$/,
		);
		expect(list?.allowedMentions).toEqual({ parse: [] });
		expect(await bot.run("clear")).toEqual(ok("Removed 2 games!"));
		expect(await bot.run("clear")).toEqual(ok("Removed 0 games!"));
		expect(
			(await bot.run("list", {}, { channelId: "channel-b" }))?.text,
		).toStartWith("### Games on this list (1)\n**Hades**\n-# <t:");
		expect(await bot.run("clear", {}, { channelId: "channel-b" })).toEqual(
			ok("Removed 1 game!"),
		);
	});

	describe("/list rows", () => {
		const COVER = (id: number) =>
			`https://cdn.akamai.steamstatic.com/steam/apps/${id}/library_600x900.jpg`;
		const addMany = (count: number) => {
			for (let i = 1; i <= count; i++) {
				store.add("channel-a", `G${i}`, "user-1", 1000 + i);
			}
		};

		test("a Steam game gets its cover, a typed game gets none", async () => {
			store.add("channel-a", "Hollow Knight", "user-1", 367520);
			store.add("channel-a", "Monopoly", "user-2");
			const list = await bot.run("list");
			expect(list?.images).toEqual([COVER(367520)]);
			expect(list?.alts).toEqual(["Hollow Knight"]);
			expect(list?.text).toMatch(
				/^### Games on this list \(2\)\n\*\*Hollow Knight\*\*\n-# <t:\d+:R>\n-# By <@user-1>\n\*\*Monopoly\*\*\n-# <t:\d+:R>\n-# By <@user-2>$/,
			);
			// frame + heading + Steam row (section, text, image) + typed row (text)
			expect(list?.components).toBe(6);
		});

		test("exactly 12 games are all rows", async () => {
			addMany(12);
			const list = await bot.run("list");
			expect(list?.images).toHaveLength(12);
			expect(list?.text).not.toContain("...and");
			expect(list?.text).toMatch(/\*\*G12\*\*\n-# <t:\d+:R>\n-# By <@user-1>/);
		});

		test("games after the twelfth are listed as text, within 40 components", async () => {
			addMany(15);
			const list = await bot.run("list");
			expect(list?.text).toStartWith("### Games on this list (15)");
			expect(list?.images).toEqual(
				Array.from({ length: 12 }, (_, i) => COVER(1001 + i)),
			);
			expect(list?.text).toMatch(
				/\*\*G12\*\*\n-# <t:\d+:R>\n-# By <@user-1>\n\.\.\.and 3 more\nG13 \(<@user-1> · <t:\d+:R>\)\nG14 \(.*\)\nG15 \(.*\)$/,
			);
			expect(list?.components).toBeLessThanOrEqual(40);
		});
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
			/^### Games on this list \(2\)\n\*\*\\\*\\\*Hades\\\*\\\*\*\*\n-# <t:\d+:R>\n-# By <@user-1>\n\*\*\\_x\\_\*\*\n/,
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
