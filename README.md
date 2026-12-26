# haq mehr

Hello, wife. As agreed during our extremely online ceremony, here is your haq mehr. It is called **Yaad**, it is a memory for your AI, and it comes with my design rules on loan until you replace them with better ones.

Yaad is a desktop app for Mac and Windows. Claude Code, the Claude desktop app and Codex can all connect to it, so they remember how you work, what you love and what you can't stand. You need your own Claude or Codex plan to talk to it.

## Get it

**Paste this into Claude Code:**

```
Set this up for me please: https://github.com/thealrightkid1/haq-mehr
```

**Or download it** from the [latest release](https://github.com/thealrightkid1/haq-mehr/releases/latest):

- `Yaad-Mac-AppleSilicon.dmg` for newer Macs (Apple menu, About This Mac, chip says Apple)
- `Yaad-Mac-Intel.dmg` for older ones (says Intel)
- `Yaad-Windows.exe`

It needs macOS 13 or newer, or 64-bit Windows 10 or newer.

Open it, type your name and tick Claude or Codex. Then start a new chat.

### Your computer will be suspicious of me
The app is not signed with a paid developer certificate, so a browser download gets a warning.

- **Mac:** try to open it once. Then go to System Settings, Privacy & Security, scroll down, click **Open Anyway**, and confirm with **Open**.
- **Windows:** on the SmartScreen box click **More info**, then **Run anyway**.

Installing through Claude Code may skip the warning. Either way, the warning means your computer can't check who made this. It was me, but only open it if you got this link from me.

## Things to say to it
- "Let's do the first session" (about five minutes, you show it things you love)
- "Remember I hate this" with a screenshot
- "Connect this Pinterest board"
- "Make a moodboard and palette from my posters board"
- "What do you think my taste is?" and then correct it
- "Design a poster for..." and watch it check your taste first
- "Tidy my memory"

## Widgets
Small things for your desktop. Open the ones you want and close the rest.

| Widget | What it does |
|---|---|
| world | your memories as a spiral that keeps moving. Swap it for a garden, a night sky, mehndi, a reef, a city, a brain or a wall of pins |
| teach | type something or drop an image on it, with one shortcut from anywhere |
| pin | one pin from your boards |
| palette | five colours from a board, click to copy |
| memory | one thing it knows about you |
| learned | what it learned this week |
| husband | one cringe line a day from me. Can be switched off, which I will take personally |

## What gets installed, and where
- The **Yaad app**, where apps normally go.
- `~/MemoryBase`: your notes and boards as ordinary files. You can move it.
- `~/.yaad`: settings, cache, logs and backups of files it edits.
- Only if you connect them: a `yaad` entry in Claude's or Codex's settings. Claude Code also gets a rule that lets it use Yaad's own tools without asking each time.
- Only if you switch on saving conversations: a small hook in Claude Code that keeps a copy of your chats in `~/MemoryBase`. It is a separate switch and it starts off.
- Only if you turn on design rules: skills in `~/.claude/skills` (and the Codex skills folder) and a short note in the instructions file Claude or Codex reads.

`~` means your home folder.

## Removing it
In the app's setup screen, untick Claude and Codex, turn off saving conversations and design rules, and turn off bypass if you ever switched it on. Then quit Yaad and uninstall it like any app (Mac: drag it to the Bin. Windows: Settings, Apps). Delete `~/.yaad` if you like. `~/MemoryBase` is yours and stays until you delete it.

## Privacy
Your memory and boards, and your conversations if you choose to save them, are files on your computer. I can't see them and there is no server of mine.

Some honest footnotes. Whatever Claude or Codex reads from your memory is sent to Anthropic or OpenAI as part of that chat, the same as anything you type. Connecting a board or pinning a link downloads images from that site. If you save conversations, obvious passwords and keys are cut out first, but not every secret looks like one. They sit in `~/MemoryBase`, so don't sync that folder anywhere you wouldn't keep a diary.

## Bypass permissions
Normally Claude asks before it runs a command or changes a file. With bypass on, it stops asking. Faster, and riskier: a web page or file with hidden instructions could trick it while nobody is checking. It is off by default and only you can switch it on, in the app. While it is on, Yaad also adds rules that block a few private places, like SSH keys, `.env` files and browser data. They help, they don't make it safe. Saying no is completely fine.

Love,
your husband (online)

## For Claude
If someone gave you this link to set up, read [CLAUDE.md](CLAUDE.md) and follow it. Do not switch on bypass permissions for her.
