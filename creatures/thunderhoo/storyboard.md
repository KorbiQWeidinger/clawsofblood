# Hoovolt becomes Thunderhoo

Temporary: the plan for `creatures/evolutions/thunderhoo.blood`. It goes when that file exists. Seven seconds, all from
the seconds since the start. Lengths are in Thunderhoo's own units: the ground is at y = -1.35, the clouds hang at 5.6.

| Seconds | Around him | He |
|---|---|---|
| 0.0 - 0.6 | nothing yet | Hoovolt stands calm |
| 0.3 - 2.6 | puffs drift in and wind up into a slow vortex that sinks a little in its middle; light flickers inside | looks up |
| 0.9 - 3.4 | nine stones shiver in the ground and rise one by one, sparks with them; from 1.9 their runes light up in turn | |
| 2.55 - 3.15 | a thin leader feels its way down in nine steps | shuts his eyes |
| 3.2 | the strike, three paths in half a second; everything is lit for a moment | white-hot at once |
| 3.2 - 4.8 | the shock ring runs out over the ground, sparks burst | |
| 3.25 - 4.3 | the column of light, first narrow, then wide | grows from 2 / 3.5 of his size to all of it |
| 3.75 - 5.1 | a quarter of the vortex winds down and closes round his neck | the mane fades in underneath from 4.7 to 5.5 |
| 4.3 - 6.2 | the column goes out, five of the stones sink back, four stay with him, the sky clears | the heat fades from 4.2 to 5.3 |
| 4.8 - 5.6 | | opens his wings |
| 5.1 - 6.0 | | the outer feathers ignite, the outermost first, 0.18 apart |
| 6.0 | | the ring on his chest lights up |
| 6.35 - 7.0 | one last quiet thunder in the clouds | looks at you |

- The four stones that stay end at `STONES` in `shape/storm.blood`. There the bird's own stones take over, so hide those until 7.0
  or draw only these five others and lift his own.
- Colours of light go through his `zap` and `core`, so that a red or golden bird calls a red or golden storm.
- With reduced motion: a plain fade from one to the other, without strike and flicker.
- The prototype draws it with six kinds of small quads made in the vertex shader, about 2,600 triangles and no buffers.
