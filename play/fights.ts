// What the page knows of the player's fights. The rules are in play/fight.blood; `play_state` in play/root.blood tells how
// the player stands, and play/host.ts reads it in every picture.

/** An enemy is after the player, or the player after one. Looks can only be changed when this is false. */
const Fights = { on: false };
