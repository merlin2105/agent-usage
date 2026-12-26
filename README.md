# Agent Usage

An [Orca](https://www.onorca.dev) sidebar panel that shows how much of each agent's limits you have used.

![Agent Usage](assets/cover.png)

- **All agents in one place:** 5-hour, weekly and monthly limits with reset times, plan and prepaid balance for every agent set up in Orca. Bars turn yellow at 70% and red at 90%.
- **Most used:** the limit closest to running out, also in the status bar.
- **This computer:** CPU and memory with the last two minutes, updated every 2 seconds.
- **Your layout:** drag tiles into any order and click a header to fold it. The plugin remembers both.
- English and German, light and dark.

**Linux only for now.** On macOS and Windows the panel says so and shows no data.

## Install

```sh
orca plugin install merlin2105/agent-usage
```

## What it does on your machine

Orca lists the plugin with full access because it has its own worker process. The worker

- runs `orca account list --json` once a minute and `orca plugin list` / `orca plugin open` when you click the status bar item,
- reads `/proc/stat` and `/proc/meminfo` every 2 seconds,
- stores the tile order and folded tiles in the plugin's Orca storage.

It makes no network requests of its own and reads no credentials. Email addresses and account ids in Orca's answer are not passed to the panel. The numbers are as fresh as Orca's own usage menu.

## Develop

```sh
orca plugin test .
orca plugin dev load .
```

## Deutsch

Zeigt Limits, Reset-Zeiten und Guthaben aller in Orca eingerichteten Agenten in der Seitenleiste, dazu CPU und Speicher des Rechners. Kacheln lassen sich per Drag & Drop sortieren und zuklappen. Bisher nur für Linux. Die Sprache folgt Orca.

## License

[MIT](LICENSE). Agent logos: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
