---
name: inspo-boards
description: Use when she wants to connect Pinterest, Are.na, Eagle, Behance, Tumblr, any feed, a folder of images or a single link to her memory, asks to pin something, or wants a palette, type direction or moodboard out of a board.
---

# Inspo boards

Boards live on her computer in `~/MemoryBase/Boards`, unless she moved the vault. `memory_boards` lists them.

## Connecting
- **A board or channel that updates** (Pinterest, Are.na, Tumblr, any RSS or Atom feed): `memory_connect` with its link and a board name.
- **A folder of images**, including an export from Eagle or any other library: `memory_connect` with the folder path.
- **One thing** (a page, a project, an image link): `memory_pin` with a board and a one-line note.

If there is no `memory_connect` tool, or it cannot read a source, say exactly that and offer the next option. The Yaad app can also take links and dropped images directly. Never report a connection that did not happen; check with `memory_boards` that pins arrived.

A feed usually carries only the newest items. Tell her how many came in.

## Private boards
Secret Pinterest boards, private Are.na channels and anything behind a login have no public feed. In order of least fuss:
1. She saves or exports the images into a folder and you connect the folder.
2. She drops screenshots or individual links into the chat and you pin them.
3. She makes the board public. That is her call; say that anyone could then see it.

Never ask for her password, and never ask her to paste cookies or tokens. Some sites (Behance among them) may not offer a usable feed, so pin project links one by one.

## From a board to a direction
Look at the actual images, a good spread of them, before saying anything. Then:
- **Palette:** what repeats across pins. One field colour, one accent and one ink, with hex values and how much of each.
- **Type direction:** describe the voices you see (condensed and loud, soft and bookish) and suggest real faces she can license or get free.
- **One-page moodboard:** a few pins at different sizes, the palette, a type sample set in her words, and short observations on grid, material and mood. One page, saved as a file, credited with each pin's link.
- **What's missing:** say what the board never does. That helps too.

Boards are reference. Take the thinking (contrast, pacing, material) and make new work. Do not copy a pin's composition, trace its art, or put someone else's image in a deliverable without a licence.

If a pattern keeps showing up, ask her about it and save her answer with `memory_remember`.
