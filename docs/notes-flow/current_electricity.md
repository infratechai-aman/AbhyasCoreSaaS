# Google Flow illustrations: Current Electricity

Generate each image in Google Flow, pick the most accurate of 4, and save it with
the file name shown, as `.webp` (or `.png`), 1600 px wide, in
`public/notes/current_electricity/`. Then tell Claude, who wires them in.

## Shared style (paste at the end of every prompt)

```
Style: bright, friendly educational illustration, like a premium hand-made study
poster. Soft watercolour-and-vector look, clean shapes, gentle shading, thin dark
outlines. Cream paper background (#fffdf6) with plenty of empty space. Palette:
indigo #4f46e5, violet #7c3aed, cyan #22d3ee, pink #f472b6, mint #34d399,
warm amber #f59e0b. Absolutely no text, letters, numbers, labels, watermarks or
logos anywhere. Subject centred, nothing touching the edges. Landscape 16:9.
```

## Section covers (wide, 16:9)

| File | Section | Prompt |
|---|---|---|
| `cover-current.webp` | Electric current | A glowing copper wire running across the frame, shown partly see-through, with tiny glowing particles streaming steadily through it; a small battery at one end and a lit bulb at the other. |
| `cover-drift.webp` | Drift of electrons | Close-up inside a metal wire: a neat 3D lattice of round, pale-violet ions, with small cyan electrons zig-zagging between them; a soft purple glow showing the overall direction of flow from right to left. |
| `cover-temperature.webp` | Resistivity and temperature | A coiled heating element glowing orange next to a cool silver copper wire and a small silicon chip, each sitting on its own little pedestal, side by side. |
| `cover-power.webp` | Electrical energy and power | High-voltage transmission towers stretching to the horizon across green fields at golden hour, cables catching the light, a small town with lit windows in the distance. |
| `cover-cell.webp` | EMF and internal resistance | A classic cylindrical dry cell cut open lengthwise to show its inside layers, next to a modern rectangular battery pack; soft energy glow around both. |
| `cover-kirchhoff.webp` | Kirchhoff's rules | Bird's-eye view of a neat circuit board where glowing paths split at a junction into two branches and join again, like rivers meeting; one closed loop of path glows brighter than the rest. |
| `cover-wheatstone.webp` | Wheatstone bridge | A wooden laboratory bench with a vintage galvanometer (needle dial, no numbers), four brass resistance coils arranged in a diamond, connected by neat copper wires. |
| `cover-meters.webp` | Ammeters, voltmeters, galvanometers | Three vintage analog meters on a lab bench, needles at different positions, dials blank with only tick marks, copper connecting wires curling between them. |

## Panel images (square-ish, 4:3)

| File | Panel | Prompt |
|---|---|---|
| `panel-metal.webp` | Metals | A coil of shiny copper wire with a few tiny glowing cyan dots moving along it. |
| `panel-electrolyte.webp` | Electrolytes | A glass beaker of pale blue liquid with two metal plates dipped in it; small pink and blue spheres drifting in opposite directions. |
| `panel-semiconductor.webp` | Semiconductors | A small silicon wafer chip on a clean surface, with a soft glow and a few tiny particles hopping across its surface. |
| `panel-bulbs-series.webp` | Series bulbs | Two light bulbs connected one after another on a single wire, the smaller one glowing brighter than the larger one. |
| `panel-bulbs-parallel.webp` | Parallel bulbs | Two light bulbs on two separate parallel wires from the same battery, the larger one glowing brighter. |

## After generating

1. Check each image against the physics (direction of drift, nothing impossible).
2. If any image contains text, regenerate it; never use one with text.
3. Drop the files in `public/notes/current_electricity/` and tell Claude.
