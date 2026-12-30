# Wildbeat design

Wildbeat is a 3D action game played in the browser. You wake up as a random animal in an endless world made of particles, fight wild monsters in real time, and become the ones you beat. The world lives only as long as someone is playing: when the last player leaves, everything starts from scratch.

The name carries the three ideas behind the game: the wild keeps beating while people play, everything is made of particles, and it is built with [Bloodlang](https://github.com/anomalyco/blood).

## How to read this document

Korbi is the architect and makes the game decisions. Claude proposes and builds. Every rule below has one of three labels:

- **Decided**: Korbi chose it. It changes only when Korbi says so.
- **Proposed**: Claude's suggestion, or Claude's reading of something Korbi said. Work continues on that basis until Korbi overrules it.
- **Open**: needs an answer from Korbi. All open questions are collected [in one table](#open-questions), each with the default to build towards in the meantime.

Last updated: 30 December 2026.

**Starting over.** On 30 December Korbi decided to begin again from an empty page and go in smaller steps. This document still describes the game Wildbeat is meant to become. Wherever it says "the current build" or "the first build", or calls something done, it means the earlier version on the branch [`existing-game`](https://github.com/KorbiQWeidinger/wildbeat/tree/existing-game). Nothing from it is in the game now.

## The game loop

```mermaid
flowchart LR
  T[Title screen] --> S[Spawn as a random animal]
  S --> E[Explore]
  E --> F[Fight]
  F -->|win| L[Gain experience, unlock the animal you beat]
  L --> E
  F -->|defeat| D[Lose the animal that fell]
  D --> S
```

**Decided**

- You start as a randomly selected animal.
- Beating a monster unlocks it as an animal you can play.
- When you are defeated, you lose the animal that fell and must beat one again to get it back. Everything else stays, and your other animals keep their levels. You carry on as a random animal.
- A few computer-controlled creatures (NPCs) are around you at the start.
- The game should be something to play forever, and the best in its category.

**Proposed**

- After a defeat, the random animal is one you still have. If you have none left, it is a new one at level 1.
- Each animal has its own level and abilities. This follows from the defeat rule.

**Open**: [what the starting area must guarantee](#open-questions) (question 3).

## Title screen and spawning

**Decided**

- The title screen shows only an animation, made of particles in a 3D particle landscape.
- Red lightning strikes a dark valley. Each strike is a heartbeat, and its branches spread through the ground like blood vessels. The red is a nod to Bloodlang.
- Enter, A or a touch starts the game.
- You are spawned into the world through a particle animation.

**Proposed**

- The first input also starts the sound, because browsers keep a page silent until the player interacts with it.
- The world loads behind the title animation, so there is no separate loading screen.

![Red lightning striking a dark valley, its branches spreading through the ground](design/images/look-title.jpg)

*The chosen direction for the title screen. This is a mood image, not the game.*

**Open**: [a "Made with Blood" line before the title](#open-questions) (question 8).

## Creatures

**Decided**

- Korbi signs off every creature design before it is built. The nine below are approved.
- The names Hoozap, Serpyre, Tortree, Splotter, Zapray, Shadeleon and Glowlotl are final. New names follow the same taste: short, playful and clear at once.
- Each animal moves in its own way: some fly, some run, some swim.

**Proposed**: the names Chillynx and Flambat, and the element and movement of every creature.

| | | |
|---|---|---|
| ![Hoozap, a dark blue owl with gold-edged wings](design/images/creature-hoozap.jpg) **Hoozap**<br>Thunder owl. Storm, flies. | ![Serpyre, a bronze snake with a frill like a burning sun](design/images/creature-serpyre.jpg) **Serpyre**<br>Fire snake. Fire, slithers. | ![Tortree, a tortoise with a glowing forest on its shell](design/images/creature-tortree.jpg) **Tortree**<br>Forest turtle. Nature, walks. |
| ![Splotter, a teal otter holding a ball of water](design/images/creature-splotter.jpg) **Splotter**<br>Water otter. Water, runs and swims. | ![Zapray, a dark ray with lightning in its fins](design/images/creature-zapray.jpg) **Zapray**<br>Volt ray. Storm, swims. | ![Chillynx, a dark lynx with a mane of ice](design/images/creature-chillynx.jpg) **Chillynx** (working name)<br>Ice lynx. Ice, runs. |
| ![Flambat, a black bat with cracked lava wings](design/images/creature-flambat.jpg) **Flambat** (working name)<br>Lava bat. Fire, flies. | ![Shadeleon, a black chameleon trailing purple smoke](design/images/creature-shadeleon.jpg) **Shadeleon**<br>Shadow chameleon. Shadow, walks. | ![Glowlotl, a glowing axolotl](design/images/creature-glowlotl.jpg) **Glowlotl**<br>Light axolotl. Light, glides through water and air. |

Hoozap's picture is the particle version. The other eight are concept images that the particle versions are built to match.

**Open**: [what a swimmer does on land](#open-questions) (question 4).

### Legendaries

**Decided**: there is only one of each legendary in the world. One player at a time can be it, and when that player falls, it roams free again for others to hunt.

No legendary has been designed yet. **Open**: [what happens while its player is offline](#open-questions) (question 5).

## Fighting

**Decided**

- Fights are real-time. You move, dodge and aim live, and stamina limits how often you can act.
- There are seven elements: fire, ice, water, nature, storm, shadow and light. Each is strong against some and weak against others.

**Proposed**

- The first five form a circle, in which each beats one and loses to one. Shadow and light stand apart and are strong against each other:

| Element | Strong against | Because |
|---|---|---|
| Fire | Ice | it melts it |
| Ice | Nature | it freezes it |
| Nature | Storm | roots ground the lightning |
| Storm | Water | it electrifies it |
| Water | Fire | it puts it out |
| Shadow | Light | it swallows it |
| Light | Shadow | it drives it away |

- A strong hit does 1.5 times the damage and a weak hit two thirds. The advantage should matter without deciding the fight alone.
- Monsters always show a glow before they strike. That is your cue to dodge.

**Open**: [which element beats which](#open-questions) (question 2).

### Current numbers

These are stand-ins in the current build, not decisions. They are listed so that they can be judged while playing.

| Rule | Now |
|---|---|
| Your health | 100, plus 10 per level; heals 1.5 a second |
| Stamina | 100; refills at 30 a second after 0.7 seconds of rest |
| Strike | costs 12 stamina, does 11 damage plus 3 per level |
| Dodge | costs 22 stamina; nothing can hit you for about a third of a second |
| Sprint | costs 14 stamina a second |
| Switching animals | costs 20 stamina and takes half a second; resting animals heal 1% of their health a second |
| Wild monster | 26 health plus 10 per level; hits for 6 plus 2.5 per level, after a 0.55-second warning |
| Monster level | rises by about one for every 350 metres from the start |

## Levelling up

**Decided**: you do both. You pick abilities as you level, and your animal evolves at a few big milestones.

**Proposed**

- At each level you choose one of three abilities: a new attack, or an upgrade to one you have.
- You choose when you are ready. A level-up during a fight never interrupts it.
- Your animal evolves at levels 10 and 25, which makes three forms for each creature.
- Abilities come first. An evolved form is added once Korbi has approved its design.
- Experience needed for the next level is 40 times your current level, and a monster gives 14 times its own level. These are stand-ins too.

## Switching animals

**Decided**

- You can switch to any animal you have unlocked at any time, even in the middle of a fight.
- Your animal dissolves into particles and re-forms as the next one. This costs stamina, and the elements make it a tactical choice.
- You hold a button to open a wheel and point at the animal you want.

**Proposed**

- Each animal keeps its own health, and resting animals heal slowly. Otherwise switching would be a free way to heal or to dodge every defeat.
- The wheel holds up to eight animals. With more than eight unlocked, you choose which ones are on it.

![A wheel with six animals, the owl selected](design/images/look-switching.jpg)

*The chosen direction for switching. The words and the repeated turtle are mistakes in the mood image.*

## Screen and menus

**Decided**

- While playing, the screen shows only your health and stamina, at the top right.
- They are two slim curved bars made of particles, red for health and gold for stamina, that crumble into sparks as they empty.
- A separate, carefully designed screen shows your level, your abilities and the rest. It is made of particles, without panels.
- On that screen your animal floats in the middle, and each ability circles it as a small particle sculpture. Locked abilities are dim and half formed.
- While the game is in development, the frame rate and a few other numbers are always visible, without pressing a key.

**Proposed**

- A monster's health appears above it only during a fight. It belongs to the world, not to your screen.
- Your element, experience and unlocked animals live in the separate screen.
- Every action works with keyboard and mouse, a controller, and touch.

![An ice lynx in a snowy valley with two curved particle bars at the top right](design/images/look-bars.jpg)

*The chosen direction for the bars. This is a mood image, not the game.*

![A thunder owl made of glowing grains, circled by a lightning bolt, wings, a claw and a half-formed storm cloud](design/images/look-level.jpg)

*The chosen direction for the level and abilities screen. This is a mood image, not the game.*

**Open**: [how evolutions appear on that screen](#open-questions) (question 1).

## The world

**Decided**

- The world is infinite and made of particles.
- It has many regions, not one style.
- It should look like a big-budget game or better, and run extremely fast.
- The overall look is a cinematic storm: realistic, dark and film-like.

![An ice lynx facing a thunder owl on a stormy, rocky coast](design/images/look-gameplay.jpg)

*The chosen direction for the whole game. This is a mood image, not the game. Its bars are replaced by the curved ones above.*

**Proposed**: four regions to begin with, each a few kilometres across. Each gets its own weather and light within the storm look.

| Region | Land | At home here |
|---|---|---|
| Forest | hills, meadows, distant peaks | Tortree, Splotter in its lakes and coasts |
| Desert | dunes and table mountains | Serpyre, Flambat |
| Ice | sharp peaks and snow drifts | Chillynx |
| Storm coast | stepped cliffs, islands and inlets | Hoozap, Zapray |

Every player's device grows the same world from the same starting number, so no map is ever downloaded.

![A fox-like stand-in animal fighting a purple one in a meadow with trees](design/images/build-first-fight.jpg)

*The first playable build. The two animals are stand-ins until the real creatures are added, the bars will move to the top right, and the light will change to the darker look above.*

## Playing together

**Decided**

- Single-player comes first, then multiplayer without a game server.
- There is one connected world for everyone. Players connect directly to each other, and only when they are close.
- A free public service introduces players to each other.
- A friend's link brings you together.
- Progress is never stored on your own device. The devices of other online players hold it and give it back when you return, somewhat like a blockchain.
- If nobody is playing, everyone starts from scratch.

**Proposed**

- A friend's link takes you to where they are.
- New players start near others, because people would rarely meet by chance in an endless world.
- About 10 to 20 players can be connected in one spot. That is an estimate to be tested.

### How progress survives

This is the least proven part of the design, so it gets a small test of its own before the game depends on it. All of it is **Proposed**.

1. Your browser creates a secret key the first time you play. The key proves who you are. It is the only thing kept on your device, and it contains no progress.
2. When something important happens, such as a level-up, players nearby confirm it and sign it.
3. Several other online players each keep a copy of your signed record.
4. When you return, your device asks for the copies and takes the newest one that carries valid signatures.
5. If nobody answers, there is no world to return to, and a new one begins.

The introduction could use [Trystero](https://github.com/dmotz/trystero), an existing library that connects browsers through free public relays. It encrypts the introductions, and game data never passes through the relays.

### What Korbi's rules lead to

- **Playing alone means losing everything when you close the page.** Nobody else holds a copy. Until multiplayer exists, this is true of every session.
- **"Only connect when close" cannot hold for saved progress.** If only neighbours held your copies, walking away from them would strand your progress. So each player also needs a few light connections to distant players, used only for safekeeping.
- **Losing your browser data loses your character**, because the key goes with it.
- **The world can split.** Two groups that cannot reach each other would each believe they are the only world. When they meet, the older world decides who holds each legendary, and each player keeps their own record. The land is the same in both.
- **Two players could briefly be the same legendary**, for the same reason. The one who won it first keeps it.
- **Cheating can be made harder, not impossible.** Other players' devices can reject impossible jumps, but no referee exists.
- **Some networks block direct connections.** Without a relay server, those players can only play alone.
- **Players who connect can see each other's internet address (IP).** That matters more with strangers than with friends, so the game should say so before connecting.

## Sound

**Decided**: sound and effects are generated with Blood if possible. It is: the first build makes its effects, wind, thunder and music that way, with no recordings.

**Proposed**: the world has a heartbeat you can hear and see. It is strong when many people play and faint when few are left, so the game's main rule is something you feel. The music already has a heartbeat in it, but it does not react to players yet.

## How it is built

- The land, creatures, visual effects and sound come from Blood code that runs in the browser (WebAssembly). A thin layer of JavaScript passes them to the graphics card (WebGL 2) and the speakers.
- The game is one self-contained page of about 310 KB. It loads no models, images or recordings.
- The rules run in fixed steps and use no clock or outside input, so the same inputs always give the same result. That is what lets other players' devices check each other later.
- About 50 animals on screen is the design target. Distant ones use fewer particles: a creature has up to 400,000 up close and 12,000 far away. Legendaries may use 600,000.
- **Proposed** speed target: 60 frames a second on a recent laptop. The speed on a real graphics card has not been measured yet.
- **Decided**: the game goes public only after Korbi has seen it.
- The page can be published for free with GitHub Pages, which has a [soft limit of 100 GB of traffic a month](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). At today's size that is roughly 300,000 visits.

## Build order

**Open** since the restart: Korbi chooses what is built first. The order below is the earlier plan.

1. **First playable**: endless world, one stand-in animal, fights, levels, sound. Done.
2. **The real game feel**: the storm look, the nine creatures, title screen, spawning, the two bars, animal switching.
3. **Depth**: elements, abilities, the level screen, unlocking animals, the defeat rule.
4. **Together**: a small test of saved progress first, then nearby players and friend links.
5. **Forever**: legendaries, evolved forms, more regions and more creatures.

## Open questions

| | Question | Default until answered |
|---|---|---|
| 1 | How do evolutions appear on the level and abilities screen? | The next form stands behind your animal as a faint outline of particles |
| 2 | Which element beats which? | The table under [Fighting](#fighting) |
| 3 | What must the starting area guarantee? Korbi's sentence "we must ensure" was cut off. | A few creatures nearby, all at your level or below |
| 4 | What do swimmers such as Zapray do on land? | They glide just above the ground, slower than in water |
| 5 | What happens to a legendary while its player is offline? | After 10 minutes away it roams free again |
| 6 | Are the names Chillynx and Flambat final? | Used as working names |
| 7 | Should the world's heartbeat change with the number of players? | Heard in the music only, without changing |
| 8 | Should a short "Made with Blood" line appear before the title? | No, because the title screen shows only the animation |

## Decision log

All decisions were made by Korbi on 29 and 30 December 2026.

| Topic | Decision | Not chosen |
|---|---|---|
| Name | Wildbeat, without a subtitle | "Heartbeat of the Wild" as name or subtitle, and many others |
| Fights | Real-time action | Turn-based; real-time with slow motion |
| Players | Single-player first, then multiplayer without a server | Single-player only; multiplayer from the start |
| World | Many regions | One stormy or one bright style |
| Levelling | Abilities and evolution | Only one of the two |
| Movement | Each animal in its own way | Everyone flies; flight as a reward |
| Joining friends | By link | Swapping long invite codes |
| Elements | Fire, ice, water, nature, storm, shadow and light, with strengths and weaknesses | The first five only; elements for style only; none |
| Defeat | You lose the animal that fell, keep everything else, and carry on as a random animal | Keep only the unlocked animals; restart at half your level; respawn as the same animal; start over completely |
| Switching animals | Any time, even mid-fight, for stamina | Only outside fights; only after a defeat |
| Switching control | Wheel, opened by holding a button | Ring of animals in the world; row of portraits |
| Overall look | Cinematic storm | Bright storybook; world of light points |
| Title screen | Red lightning that spreads through the ground like blood vessels | Pulse through a valley; beating heart; lightning that becomes animals; red veins; red river; falling drop |
| Health and stamina | Two curved particle bars | Heart ring; heartbeat line |
| Level and abilities screen | Abilities circling your animal as particle sculptures | Menus with panels; veins of light; swirling orbs; lightning tree |
| Starting over | Empty page, small steps, earlier version kept on a branch | Fixing the earlier version |
| Speed readout | Always visible during development | Shown with a key |
| Going public | Only after Korbi has seen the game | Going live on the night of 30 December |
| Beaten monsters | You can become them | Only fight them; they fight beside you |
| Legendaries | One of each in the world | Rare bosses for everyone; group events |
| Saved progress | Held by other online players, never on your own device | |
| Creatures | Owl, snake, turtle, otter, volt ray, lynx, bat, chameleon, axolotl | Fox, ram, moth, hare, pangolin, stag, octopus, wolf, lemur, beetle |
