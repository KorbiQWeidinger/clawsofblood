# Creature contract (Wildbeat)

How a creature plugs into the game. Provisional but stable enough to build against; changes will be announced.

## Where it goes

- Repository `KorbiQWeidinger/tbd`, base branch `claude/particle-monster-game`.
- One creature is one or more files named `creature_<name>*.blood` in the repository root, `namespace wilds`
  (same package as the game, so `Particle`, `Cloud`, `Rig`, `Motion`, `v3`, `paint` and friends are in reach).
- Touch no other file. Push to your own branch `claude/creature-<name>` cut from the base branch and tell the
  game thread; it merges. Tests go in `creature_<name>_tests.blood`.
- Toolchain: Blood 0.0.26. `blood check && blood lint && blood test --release` must pass.

## What a creature exports (plain `pub fn`, no `@export`)

```blood
pub fn <name>_traits() -> Traits            // name, how it moves, size, joint count, speeds
pub fn <name>_grow() -> Cloud               // every particle, in the rest pose
pub fn <name>_pose(m: Motion) -> Rig        // called every frame for every visible one: keep it cheap, no allocation beyond the Rig
```

`Traits`, `Motion` and `Rig` are in `creature.blood`; `Particle` and `Cloud` in `core.blood`.

## Space and scale

- Metres. `+Y` up, `+Z` forward (the way it faces), right-handed.
- Rest pose stands at the origin: the lowest point it rests on is `y = 0`, its middle is on `x = 0`.
  A flyer or swimmer is centred on the origin instead (the game puts it in the air or water).
- Real sizes: a body length around 0.6 to 3 m. Legendaries may be larger.

## Particles

`Particle { pos, width, tip, color, normal, kind, bone, sun, sky, glow, blend, fx }`, pushed with
`cloud.disc(p)` or `cloud.strand(p)`.

- **Discs** are oriented by `normal`, radius `width`. Kinds: `SKIN` (matte), `ROCK` (matte, for shell, horn, claw),
  `EYE` (glossy highlight), `LAMP` (emissive, uses `glow`), `LEAF` (soft, turns toward the viewer).
- **Strands** run from `pos` to `pos + tip` (at most 8 m), `width` at the root, tapering. Kinds: `FUR`, `FEATHER`,
  `NEEDLE` (rigid spine), `CRYSTAL` (emissive tapered blade: good for bolts, flames, shards).
- `color` is linear albedo, 0 to 1 (`paint(r, g, b)` converts a painter's sRGB colour).
- `sun` (0 to 1) is baked self-shadow from the fixed sun direction `sun()`; `sky` (0 to 1) is baked openness
  (ambient occlusion). Bake both: they are most of what makes a particle body read as solid.
- `glow` 0 to 1 is emission in the particle's own colour. Bloom picks it up.
- Packed precision: `pos` is full float, `normal` 8 bits per axis, `color` 8 bits, `width` up to 64 m in 1 mm steps.

## Detail by distance

`Cloud.pack_into` shuffles discs and strands, so **any prefix is an even thinning**. The game draws the first
`keep × count` particles and widens them by `keep^-0.6`. So: no ordering work for you, but do not rely on any
single particle being drawn, and keep important small features (eyes, markings) as several particles, not one.

Budget per creature at full detail: **up to 400,000 particles**, discs plus strands (about 13 MB). That full
detail is what the player's own animal and a creature at arm's length are drawn with, so spend it on matching the
concept image up close. Everything else is a prefix of the same buffer, so the creature must also read well at:

| Where | Share drawn | Of 400,000 |
|---|---|---|
| The player's animal, and others within 6 m | 100% | 400,000 |
| To 14 m | 35% | 140,000 |
| To 40 m | 12% | 48,000 |
| Beyond | 3% | 12,000 |

The aim is 50 creatures on screen, most of them in the last two rows. Check your creature at 12% and 3% as well
as at 100%: silhouette and main colours must survive. Legendaries may use 600,000.

## Pose

- Up to `JOINTS = 32` joints. Each particle follows joint `bone`, and leans toward joint `bone + 1` by `blend`
  (0 to 1). A snake or a tail sets `bone` to the segment and `blend` to how far along the segment the particle
  sits, and bends smoothly. Rigid parts leave `blend` at 0.
- `<name>_pose` returns a `Rig`: one `math.Mat4` per joint, mapping rest-pose positions to posed positions in the
  creature's own space. `rig.joint(i, turn, pivot, shift)` builds one from a rotation about a rest-pose pivot.
  The game then places the whole creature in the world (position, heading, pitch, roll); do not do that yourself.
- Joint 0 is the root body. Order chains so that `bone + 1` is the next segment along.
- Inputs are in `Motion`: time, distance travelled (`stride`: drive gait cycles from it so feet do not slide),
  speed, turn rate, climb rate, medium (ground, air, water), seconds into an attack or dodge, a hurt pulse, charge,
  `still` (seconds since it last moved) and `going` (seconds since it last stood still), for coiling up or sitting down.
  `rest` is the smooth version of the two: the game eases it to 1 over about 1.5 s of standing still and back to 0 over about 0.4 s of moving, so a pose driven by it never jumps.
  Blinking, breathing and idle fidgets come from `Motion.t`.

## Effects that come and go

Lightning, flames, a glowing orb that flares: give those particles `fx: 1`, `2` or `3`, and set the level each
frame with `rig.fx(channel, level)`. At level 0 they vanish; at 1 they are full size and glow. Flicker by changing
the level over time in `<name>_pose`. Always-on parts keep `fx: 0`.

## Not settled yet

Elements, abilities and attack shapes are Korbi's decisions and will be added to `Traits` when made.

## A fine version (optional)

A creature may also offer `<name>_grow_fine() -> Cloud`: up to about 1,000,000 particles, used only for the
player's own animal on a computer. It must use the same joints, blends and effect channels as `<name>_grow()`,
so the same pose drives both. The game shows the plain version first and swaps to the fine one when it has
grown in a worker; phones never ask for it. The game thread wires it into `species_grow_fine` in `species.blood`.
