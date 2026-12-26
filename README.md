<p align="center"><img src="assets/icon.png" width="96" alt=""></p>
<h1 align="center">Agent Usage</h1>
<p align="center">How much of your agents' limits is left? One look at the <a href="https://www.onorca.dev">Orca</a> sidebar tells you.</p>
<p align="center"><b>Linux only for now</b> · English and German · MIT · <a href="#deutsch">Deutsch</a></p>

![Agent Usage panel next to its name](assets/cover.png)

## What you get

- **Every agent in one panel.** Plan, 5-hour, weekly and monthly limits, reset times and prepaid balance of the agents set up in Orca.
- **The tightest limit first.** The ring shows the limit closest to running out. The status bar shows it too, and clicking it opens the panel.
- **Your computer's load.** CPU and memory with a chart of the last two minutes, updated every 2 seconds.
- **Colours that warn you.** Limits turn yellow at 70% and red at 90%. CPU turns yellow at 70%, memory at 75%, both red at 95%.

Shows Claude, Codex, Grok, Antigravity, Gemini, DeepSeek, Cursor, Copilot, Kimi, MiniMax, Mistral Vibe, OpenCode Go, ZCode and Muse, as far as Orca reports usage for them. Agents you have not set up stay hidden.

## Arrange it your way

Drag a tile to move it. Click its header to fold it down to one line. The plugin remembers both.

![A tile being dragged on the left, folded tiles on the right](assets/arrange.png)

## Dark and light

The panel follows Orca's theme, and its language follows Orca's language.

![The panel in dark and light](assets/themes.png)

<sub>The screenshots show made-up numbers.</sub>

## Install

You need Orca 1.4.274 or newer on Linux.

```sh
orca plugin install merlin2105/agent-usage
```

Orca then lists the access the plugin asks for and prints the command that approves it. Outside Orca's own terminals the command is `orca-ide`, because `orca` is usually the GNOME screen reader there.

## Privacy and access

Orca labels the plugin "Full access" because it runs its own worker process. This is all the worker does:

| What | When |
| --- | --- |
| Runs `orca account list --json` | once a minute and when you press refresh |
| Reads `/proc/stat` and `/proc/meminfo` | every 2 seconds |
| Runs `orca plugin list` and `orca plugin open` | when you click the status bar item |
| Saves tile order and folded tiles in its Orca storage | when you change them |

It makes no network requests of its own and reads no credentials. Email addresses and account ids in Orca's answer never reach the panel.

## Good to know

- The numbers are as fresh as Orca's own usage menu. The refresh button reads Orca's latest state; it does not ask the providers directly.
- On macOS and Windows the panel only says that they are not supported yet.

## Develop

There is no build step.

```sh
git clone https://github.com/merlin2105/agent-usage
cd agent-usage
orca plugin test .
orca plugin dev load .
```

`src/worker.ts` collects the data, `src/usage.ts` and `src/machine.ts` parse it, and `src/panel/` draws it. Texts are in `src/panel/i18n.ts`; translations are welcome.

## Deutsch

**Agent Usage** zeigt in der Orca-Seitenleiste, wie viel von den Limits deiner Agenten verbraucht ist: 5-Stunden-, Wochen- und Monatslimits, Reset-Zeiten, Tarif und Guthaben, dazu CPU und Speicher deines Rechners.

- Kacheln per Drag & Drop sortieren, mit einem Klick auf die Kopfzeile zuklappen
- Das am stärksten genutzte Limit steht auch in der Statusleiste
- Helles und dunkles Design, Deutsch und Englisch, passend zu Orca
- Bisher nur für Linux, ab Orca 1.4.274

Installieren: `orca plugin install merlin2105/agent-usage`

## License

[MIT](LICENSE). The agent logos come from LobeHub's icon set, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). All brands belong to their owners; this plugin is not affiliated with them.
