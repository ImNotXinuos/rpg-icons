# Aetheria — ready-made character assets

This directory contains the currently connected base character portrait.

## Visual implementation rule

Aetheria uses **complete pre-rendered character illustrations**. Do not construct the hero by placing armor PNGs over a mannequin with CSS, canvas, or DOM layers.

When a complete character render is available, the game should switch the single portrait image as a whole. Equipment slots and stats remain separate game data.

## Prepared asset pack

The structured asset pack supplied for this project contains 229 PNG files. Its normalized folder layout is:

- `characters/weapons/` — base hero and complete hero renders holding individual weapons.
- `characters/sets/<set-name>/` — complete hero renders for equipment-set variants.
- `equipment/armor/<rarity>/<set-name>/` — individual inventory icons for armor pieces.
- `equipment/weapons/icons/` — weapon inventory icons.
- `items/potions/` and `items/resources/` — potions and gathered resources.
- `pets/` — pet artwork.
- `ui/navigation/` and `ui/resources/` — interface and resource icons.

Original PNG artwork is preserved without editing. The JSON manifest in the prepared asset pack records dimensions, file sizes, and SHA-256 checksums.

Only `maneken.png` is currently present in this repository's `ready-made-kit/` folder. The remaining files from the structured pack still need to be added before their portraits can be selected in-game.
