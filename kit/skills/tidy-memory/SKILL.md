---
name: tidy-memory
description: Use when she says "tidy my memory", "clean up" or "weekly tidy", when memory_search keeps returning duplicates or contradictions, or when the Unsorted board has piled up.
---

# Tidy memory

About once a week. Be gentle: nothing gets deleted, and she hears about every change.

1. **Gather.** `memory_profile`, then searches across each type (how-i-work, like, dislike, idea, history, decision, lesson, person, fact, reference). Read `Profile.md` in her vault (`~/MemoryBase` unless she moved it).
2. **Merge duplicates.** Write one better note with `memory_remember` and `supersedes_id` pointing at one of them, and retire the others with `memory_forget`, reason "merged". Keep her wording.
3. **Retire stale ones.** Old decisions and facts that a newer note overrides. If you are not sure, ask. Never retire a like or dislike only because it is old.
4. **Contradictions.** Show both and ask which wins, or when each applies.
5. **Loaned notes.** Where her own note covers the same ground as one from her husband, retire his.
6. **Sort pins.** `memory_boards` with `Unsorted`, look at each, move it with `memory_pin_update` to a fitting board and add a one-line note. Propose a new board when several share a theme.
7. **Update Profile.md.** Short and current: who she is, how she works, what she likes and can't stand, what she is on now. Only things she said. Set the updated date.
8. **Report.** A short list of what was merged, retired, added or moved, and anything waiting on her. "Nothing needed changing" is a fine report.

Never save passwords, keys, card numbers or other people's private material. If you find one, tell her and take it out.
