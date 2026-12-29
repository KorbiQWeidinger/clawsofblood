# Wildbeat design

Wildbeat is a 3D action game played in the browser. You wake up as a random animal in an endless world made of particles, fight wild monsters in real time, and become the ones you beat. The world lives only as long as someone is playing: when the last player leaves, everything starts from scratch.

The name carries the three ideas behind the game: the wild keeps beating while people play, everything is made of particles, and it is built with [Bloodlang](https://github.com/anomalyco/blood).

## How to read this document

Korbi is the architect and makes the game decisions. Claude proposes and builds. Every rule below has one of three labels:

- **Decided**: Korbi chose it. It changes only when Korbi says so.
- **Proposed**: Claude's suggestion, or Claude's reading of something Korbi said. Work continues on that basis until Korbi overrules it.
- **Open**: needs an answer from Korbi. All open questions are collected [in one table](#open-questions), each with the default to build towards in the meantime.

Last updated: 30 December 2026.

## The game loop

```mermaid
flowchart LR
  T[Title screen] --> S[Spawn as a random animal]
  S --> E[Explore]
  E --> F[Fight]
  F -->|win| L[Gain experience, unlock the animal you beat]
  L --> E
  F -->|defeat| S
```

**Decided**

- You start as a randomly selected animal.
- Beating a monster unlocks it as an animal you can play.
- When you are defeated, you come back as a new random animal, and permanent unlocks carry over.
- A few computer-controlled creatures (NPCs) are around you at the start.
- The game should be something to play forever, and the best in its category.

**Proposed**

- Animals you unlock join the pool your next random animal is drawn from.

**Open**: [what you keep after a defeat](#open-questions) (question 3), and [what the starting area must guarantee](#open-questions) (question 5).

## Title screen and spawning

**Decided**

- The title screen shows only an animation: a pulse or thunder effect made of particles, in a 3D particle landscape.
- Enter, A or a touch starts the game.
- You are spawned into the world through a particle animation.

**Proposed**

- The first input also starts the sound, because browsers keep a page silent until the player interacts with it.
- The world loads behind the title animation, so there is no separate loading screen.

## Creatures

**Decided**

- Korbi signs off every creature design before it is built. The seven below are approved.
- The names Hoozap, Serpyre, Tortree, Splotter and Zapray are final. New names follow the same taste: short, playful and clear at once.
- Each animal moves in its own way: some fly, some run, some swim.

**Proposed**: the names Chillynx and Flambat, and the element and movement of every creature.

| | | |
|---|---|---|
| ![Hoozap, a dark blue owl with gold-edged wings](design/images/creature-hoozap.jpg) **Hoozap**<br>Thunder owl. Storm, flies. | ![Serpyre, a bronze snake with a frill like a burning sun](design/images/creature-serpyre.jpg) **Serpyre**<br>Fire snake. Fire, slithers. | ![Tortree, a tortoise with a glowing forest on its shell](design/images/creature-tortree.jpg) **Tortree**<br>Forest turtle. Nature, walks. |
| ![Splotter, a teal otter holding a ball of water](design/images/creature-splotter.jpg) **Splotter**<br>Water otter. Water, runs and swims. | ![Zapray, a dark ray with lightning in its fins](design/images/creature-zapray.jpg) **Zapray**<br>Volt ray. Storm, swims. | ![Chillynx, a dark lynx with a mane of ice](design/images/creature-chillynx.jpg) **Chillynx** (working name)<br>Ice lynx. Ice, runs. |
| ![Flambat, a black bat with cracked lava wings](design/images/creature-flambat.jpg) **Flambat** (working name)<br>Lava bat. Fire, flies. | | |

Hoozap's picture is the particle version. The other six are concept images that the particle versions are built to match.

**Open**: [what a swimmer does on land](#open-questions) (question 6).

### Legendaries

**Decided**: there is only one of each legendary in the world. One player at a time can be it, and when that player falls, it roams free again for others to hunt.

No legendary has been designed yet. **Open**: [what happens while its player is offline](#open-questions) (question 7).

## Fighting

**Decided**

- Fights are real-time. You move, dodge and aim live, and stamina limits how often you can act.
- There are about five elements, each strong against some and weak against others.

**Proposed**

- The five elements are fire, ice, water, nature and storm. Every one already has at least one creature.
- Each element beats one other and loses to one other:

| Element | Strong against | Because |
|---|---|---|
| Fire | Ice | it melts it |
| Ice | Nature | it freezes it |
| Nature | Storm | roots ground the lightning |
| Storm | Water | it electrifies it |
| Water | Fire | it puts it out |

- A strong hit does 1.5 times the damage and a weak hit two thirds. The advantage should matter without deciding the fight alone.
- Monsters always show a glow before they strike. That is your cue to dodge.

### Current numbers

These are stand-ins in the first playable build, not decisions. They are listed so that they can be judged while playing.

| Rule | Now |
|---|---|
| Your health | 100, plus 10 per level; heals 1.5 a second |
| Stamina | 100; refills at 30 a second after 0.7 seconds of rest |
| Strike | costs 12 stamina, does 11 damage plus 3 per level |
| Dodge | costs 22 stamina; nothing can hit you for about a third of a second |
| Sprint | costs 14 stamina a second |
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

**Decided**: you can change your animal, and the change is smooth.

**Proposed**: your animal dissolves into particles, which stream into the shape of the next one while you keep moving.

**Open**: [when you may switch](#open-questions) (question 1).

## Screen and menus

**Decided**

- While playing, the screen shows only your health and stamina, at the top right.
- Both bars should look cool, not like plain rectangles.
- A separate, carefully designed screen shows your level, your abilities and the rest.

**Proposed**

- The bars are streams of glowing particles.
- A monster's health appears above it only during a fight. It belongs to the world, not to your screen.
- Your element, experience and unlocked animals live in the separate screen.
- The frame-rate counter is hidden unless you ask for it.
- Every action works with keyboard and mouse, a controller, and touch.

### The look

Korbi is choosing between images of the gameplay, the title screen, the bars, animal switching and the level screen. The chosen ones go here.

## The world

**Decided**

- The world is infinite and made of particles.
- It has many regions, not one style.
- It should look like a big-budget game or better, and run extremely fast.

**Proposed**: four regions to begin with, each a few kilometres across.

| Region | Land | At home here |
|---|---|---|
| Forest | hills, meadows, distant peaks | Tortree, Splotter in its lakes and coasts |
| Desert | dunes and table mountains | Serpyre, Flambat |
| Ice | sharp peaks and snow drifts | Chillynx |
| Storm coast | stepped cliffs, islands and inlets | Hoozap, Zapray |

Every player's device grows the same world from the same starting number, so no map is ever downloaded.

![A fox-like stand-in animal fighting a purple one in a meadow with trees](design/images/build-first-fight.jpg)

*The first playable build. The two animals are stand-ins until the real creatures are added, and the bars will move to the top right.*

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
- The page can be published for free with GitHub Pages, which has a [soft limit of 100 GB of traffic a month](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). At today's size that is roughly 300,000 visits.

## Build order

**Proposed**, apart from single-player coming before multiplayer.

1. **First playable**: endless world, one stand-in animal, fights, levels, sound. Done.
2. **The real game feel**: the seven creatures, title screen, spawning, the two bars, animal switching.
3. **Depth**: elements, abilities, the level screen, unlocking animals, the defeat rule.
4. **Together**: a small test of saved progress first, then nearby players and friend links.
5. **Forever**: legendaries, evolved forms, more regions and more creatures.

## Open questions

The first four are with Korbi now.

| | Question | Default until answered |
|---|---|---|
| 1 | When can you switch to another unlocked animal: any time, only outside fights, or only after a defeat? | Any time, at a stamina cost |
| 2 | Are the elements fire, ice, water, nature and storm, or those five plus shadow and light? | The five |
| 3 | What do you keep after a defeat: only your unlocked animals, also part of your level, or everything except the animal that fell? | Everything except the animal that fell |
| 4 | May the game go live on GitHub Pages now? | No, wait for Korbi's review |
| 5 | What must the starting area guarantee? Korbi's sentence "we must ensure" was cut off. | A few creatures nearby, all at your level or below |
| 6 | What does a swimmer such as Zapray do on land? | It glides just above the ground, slower than in water |
| 7 | What happens to a legendary while its player is offline? | After 10 minutes away it roams free again |
| 8 | Are the names Chillynx and Flambat final? | Used as working names |
| 9 | Should the world's heartbeat be part of the game? | Heard in the music only |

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
| Elements | A few clear ones with strengths and weaknesses | Style only; none |
| Defeat | New random animal, permanent unlocks kept | Respawn as the same animal; start over completely |
| Beaten monsters | You can become them | Only fight them; they fight beside you |
| Legendaries | One of each in the world | Rare bosses for everyone; group events |
| Saved progress | Held by other online players, never on your own device | |
| Creatures | Owl, snake, turtle, otter, volt ray, lynx, bat | Fox, ram, moth, hare, pangolin, stag |
