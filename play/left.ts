// Where the player is, written down while he plays, so that loading the page again leads back into the game and nobody gets
// out of a fight by leaving. What the numbers mean is in play/again.blood, what is done with them in play/host.ts.
//
// The window remembers the game that runs in it, until it is closed. A fight is remembered by the device, one offline and
// one online, because whoever closes the window or changes to the other side is still in it when he comes back.

/** Somebody who has left a fight with the player and for whom the computer goes on here, see duels.ts. */
type Ghost = { look: number; level: number; pledge: string };
/** When it was, and on which side: 0 offline, 1 online. Without numbers he was on his way to a new place. */
type Moment = { at: number; side: number; me: number[]; ghosts: Ghost[]; note: ReturnType<typeof Collection.carry>; /** Where he was beaten, if he was on his way from there. */ grave?: { x: number; z: number }; /** Which game with others it was, see `Together.game`. */ game?: string };

const Left = (() => {
  const GAME = 'wildbeat.game' + Saved.own, FIGHT = 'wildbeat.fights', real = WILD && location.hash !== '#hold' && !Collection.trial;
  const read = (text: string | null): Moment | null => { try { const m = JSON.parse(text || 'null') as Moment | null; return m && typeof m.at === 'number' && Array.isArray(m.me) && Array.isArray(m.ghosts) && m.me.every(v => typeof v === 'number') ? m : null; } catch { return null; } };
  // He goes on somewhere else, so this window went back to the title and stays offline until he chooses. Loading the page
  // once more changes nothing about that.
  const GONE = 'wildbeat.elsewhere' + Saved.own; let replaced = false, leaving = false; if (real) try { replaced = !!sessionStorage.getItem(GONE); } catch { /* Then it is not told. */ }
  let running: Moment | null = null; if (real && !replaced) try { running = read(sessionStorage.getItem(GAME)); } catch { /* Then it begins with the title. */ }
  const fights = [0, 1].map(side => { if (real) try { return read(Saved.get(`${FIGHT}.${side}`)); } catch { /* Nothing is known of one. */ } return null; });
  // What he has online and nobody has signed yet goes on counting as if the page had never been loaded again.
  if (running?.side && running.note) Collection.carry(running.note);
  const fight = (side: number, m: Moment | null) => { if (!m && !fights[side]) return; fights[side] = m; if (real) try { Saved.set(`${FIGHT}.${side}`, m ? JSON.stringify(m) : ''); } catch { /* For this visit only. */ } };
  return {
    /** The game that ran in this window when the page was loaded, once. */
    take() { const m = running; running = null; return m; }, get running() { return running; },
    /** The fight that waits for him on this side. */
    fight: (side: number) => fights[side],
    /** Writes down where he is, and whether that is in a fight. */
    keep(side: number, me: number[], ghosts: Ghost[], fighting: boolean, grave?: Moment['grave']) {
      if (leaving) return;
      const m: Moment = { at: Date.now(), side, me, ghosts, note: side ? Collection.carry() : null, grave, game: side ? Together.game : '' };
      if (real) try { sessionStorage.setItem(GAME, JSON.stringify(m)); } catch { /* Then it begins with the title. */ }
      fight(side, fighting ? { ...m, note: null } : null);
    },
    /** He has gone on with his account on another device or in another window. */
    replace() { leaving = true; try { sessionStorage.removeItem(GAME); sessionStorage.setItem(GONE, '1'); } catch { /* As above. */ } location.reload(); },
    /** Another player goes on here, from the home screen. */
    become() { leaving = true; fight(1, null); try { sessionStorage.clear(); } catch { /* As above. */ } location.reload(); },
    get replaced() { return replaced; },
    /** He has chosen to play here again. */
    here() { replaced = false; try { sessionStorage.removeItem(GONE); } catch { /* As above. */ } },
    /** He is back at the home screen: loading the page again begins there. */
    home() { if (real) try { sessionStorage.removeItem(GAME); } catch { /* As above. */ } },
    /** That fight is over for him. */
    over(side: number) { fight(side, null); },
  };
})();
