/** An error whose message is safe and meant to be shown to the user. */
export class UserError extends Error {
	override name = "UserError";
}
