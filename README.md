# Agent Nutzung

Orca-Plugin: zeigt Limits, Reset-Zeiten und Guthaben aller eingerichteten Agenten in der Seitenleiste, dazu das am stärksten genutzte Limit in der Statusleiste.

Oben steht die CPU- und Speicherauslastung dieses Rechners (alle 2 Sekunden aus `/proc`). Alle Bereiche lassen sich zuklappen und per Drag & Drop sortieren; das Plugin merkt sich das in seinem Orca-Speicher.

`src/worker.ts` ruft jede Minute `orca account list --json` auf, `src/usage.ts` bereitet die Antwort auf, `src/panel/` zeichnet sie. E-Mail-Adressen und Konto-IDs gehen nicht ans Panel. Bisher nur für Linux.

```sh
orca plugin test .
orca plugin dev load .
```

Logos: `@lobehub/icons-static-svg` (MIT). Die Marken gehören den jeweiligen Anbietern.
