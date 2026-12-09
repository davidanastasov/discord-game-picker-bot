import * as v from "valibot";
import { UserError } from "../shared/errors";

export type SteamGame = { id: number; name: string };

// Discord allows 25 autocomplete choices with labels of at most 100 characters, answered within 3 s.
const MAX_RESULTS = 25;
const MAX_LABEL = 100;
const TIMEOUT_MS = 2000;
// storesearch types everything as "app", so DLC and soundtracks can only be told apart by name.
const NOT_A_GAME = /\b(soundtrack|ost|dlc)\b/i;

const SearchSchema = v.object({
	items: v.array(v.object({ id: v.number(), name: v.string() })),
});
const DetailsSchema = v.record(
	v.string(),
	v.object({ data: v.optional(v.object({ name: v.string() })) }),
);

// shortcut: cleared wholesale at 1000 entries; a miss only costs one appdetails call. Swap for an LRU if misses show up.
const names = new Map<number, string>();
const remember = (game: SteamGame) => {
	if (names.size >= 1000) names.clear();
	names.set(game.id, game.name);
};

const getJson = async (url: string): Promise<unknown> => {
	const response = await fetch(url, {
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok) throw new Error(`Steam answered ${response.status}`);
	return response.json();
};

/** Steam games matching the text, best first; [] when blank or when Steam fails. */
export const searchGames = async (query: string): Promise<SteamGame[]> => {
	const term = query.trim();
	if (!term) return [];
	try {
		const { items } = v.parse(
			SearchSchema,
			await getJson(
				`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&cc=us&l=en`,
			),
		);
		const games = items
			.filter((item) => !NOT_A_GAME.test(item.name))
			.slice(0, MAX_RESULTS);
		for (const game of games) remember(game);
		return games;
	} catch (error) {
		console.warn("Steam search failed:", error);
		return [];
	}
};

/** The game's Steam name, from recent searches or else from Steam; throws a UserError if Steam can't say. */
export const gameName = async (id: number): Promise<string> => {
	const known = names.get(id);
	if (known) return known;
	try {
		const details = v.parse(
			DetailsSchema,
			await getJson(
				`https://store.steampowered.com/api/appdetails?appids=${id}&filters=basic`,
			),
		);
		const name = details[id]?.data?.name;
		if (name) {
			remember({ id, name });
			return name;
		}
	} catch (error) {
		console.warn("Steam app lookup failed:", error);
	}
	throw new UserError("Couldn't look up that Steam game, please try again");
};

/** An autocomplete choice: the label is the name, the submitted value carries the app id. */
export const toChoice = ({ id, name }: SteamGame) => ({
	name: name.slice(0, MAX_LABEL),
	value: `steam:${id}`,
});

/** The app id a submitted value carries, or null when the user typed free text. */
export const fromChoice = (value: string): number | null => {
	const match = /^steam:(\d+)$/.exec(value.trim());
	return match ? Number(match[1]) : null;
};

/** The game's Steam cover. Discord fetches it itself, so showing it costs no Steam call here. */
export const coverUrl = (id: number) =>
	`https://cdn.akamai.steamstatic.com/steam/apps/${id}/header.jpg`;

/** The game's portrait poster, which crops well into a square thumbnail. */
// shortcut: some delisted games (e.g. 10150) have no poster and show a broken image; check at add time if that bites.
export const posterUrl = (id: number) =>
	`https://cdn.akamai.steamstatic.com/steam/apps/${id}/library_600x900.jpg`;

/** Title, store link and cover for a reply; undefined for free-text games. */
export const steamPreview = (name: string, id: number | null) =>
	id === null
		? undefined
		: {
				title: name,
				url: `https://store.steampowered.com/app/${id}`,
				image: coverUrl(id),
			};
