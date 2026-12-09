import * as v from "valibot";

const EnvSchema = v.object({
	// Missing and empty are treated alike: Valibot reports missing keys with a generic message.
	DISCORD_TOKEN: v.pipe(
		v.optional(v.string(), ""),
		v.trim(),
		v.nonEmpty("DISCORD_TOKEN is required"),
	),
	DB_PATH: v.optional(
		v.pipe(v.string(), v.trim(), v.nonEmpty("DB_PATH must not be empty")),
		"./data/games.db",
	),
});

export type Config = { token: string; dbPath: string };

/** Validates the environment; throws an Error listing every problem. */
export const loadConfig = (env: Record<string, string | undefined>): Config => {
	const result = v.safeParse(EnvSchema, env);
	if (!result.success) {
		throw new Error(
			`Invalid configuration:\n${result.issues.map((i) => `  - ${i.message}`).join("\n")}`,
		);
	}
	return { token: result.output.DISCORD_TOKEN, dbPath: result.output.DB_PATH };
};
