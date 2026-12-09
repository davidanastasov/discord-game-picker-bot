import { add } from "./add";
import { clear } from "./clear";
import { list } from "./list";
import { random } from "./random";
import { remove } from "./remove";
import type { Command } from "./types";

export const commands = new Map<string, Command>(
	[add, remove, list, clear, random].map((command) => [
		command.data.name,
		command,
	]),
);
