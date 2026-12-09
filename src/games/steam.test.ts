import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { UserError } from "../shared/errors";
import {
	coverUrl,
	fromChoice,
	gameName,
	posterUrl,
	searchGames,
	steamPreview,
	toChoice,
} from "./steam";

const json = (body: unknown, status = 200) =>
	Promise.resolve(new Response(JSON.stringify(body), { status }));

let fetchMock: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;
let warnMock: ReturnType<typeof spyOn<Console, "warn">>;
beforeEach(() => {
	fetchMock = spyOn(globalThis, "fetch");
	warnMock = spyOn(console, "warn").mockImplementation(() => {});
});
// Bun's fetch type also carries preconnect, which a stub doesn't need.
const stub = (fn: () => Promise<Response>) =>
	fetchMock.mockImplementation(fn as unknown as typeof fetch);
afterEach(() => {
	fetchMock.mockRestore();
	warnMock.mockRestore();
});

describe("searchGames", () => {
	test("drops soundtracks and DLC, keeps Steam's order", async () => {
		stub(() =>
			json({
				items: [
					{ id: 1086940, name: "Baldur's Gate 3", type: "app" },
					{ id: 2378500, name: "Baldur's Gate 3 - Digital Deluxe Edition DLC" },
					{ id: 228280, name: "Baldur's Gate: Enhanced Edition" },
					{
						id: 9001,
						name: "Baldur's Gate: Enhanced Edition Official Soundtrack",
					},
					{ id: 9002, name: "Baldur's Gate OST" },
				],
			}),
		);
		expect(await searchGames(" baldur ")).toEqual([
			{ id: 1086940, name: "Baldur's Gate 3" },
			{ id: 228280, name: "Baldur's Gate: Enhanced Edition" },
		]);
		expect(String(fetchMock.mock.calls[0]?.[0])).toContain("term=baldur&");
	});

	test("caps results at 25", async () => {
		stub(() =>
			json({
				items: Array.from({ length: 30 }, (_, i) => ({ id: i, name: `G${i}` })),
			}),
		);
		expect(await searchGames("g")).toHaveLength(25);
	});

	test("blank input makes no request", async () => {
		expect(await searchGames("   ")).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test("network error, timeout, bad status and bad body all give no results", async () => {
		const failures = [
			() => Promise.reject(new TypeError("fetch failed")),
			() => Promise.reject(new DOMException("timed out", "TimeoutError")),
			() => json({}, 503),
			() => json({ nope: true }),
		];
		for (const failure of failures) {
			stub(failure);
			expect(await searchGames("hades")).toEqual([]);
		}
	});
});

describe("gameName", () => {
	test("uses the name from an earlier search without calling Steam", async () => {
		stub(() => json({ items: [{ id: 367520, name: "Hollow Knight" }] }));
		await searchGames("hollow kn");
		fetchMock.mockClear();
		expect(await gameName(367520)).toBe("Hollow Knight");
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test("falls back to appdetails for an unknown id", async () => {
		stub(() =>
			json({ "413150": { success: true, data: { name: "Stardew Valley" } } }),
		);
		expect(await gameName(413150)).toBe("Stardew Valley");
		expect(String(fetchMock.mock.calls[0]?.[0])).toContain("appids=413150");
	});

	test("fails with a UserError when Steam has no such app or is down", async () => {
		const error = new UserError(
			"Couldn't look up that Steam game, please try again",
		);
		stub(() => json({ "900001": { success: false } }));
		await expect(gameName(900001)).rejects.toThrow(error);
		stub(() => Promise.reject(new TypeError("down")));
		await expect(gameName(900002)).rejects.toThrow(error);
	});
});

describe("choices", () => {
	test("label is the name, value carries the app id", () => {
		expect(toChoice({ id: 367520, name: "Hollow Knight" })).toEqual({
			name: "Hollow Knight",
			value: "steam:367520",
		});
		expect(toChoice({ id: 1, name: "x".repeat(150) }).name).toHaveLength(100);
	});

	test("decodes chosen values and leaves free text alone", () => {
		expect(fromChoice("steam:367520")).toBe(367520);
		expect(fromChoice("1942")).toBeNull();
		expect(fromChoice("Hollow Knight")).toBeNull();
		expect(fromChoice("steam:abc")).toBeNull();
	});

	test("builds the preview from the id, none for free text", () => {
		expect(steamPreview("Hollow Knight", 367520)).toEqual({
			title: "Hollow Knight",
			url: "https://store.steampowered.com/app/367520",
			image: "https://cdn.akamai.steamstatic.com/steam/apps/367520/header.jpg",
		});
		expect(steamPreview("Monopoly", null)).toBeUndefined();
		expect(coverUrl(367520)).toBe(
			"https://cdn.akamai.steamstatic.com/steam/apps/367520/header.jpg",
		);
		expect(posterUrl(367520)).toBe(
			"https://cdn.akamai.steamstatic.com/steam/apps/367520/library_600x900.jpg",
		);
	});
});
