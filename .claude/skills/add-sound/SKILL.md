---
name: add-sound
description: Give something in Claws of Blood a sound, or change one. Use for any work in sounds/ and whenever a move, creature or place should be heard.
---

# Add a sound

All sounds are calculated in Blood, in `sounds/`. No recordings and no generated audio.

**Claude makes and picks the sounds alone** (Korbi, 31 December 2026). Make them only for a thing that exists and looks right, never ahead of time.

1. **One sound** for exactly this thing, with a character of its own and a short name. Write it in Blood with the tools of `sounds/kit.blood`, as a new id behind `sounds_render`, and let it follow the times of what it belongs to.
2. **Same loudness.** Set `LEVELS` in `sounds/root.blood` by measuring, for example with `ffmpeg -i x.mp3 -af ebur128 -f null -`. The README gives the values to aim for. You can't hear them, so say that they were checked by numbers only.
3. **Look at it:** a picture of its spectrum shows whether each part comes at its moment.
4. **Put it on the page of sounds** (`sounds/host.ts`), and give it its event in `events`, `lasting` or `scenes` of `sounds/sound.ts`. That is the one list of what is heard when.
5. **Call it from the page:** `window.Sound?.play('hoozap.charge', { strength, metres, pan })` for something that happens, `Sound.keep` every frame for something that goes on, `Sound.scene` for a place. What must not come a moment late, such as an attack, is announced once with `Sound.prepare`. The page must work without it.

6. **Try it by hand** in the built page: do the thing that makes the sound, and check that the right one starts, that it stops, and that mute works. See "Try it by hand" in the skill `check-look`.

Rules:

- A sound follows what happens: louder with strength, duller and later with distance, from the side it comes from.
- Thunder comes as late as its distance asks for, 343 metres a second.
- A looping sound has no audible seam, and one that repeats often has a pause (`gap`) and another `seed` each time.
- Browsers allow sound only after a tap or a key. `sound.ts` takes care of that and of the mute button.
