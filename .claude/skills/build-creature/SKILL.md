---
name: build-creature
description: Build or change a Claws of Blood creature, its shape, look, rig, moves or random versions. Use for any work in creatures/ and before starting a new creature.
---

# Build a creature

Read `docs/creatures.md` first: it explains the folders, the shape, seeds, the rig and how moves meet a biome. This is the order of work.

**A new creature starts only when Korbi asks for it.** Its design picture is approved by Korbi before any code. Names are short, playful and clear at once.

Stop after each step, show it (skill `check-look`) and wait for the verdict. Don't start two steps at once.

## Steps

1. **Picture.** Put the approved picture at `creatures/x/inspiration.png`. Note what makes the creature itself: outline, face, colours, the one thing that glows.
2. **Package.** Copy the frame of `creatures/hoozap/`: `package.blood`, `bundle.blood`, `build.sh`, the page and the tests, with its own name on every export. Add a line to `site/pages.txt`. Build it with a plain ball as shape, so that the page works before the art begins.
3. **Bare silhouette.** Masses and one skin, straight and symmetric. No coat, no colours. Compare the outline with the picture from the front, the side and behind. *Done when Korbi likes the proportions.*
4. **Face.** Eyes, lids, mouth. This decides whether people like it, so it gets its own round.
5. **Coat and long shapes**, then colours and painted light. Large shapes first, fine ones last. *Done when Korbi says the look is right.*
6. **Joint test.** Turn the head, fold or bend each limb to its end. Look for stretched feathers and folds at the neck, shoulder and hip. Fix the shape now: later it is fixed for good.
7. **Seeds.** Subtle differences, then rare looks. Show a few side by side.
8. **Facts** as records from `engine/rules/`, with its test, see `docs/creatures.md`, Facts and numbers.
9. **Moves**, in `creatures/x/moves/`, one at a time and in the order Korbi gives. For each: write how it has to feel as tests, then the rules, then the pose, then the camera. Add it to the page of moves (one arm in `part`, one line in `LIST`), look at it there, then try it in the empty biome.
10. **Sounds**, each when its move is right: skill `add-sound`.

## Changing one that exists

- Look: keep joints, proportions, the meaning of `pull` and `rig`, and every feature name. If one has to change, tell whoever works on the moves first.
- Moves: the picture of the rest pose must stay the same pixel by pixel.
- Take pictures of the same views before and after, and look at both.

## Before you show it

- A new move uses the keys there are, and is listed in the controls menu. Nothing on the game's screen explains it.
- Nothing is in it that Korbi did not ask for. Further ideas go into your reply, in words.
- You have tried it by hand on every page it appears on, the game too: "Try it by hand" in the skill `check-look`.
- `./check.sh` passes, with the tests listed in `docs/creatures.md`.
- Close-ups of face, neck, limb joints, feet and back next to the picture, and seeds 0, 24, 70 and 4821 without a fault.
- The number of triangles, compared with before. The creature shares its budget with the biome.
