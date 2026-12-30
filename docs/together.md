# Playing together

Players see each other fly in Voltwood. There is no game server: browsers connect directly, each to a few others, and pass the news on. **Not built:** accounts, fights between players, saved progress. DESIGN.md has the ideas for those.

## Rules

- **Nothing is contacted before the player agrees.** Other players and the public service can see the internet address, and the page says so (`Together.words`). The device remembers the answer; "Leave" takes it back.
- **In the game you see how many are close** (within 1 km). How many are online in total is only for the title screen: `Together.total`.
- **The lasting key of a player never goes to the public service.** There he is known by an id that is new on every visit. His key is only told, signed, to players he is directly connected to.
- Whatever comes from another player can be wrong or hostile. Every message is read with limits and thrown away if it does not fit; `net/node_tests.blood` feeds noise to the reader.

## How it works

| Part | Where |
|---|---|
| Who connects to whom, what is passed on, how many are online | `net/node.blood`, the messages in `net/words.blood` |
| A crowd without graphics to test this | `net/crowd.blood` |
| Connections, the public service, the menu page and the dot | `play/together.ts` |
| The player's key | `play/player.ts` |
| The others' flight, packed into 12 bytes and smoothed | `play/others.blood`, drawn by `play/flock.ts` |

`net/` knows nothing about creatures or worlds. A flight is three numbers it carries and never looks into.

1. **The door.** To find a first player, the page asks public MQTT services (three at once, any one is enough) and sends sealed letters there with what WebRTC needs. A few players, 6 and one more for every 150 online, stay at the door to receive newcomers. Everyone else leaves it as soon as he is connected.
2. **Neighbours.** Everyone keeps about 5 connections to the nearest and 2 to anyone, at most 10. New ones are introduced by players both already know, not by the door. The far ones hold the world together when groups fly apart.
3. **News.** Once a second everyone passes on where the players he knows of are. Those within 400 m send how they fly, up to 10 times a second, directly or through one player in between.
4. **Counting.** The player who has been there longest is the root of a tree over all connections; each adds up those below him and the total goes back down. It takes about 10 s to settle and is an estimate.

Someone whose player is in the menu circles on the spot, because a Hoozap does not hover.

## What the simulation says

`blood run --release net.main` in `net/`, or `-- 1 3` for single scenes. Players come and go, a quarter of them have difficult internet, and 5 % can't connect to anyone directly.

| Scene | In one piece | Direct connections, average and most | Sends, average and most | Online number typically off by | Sees of his 4 nearest within 200 m |
|---|---|---|---|---|---|
| 100 players | all | 8.8 / 10 | 8 / 16 kB/s | 0 to 10 % | 95 to 100 % |
| 1,000, each staying 5 minutes | 909 of 910 at worst | 7.7 / 11 | 11 / 20 kB/s | 2 to 4 % | 81 to 86 % |
| 1,000, a third vanishes at once | 636 of 638 after 11 s, all after 30 s | 8.0 / 10 | 11 / 19 kB/s | 48 % after 11 s, 1 % after 30 s | 62 %, then 87 % |
| 1,000 within 160 m | 912 of 913 | 5.7 / 11 | 9 / 20 kB/s | 7 % | **24 to 35 %** |
| Two halves that could not find each other | one after 50 s | 8.1 / 10 | 11 / 19 kB/s | 2 % | 84 % |
| 3,000 | all | 7.8 / 11 | 11 / 22 kB/s | 7 to 9 % | 82 to 86 % |

The weak spot is a very dense crowd: everyone still sees some around him, but not all. The 5 % without any direct connection are not part of these numbers. They would need a relay server; without one they play alone and the menu says "No connection to other players".

Run it again after every change in `net/` and correct the table.

## What it costs to draw

Triangles in one view, others within 60 m: phone 265,000 alone, 291,000 with 3 others, 361,000 with 10, 515,000 with 25. Computer 366,000, 444,000, 625,000, 782,000. At most 24 others are drawn, up to 450 m away.

## Trying it

- `?door=local` in the address finds other windows of the same browser without any internet service. `?door=9001` uses an MQTT service at that port of your own computer.
- `Together` in the console: `total`, `near`, `links`, `who()`.
- With `#hold` nobody joins by himself, use `Together.join()`.
- Test by hand in two windows: agree, see each other, invite, arrive next to the friend, leave, come back.

## For later: fights

Korbi, 30 December 2026: whoever leaves or reloads during a fight is steered by the computer until the fight is over, and the result counts and reaches him when he returns. **Not built.** What is there for it: a flight is state plus wishes, so the wishes can come from the computer rules on another device; players can sign what they say; the lasting key tells the others who came back. Open: what happens when nobody else is near to go on with the fight. Proposal: it waits until he returns.
