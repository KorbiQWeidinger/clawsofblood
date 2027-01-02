---
name: build-biome
description: Build or change a Claws of Blood biome, its land, water, rocks, trees, plants, weather or world rules. Use for any work in biomes/ and before starting a new biome.
---

# Build a biome

Read `docs/worlds.md` first: it explains the folders, the rules of the world, shapes at a distance and what a creature needs. This is the order of work.

**A new biome starts only when Korbi asks for it.** Its picture is approved by Korbi before any code.

Stop after each step, show it (skill `check-look`) and wait for the verdict.

## Steps for a new biome

1. **Picture.** Put it at `biomes/y/inspiration.png`. Note the mood, the three or four things that make the place, where light comes from, and what hides the horizon.
2. **One small island** with one tree and one rock, in the final style. *Done when Korbi likes the style.* Only then the endless world.
3. **Land and water** as functions of a place, with their rules as tests over far-apart places.
4. **What a creature needs:** ground, rock, air, push. Same meaning and units as in Voltwood, so that existing creatures work at once.
5. **Large things**, each with four forms for the distance and firm ground to stand on.
6. **Small things**, one line each in the table of niches. Every one has a reason to be where it is.
7. **Air:** wind, mist, sky, weather. One wind for everything.
8. **Speed** on Korbi's phone, with room left for a creature of about 100,000 triangles.
9. **Sounds**, each when its thing is right: skill `add-sound`.
10. **Into the game:** the list "To add a biome" in `docs/worlds.md`.

## Adding or changing one thing

1. Shape it alone, in the gallery: a line in `ASSETS`, an arm in `grow`. Look at six numbers side by side.
2. Give it a place in the table of niches or in `place.blood`, with a reason.
3. Give it its simpler forms, with the same outline.
4. Fly through at least three places, one of them where it is common.
5. Count what the new rule left over: is there still enough of everything else?

## When something looks wrong

Find the rule that would have prevented it, write it as a test that fails, then fix the code. Check the same spot and other places: a repair for one spot often breaks another.

## Before you show it

- Nothing is in it that Korbi did not ask for. Further ideas go into your reply, in words.
- You have tried it by hand on every page it appears on, the game too: "Try it by hand" in the skill `check-look`.
- `./check.sh` passes, and no rule was made looser to get there. If one had to be, say so.
- A film through at least six far-apart places, looked at picture by picture: gaps, floating things, slabs, plants in the ground, water without a shore, shapes that jump.
- Triangles and draw calls at the same places, compared with before.
- Every page that uses the module still works, the page of parts and the game too. Trunk widths and wind are repeated in `play/land.blood`.
