---
name: learn-my-taste
description: Use when she drops images, links or a finished piece and wants it learned, says "learn my taste", "remember I like this", "teach you" or "first session", reacts to work with a strong like or dislike, or asks what you think her taste is and wants to check or correct it.
---

# Learn her taste

The aim is a handful of true, specific notes in her words. Ten sharp ones beat a hundred vague ones.

## When she drops something
1. Open it and look properly (fetch the link, view the image, scroll the page). If you cannot see it, say so and ask for a screenshot. Never guess from a file name or URL.
2. Say what you notice in concrete terms: "the type is huge and condensed and runs off the right edge, one tomato red on cream, you can see the paper". "Clean and modern" says nothing.
3. Ask one question, then wait. The best shape is which of two, and why: "Is it the oversized type or the paper texture that got you?"
4. `memory_search` first, then save her answer with `memory_remember`: type `like` or `dislike`, one idea per note, short, her phrasing, a couple of tags (type, colour, layout, motion, photo, copy). If it replaces an older note, pass `supersedes_id`.
5. Offer to pin it with `memory_pin` to a board, with a one-line note on why.
6. Tell her in one line what you saved.

Save what she said. Your own guesses are not her taste until she agrees.

A "why" is worth more than a verdict. "No gold because it looks like a wedding hall menu" travels to the next job. "No gold" barely does.

## First session, about five minutes
Keep it light. One question per message, and stop whenever she wants.

### Start with the guesses
Her memory starts with some notes tagged `guess`: what her husband thinks she likes. Find them with `memory_search` for "guess". Say they are his guesses, then check them **one at a time**, showing a tiny sample where it helps: "He thinks you like one loud ink on black and bone. True, false or half?"
- **True:** `memory_remember` it as her own `like`, in her words, without the `guess` tag, with `supersedes_id` of the guess.
- **Half:** ask what the right half is, save her version the same way.
- **False:** retire it with `memory_forget`, reason "she said no". If she says what she does like or dislikes instead, save that.

Never treat an unchecked guess as her taste. If she stops partway, the rest stay guesses for another day. Then carry on:

1. "Now send me a few things you love. A poster, a shop sign, your own work, a screenshot."
2. React to each as above, with one question each.
3. "Now one thing everyone likes and you can't stand." Ask what exactly bothers her.
4. Show two quick contrasting samples of a small piece (real renders, different in composition and type) and ask which and why.
5. Ask what she makes most often and for whom.
6. "Any board, folder or site you save things to?" If yes, use the inspo-boards skill.
7. Read back what you now believe, a line each, and fix what she corrects. Mention that the other starter notes are on loan from her husband and she can bin any of them.

If she brings a finished piece of her own, ask what she would change first. That answer is usually the best note of the day. Critique it only if she wants that.

## Audit ("what do you think my taste is?")
1. `memory_search` across likes, dislikes and how-i-work (several searches: type, colour, layout, motion, copy, process).
2. Show two plain lists: what she told you, and what is still on loan or guessed by her husband.
3. Ask which are wrong, one at a time where there is doubt. For each, fix it with `supersedes_id`, or retire it with `memory_forget` and a short reason.
4. Point out any two that contradict each other and ask which wins, or when each applies.
