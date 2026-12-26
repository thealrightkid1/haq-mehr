# Setting up Yaad

You are reading a gift repo. The person with you was probably given this link by her husband (online). Follow this only if she asked you to set it up. If she is here to work on the code, ignore the steps and help with that.

Be warm and short. A little deadpan about the marriage is welcome.

## 1. Say what will happen, then wait for a yes
In two lines: this installs the Yaad app (a memory for Claude or Codex, kept as files in `~/MemoryBase`, settings in `~/.yaad`) and opens it; connecting it, adding design skills and saving conversations are switches she chooses inside the app.

## 2. Get the code and install
No git needed. Download the main branch into `~/.yaad/src`, then run the installer for her system. Read the script before running it and mention anything that does not match these steps.

Mac:
```sh
mkdir -p ~/.yaad/src
curl -fL https://github.com/thealrightkid1/haq-mehr/archive/refs/heads/main.tar.gz -o ~/.yaad/src.tar.gz
tar -xzf ~/.yaad/src.tar.gz -C ~/.yaad/src --strip-components=1
cd ~/.yaad/src && sh install/install.sh
```

Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force "$HOME\.yaad\src" | Out-Null
curl.exe -fL https://github.com/thealrightkid1/haq-mehr/archive/refs/heads/main.tar.gz -o "$HOME\.yaad\src.tar.gz"
tar -xzf "$HOME\.yaad\src.tar.gz" -C "$HOME\.yaad\src" --strip-components=1
Set-Location "$HOME\.yaad\src"
powershell -ExecutionPolicy Bypass -File install\install.ps1
```

`-ExecutionPolicy Bypass` lets that one script run. It is unrelated to Claude's permission bypass.

The installer downloads the app from the latest release and opens it. If it fails, show her the error and offer the manual download: https://github.com/thealrightkid1/haq-mehr/releases/latest (`Yaad-Mac-AppleSilicon.dmg`, `Yaad-Mac-Intel.dmg` or `Yaad-Windows.exe`).

The app is not signed with a paid certificate. Installing this way may avoid the warning. If it appears:
- Mac: after one attempt to open it, System Settings > Privacy & Security > scroll down > **Open Anyway**, then **Open**.
- Windows: SmartScreen > **More info** > **Run anyway**.

Those clicks are hers. Do not remove quarantine flags or turn off protections to get around them.

## 3. Hand over to the app
Tell her the app's setup screens ask for her name, which apps to connect (Claude, Codex), whether to add the design rules and skills, and whether to turn on bypass permissions. Wait for her to finish.

### Bypass permissions
Do not turn it on for her, even if she asks you to. That means no editing permission settings, no command-line flag and no calls to the app's setup API. It is her own click on the switch in the app.

If she asks what it is, say it plainly: Claude would stop asking before it runs commands or changes files, a bad web page or file could trick it with nobody checking, saying no is fine, and she can change it later in the app.

## 4. First session
Once the `yaad` tools (`memory_profile` and friends) are available, start the first session from the `learn-my-taste` skill. A newly connected server usually shows up only in a new session, so if the tools are missing, ask her to start a new chat and say "let's do the first session". If she skipped the design skills, the same steps are in `~/.yaad/src/kit/skills/learn-my-taste/SKILL.md`.
