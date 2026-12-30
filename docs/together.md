# Playing together

Players see each other fly in Voltwood, and keep each other's progress. There is no game server: browsers connect directly, each to a few others, and pass the news on. **Not built:** fights between players. DESIGN.md has the ideas for those.

## Rules

- **Nothing is contacted before the player agrees.** Other players and the public service can see the internet address, and the page says so (`Together.words`), on the title and in the menu. Pressing "Online" on the title is the yes. The device remembers it and then connects while the forest loads; "Offline" on the title and "Leave" in the menu take it back.
- **People can be told from the computer's Hoozaps** (Korbi, 30 December 2026): within 60 m a person has the name they chose and a yellow level above them, a wild one shows a grey level for a moment. The name is typed on the page "Play together" and can be left empty. It is no proof of who somebody is; the level is what their own page says.
- **In the game you see how many are close** (within 1 km) and how many metres it is to the closest. How many are online in total is only for the title screen: `Together.total`.
- **Two who enter at the same moment still appear at least 500 m apart.** Each tells the others where he is heading as soon as he has chosen, and waits a second in the tunnel. If somebody else is heading there, the one with the larger number chooses again (`Node.contested`). It fails only when the two have not heard of each other before both are born. Whoever follows a friend's link is left out of this.
- **The lasting key of a player never goes to the public service.** There he is known by an id that is new on every visit. Among the players his key travels with his progress.
- Whatever comes from another player can be wrong or hostile. Every message is read with limits and thrown away if it does not fit; `net/node_tests.blood` feeds noise to the reader.

## How it works

| Part | Where |
|---|---|
| Who connects to whom, what is passed on, how many are online | `net/node.blood`, the messages in `net/words.blood` |
| A crowd without graphics to test this | `net/crowd.blood` |
| Connections, the public service, the menu page and the dot | `play/together.ts` |
| The player's key and its twelve words | `play/player.ts`, `play/words.ts` |
| Progress: writing, signing and checking it | `play/chain.ts`, what a step may contain: `fair` in `play/kept.blood` |
| Name and level, metres to the closest | `net/tag.blood` |
| Who keeps whose progress, and how it is found again | `net/keep.blood` |
| The others' flight, steps and Thunder Jump, packed into 12 bytes and smoothed | `play/others.blood`, drawn by `play/flock.ts` |

`net/` knows nothing about creatures or worlds. A flight is three numbers it carries and never looks into.

1. **The door.** To find a first player, the page asks public MQTT services (three at once, any one is enough) and sends sealed letters there with what WebRTC needs. A few players, 6 and one more for every 150 online, stay at the door to receive newcomers. Everyone else leaves it as soon as he is connected.
2. **Neighbours.** Everyone keeps about 5 connections to the nearest and 2 to anyone, at most 10. New ones are introduced by players both already know, not by the door. The far ones hold the world together when groups fly apart.
3. **News.** Once a second everyone passes on where the players he knows of are. Those within 400 m send how they fly, up to 10 times a second, directly or through one player in between.
4. **Counting.** The player who has been there longest is the root of a tree over all connections; each adds up those below him and the total goes back down. It takes about 10 s to settle and is an estimate.

## Accounts and progress

Korbi, 30 December 2026: a code of twelve words, one account on several devices but never logged in twice, progress held by the other players, kept on the own device as well only if cheating stays hard: "let us say make it hard to cheat". And: "The offline state and progress is independent and isolated from the online state and levels".

- **Offline and online are two separate states** (`Collection.online` in `play/collection.ts`): the Hoozaps, the level, its points and the lives. Nothing goes from one to the other. Which one counts follows from the player's choice, on the title or with "Play together" and "Leave" in the menu, not from whether the connection works at the moment. Changing it in the menu leads through the tunnel to a new place. Both begin with the same first Hoozap. Everything below is about the online one.
- **Offline** is written down on this device only (`wildbeat.offline`), at every change. Nobody checks it, so it can be edited, and it never counts online. The twelve words don't bring it to another device.

- **The key** is made on the first visit from 128 random bits. The twelve words under "Your code" are those bits (BIP 39). Whoever has the words is that player; nobody can give them back.
- **A stone** is everything a player has at one moment (`Collection.note`), numbered, with the mark of the stone before, signed by him. So each player has a small chain of his own. Only its newest stone is kept, because each one holds everything.
- **Others vouch.** At most every 8 seconds, when something has changed, the page asks up to 6 neighbours to sign the new stone. They sign only if every signature is right, its time is close to their own clock, they know no newer one, and it can honestly follow the last one in the time between. One signature of somebody else is enough, up to 3 are kept. The friend from an invite is asked last.
- **Keeping.** A finished stone goes to about 40 players and to the player's own device. Everyone keeps up to 1,000, passes one on now and then, and gives some to every new neighbour, so that copies outlive those who leave.
- **Coming back.** The device's own stone counts at once, also alone. In the network the page asks everybody; the longest chain wins. So putting back an older copy does not undo a defeat, as long as somebody who knows better is online.
- **The newest login wins.** The same question carries the signed moment of the login. The older window disconnects and offers "Play here".
- **What nobody has seen is not saved.** Whoever chose online while nobody else is there keeps the progress for that visit only. If others come online during it, they sign it as far as the time since the last stone allows, at most one hour's worth at once.
- **A preview never changes the live progress.** Both have the same storage in the browser, so a preview begins with a copy of the progress there and keeps its own (`Saved` in `play/collection.ts`). When a note gets a new form, raise `VERSION` in `net/words.blood`, so that old and new pages don't meet and refuse each other's steps.

### What this does not prevent

Editing what the browser has stored does nothing, and a changed page gets no signature for an impossible step. But:

- **Somebody who writes a program with two keys can sign for himself** and invent a whole chain. Others see only that the signatures are right. Recomputing fights from their number and the recorded inputs would close most of this; it needs fights that come out the same on every device, and is a project of its own (roughly as large as this whole part).
- `fair` allows what a very good player could do, one win every 5 seconds. A changed page can claim that pace all the time.
- A program that plays by itself looks like a player.
- An unlucky fight can be repeated by closing the page before anybody has signed the result, up to about 10 seconds.
- When everybody who knew the newer chain is gone, an older copy counts again.
- What a player begins with is his own word, so he can choose the look of his first Hoozap.

## What the simulation says

`blood run --release net.main` in `net/`, or `-- 1 3` for single scenes. Players come and go, a quarter of them have difficult internet, and 5 % can't connect to anyone directly.

| Scene | In one piece | Direct connections, average and most | Sends, average and most | Online number typically off by | Sees of his 4 nearest within 200 m |
|---|---|---|---|---|---|
| 100 players | all | 8.5 / 10 | 10 / 17 kB/s | 1 % | 100 % |
| 1,000, each staying 5 minutes | all | 7.7 / 11 | 20 / 32 kB/s | 1 to 5 % | 77 to 83 % |
| 1,000, a third vanishes at once | all | 8.1 / 10 | 11 / 19 kB/s | 43 % after 11 s, 1 % after 30 s | 70 %, then 89 % |
| 1,000 within 160 m | all | 5.7 / 11 | 12 / 26 kB/s | 12 to 16 % | **20 to 33 %** |
| Two halves that could not find each other | one after 50 s | 8.2 / 11 | 11 / 20 kB/s | 3 to 6 % | 81 to 86 % |
| 3,000, each staying 5 minutes | all | 7.7 / 11 | 38 / 55 kB/s | 6 % | 82 % |

Coming and going costs more than being there: everyone who comes is announced to all, so that an older login hears of it.

Progress, when half of those who arrive have played before and bring nothing but their key:

| Scene | Came back | Got their progress | After, typically and slowest 5 % | Sends, average and most |
|---|---|---|---|---|
| 10 players, 10 minutes | 22 | all | 2 / 3 s | 12 / 14 kB/s |
| 300 players, 15 minutes | 377 | all | 5 / 8 s | 17 / 29 kB/s |
| 1,000 players, 7 minutes | 558 | all | 4 / 9 s | 26 / 41 kB/s |

The weak spot is a very dense crowd: everyone still sees some around him, but not all. The 5 % without any direct connection are not part of these numbers. They would need a relay server; without one they play alone and the menu says "No connection to other players".

Run it again after every change in `net/` and correct the table.

## What it costs to draw

Triangles in one view, others within 60 m: phone 265,000 alone, 291,000 with 3 others, 361,000 with 10, 515,000 with 25. Computer 366,000, 444,000, 625,000, 782,000. At most 24 others are drawn, up to 450 m away.

## Trying it

- `?door=local` in the address finds other windows of the same browser without any internet service. Those are the same player, so the older one stops; a second player needs another browser or a private window, and those find each other only through a service. `?door=9001` uses an MQTT service at that port of your own computer.
- `Together` in the console: `total`, `near`, `links`, `who()`.
- With `#hold` nobody joins by himself, use `Together.join()`.
- Test by hand in two windows: agree, see each other, invite, arrive next to the friend, leave, come back.

## For later: fights

Korbi, 30 December 2026: whoever leaves or reloads during a fight is steered by the computer until the fight is over, and the result counts and reaches him when he returns. **Not built.** What is there for it: a flight is state plus wishes, so the wishes can come from the computer rules on another device; players can sign what they say; the lasting key tells the others who came back. Open: what happens when nobody else is near to go on with the fight. Proposal: it waits until he returns.
