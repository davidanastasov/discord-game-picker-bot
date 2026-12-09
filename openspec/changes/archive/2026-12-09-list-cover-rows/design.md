# Design

## Context

`/list` (`src/commands/list.ts`) currently sends one yellow embed through `ok()`, with lines formatted as `1. <literal name> (<userMention> · <time R>)`. Embeds never notify the users they mention. Rows come from `store.getAll`, which (after `steam-game-suggestions`) includes `steamAppId`. `steamPreview` in `src/games/steam.ts` builds the cover URL as `https://cdn.akamai.steamstatic.com/steam/apps/<id>/header.jpg`.

Discord's newer message layout ("components v2", the `IsComponentsV2` message flag) is available in discord.js 14.28 through `ContainerBuilder`, `SectionBuilder`, `TextDisplayBuilder` and `ThumbnailBuilder`. Its constraints:

- at most 40 components per message, counting nested ones;
- at most 4,000 characters of text across all text displays;
- a section holds 1 to 3 text displays plus one accessory, here a thumbnail;
- a thumbnail takes a media URL and optional alt text (`description`);
- a message with this flag cannot also carry `content` or `embeds`;
- unlike embeds, mentions inside text displays do notify unless `allowedMentions` says otherwise.

## Goals / Non-Goals

**Goals:**
- Show the rows from the spec in one message, for any list length.
- Keep `/list`'s output easy to assert in the existing dispatch harness.

**Non-Goals:**
- Paging, buttons or links in rows.
- Changing `ok()`/`fail()` or the `/add` and `/random` embeds.

## Decisions

### 1. Message structure and the 12-row budget

```
Container (accent 0xffff00)                          1
  TextDisplay "### Games on this list (N)"           1
  per game with steamAppId (games 1..12):
    Section                                          1
      TextDisplay "**Name**\n-# <t:..:R>\n-# By <@id>" 1
      Thumbnail (cover, alt = name)                  1
  per game without steamAppId (games 1..12):
    TextDisplay "**Name**\n-# <t:..:R>\n-# By <@id>"   1
  if N > 12:
    TextDisplay "...and M more\nName (<@id> · <t:..:R>)\n..."  1
```

The worst case is 1 + 1 + 12 × 3 + 1 = 39, which fits under 40. `ROWS = 12` is a named constant, with a one-line comment that it comes from this budget. Typed games use only 1 component, but the row count stays at 12 regardless of game type: a fixed number is simpler to explain and test than a budget that shifts with the mix of games.

Alternative: one section per game with no container. This saves 1 component but loses the yellow accent that ties `/list` to the bot's other replies.

### 2. Overflow lines keep today's compact format, without numbers

Games after the twelfth use today's line format, `<name> (<mention> · <time>)`, all in one text display. It drops the leading number so it matches the unnumbered rows.

### 2b. Row text: name, then small timestamp and "By @user"

After two test-server rounds, the row text is `**<name>**`, `-# <timestamp>`, `-# By <mention>`, one per line, with no number. Discord spreads a row's text blocks over the thumbnail's height, which left a large gap below the name. The `-#` subtext lines keep the row short, and dropping the number avoids Discord reading "1. " as a list.

### 3. A new reply helper for the layout, with mentions silenced

`reply.ts` gets `okLayout(interaction, container)`, which sends `{ components: [container], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }`. Silencing mentions is what keeps the spec'd "does not notify" behaviour, now that the text is no longer in an embed. `fail()` is unchanged, so `/list`'s "No games added" error stays an ephemeral red embed.

Alternative: extend `ok()` with a layout mode. That mixes two message formats in one function with different flags and rules, so it is clearer to keep them separate.

### 4. Cover image: the portrait poster, not `header.jpg`

The test server showed that Discord draws a section thumbnail as a fixed-size square, cropping the 460×215 `header.jpg` so that game logos were cut off. `/list` thumbnails therefore use `posterUrl(id)` = `library_600x900.jpg`, the portrait poster, whose square crop keeps the middle of the artwork. The large `/add` and `/random` previews keep `coverUrl` (`header.jpg`), since its wide shape suits a full-size embed image.

Of 9 games checked (old and new, including Half-Life), only the delisted `[PROTOTYPE]` (10150) has no poster; its row would show a broken image. This is accepted, with a `shortcut:` comment. If it shows up in practice, check for a poster at add time and fall back to `header.jpg`.

The thumbnail's size and the frame's width are set by Discord and cannot be changed. Larger images would need a different component (a full-width media gallery), which was considered and left for later.

### 5. Names and alt text

Row text uses `literal(name)` inside the bold marker, as `/random` already does. The thumbnail's `description` is the raw name (alt text is not Markdown), cut to the 1,024-character limit.

### 6. Testing through the existing harness

`dispatch.test.ts`'s fake `reply` currently reads `embeds[0].data`. It will also accept a layout reply: when `flags` includes `IsComponentsV2`, it calls `toJSON()` on the container, walks it, joins every text display's content with `\n` into `text`, collects thumbnail URLs into `images`, and records `allowedMentions`. The existing `/list` assertions move to the new format; the add, random and error assertions are untouched.

## Risks / Trade-offs

- [Discord's 4,000-character text limit] → With very long names or around 60+ games, the overflow text can exceed it and Discord rejects the reply (logged, generic error reply). Today's embed has the same problem at 4,096 characters, so this is not a regression. Fix later by cutting the overflow text off with "..." if it ever happens.
- [Thumbnail crop of a wide image is unknown] → Checked by hand in task 3.1, with the poster image as the one-line fallback.
- [Mentions in the new layout can notify people] → `allowedMentions: { parse: [] }` on every layout reply, and a harness assertion that it is set.
- [Older Discord clients may render the layout poorly] → Accepted: components v2 has been the default in current clients since 2025.
