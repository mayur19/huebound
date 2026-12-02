# Huebound Game Design

This document explains *why* the game works the way it does. The exact rules
and numbers live in `docs/SPEC.md`; when the two differ, SPEC wins.

## Pillars

1. **Painting is the skill.** Hiding well means looking at the scene and reproducing it on your body. A good eye and a steady hand beat memorised spots.
2. **Seeking is observation, not twitch.** Seekers win by noticing what is *wrong* with a room, not by spraying tags. Wrong tags are expensive.
3. **Short, readable rounds.** About five minutes per round, results that explain themselves, and an immediate next round with new roles.
4. **Fair for everyone at the table.** Colour assist helps colour-blind seekers without revealing hiders; streamer mode protects hosts from snipers.
5. **Runs anywhere.** A CPU renderer, no plug-ins, no downloads beyond the page.
6. **Big rooms, big lobbies.** Up to 64 players in arenas of a million triangles: 48 hiders melting into dense, patterned surroundings while 16 seekers comb the room.
7. **Every verdict is reproducible.** Camouflage scores and every frame of a match can be re-created from seeds, so a disputed result can be replayed exactly.

## Roles

- **Hiders** start as blank white mannequins. They win a round by surviving until the seek timer ends.
- **Seekers** are blinded during the hide phase. They win by finding every hider.
- Roughly one seeker per four players (at least one); a full 64-player lobby has 16 seekers and 48 hiders. Roles rotate every round so everyone seeks at least once in an automatic-length match.

## How a round plays

1. **Countdown (5 s).** Everyone sees the room name and their role.
2. **Hide (90 s).** Hiders walk the room, pick a spot and one of twelve poses (standing statue, curled up, lying along a shelf...). Then they paint:
   - **Brush** with adjustable radius, painted from the hider's current view and projected onto the body;
   - **Fill** a whole body part (a UV island) in one click;
   - **Stencils** (checker, stripes, dots) for patterned surfaces like tiles and wallpaper;
   - **Eyedropper** that samples a colour - or a whole pattern patch - from what the hider sees;
   - **Undo** up to 50 steps.
   A live *camouflage meter* shows the score the server will use, computed from the eight standard viewpoints. Hiders can confirm early; when everyone has confirmed the phase ends three seconds later.
3. **Seek (180 s).** Seekers explore in first or third person and tag suspects. A tag is a ray from the seeker's eye with a 6 m reach.
   - A correct tag freezes the hider in place, greyed out, as a spectator.
   - A wrong tag flashes the screen and removes **5 seconds** from the shared timer.
   - A hider who moves (or would repaint) during seek leaves a **wet-paint shimmer** for 4 seconds: risky but sometimes necessary.
4. **Results (10 s).** Survival time, camouflage quality and seeker efficiency become points, with a breakdown per player.

## Scoring rationale

| Source | Points | Why |
|--------|--------|-----|
| Hider survival | 0-100, proportional to time survived | Rewards hiding *well*, not just hiding last. |
| Survival bonus | +50 | A clear target for each round. |
| Camouflage | 0-50 (half the camouflage score) | Rewards craft even when a seeker gets lucky. |
| Seeker find | 100 + up to 50 for speed | Early finds are worth more. |
| Wrong tag | -10 and -5 s for the team | Discourages tag spam; the time cost is shared so seekers coordinate. |
| Accuracy | up to +25 | Careful seekers are rewarded. |
| Team win | +50 per seeker | Seekers need to find *everyone*. |

Over a match the totals are summed; ties go to whoever survived more rounds.

## The camouflage metric, in words

For each of eight positions where a seeker would plausibly stand (a 3 m ring
around the hider at eye height), the server renders the room with and without
the hider. It then asks three questions about the pixels the hider covers:

- **Colour:** how different is each pixel from what would be there without the hider (CIEDE2000, a perceptual colour difference)?
- **Structure:** does the texture look the same (SSIM on brightness)? A flat average colour on a striped wall gets the colour roughly right but the structure wrong.
- **Edges:** does the hider's outline introduce edges that were not there before?

The three are combined into a 0-100 score per view; the final score blends
the average view with the *worst* view, because seekers will find the angle
that gives you away. If a hider is completely hidden behind an object from a
viewpoint, that view counts as perfect - hiding behind things is legitimate.

## Rooms

Six built-in rooms, each a stylised diorama with plenty of patterns to copy:
**Sunny Kitchen**, a **Library** of tall shelves and patterned rugs, a **Toy
Workshop** with bright primary colours, a **Greenhouse** of leafy foliage and
terracotta, a **Laundry** with tiles and fabric, and an **Attic** full of
boxes and dust sheets. The room editor makes more; rooms are shared as single
offline files.

## Lobbies, streamers and community

- Public lobbies appear in a browser and in quick match; private lobbies need a six-character join code (no ambiguous characters such as O/0 or I/1).
- Streamer mode hides the join code on screen and lets viewers queue to play; viewers who just played skip a match so everyone gets a turn.
- Chat has a configurable word filter and rate limits.

## Computer players

Bots fill empty slots. The hider bot tries candidate spots and poses and
paints each body part with colours sampled from the background, keeping the
best camouflage score. The seeker bot patrols the room and compares what it
sees against its memory of the empty room, tagging only when confident.
They are deliberately beatable.

## Accessibility

- Colour assist for seekers (protanopia, deuteranopia, tritanopia). It remaps colours of the whole frame the same way everywhere, so it cannot highlight hiders, and scoring always uses normal colour vision.
- Reduced motion replaces the wet-paint shimmer with a static hatch.
- Full keyboard navigation in menus; adjustable sensitivity and field of view.

## Replays

Every match is recorded as a compact event log. The replay viewer re-runs the
game deterministically, with a free camera to see where everyone hid.

## Non-goals (for 1.0)

Voice chat, accounts and persistent progression, user-uploaded meshes, mobile touch controls, and any GPU rendering path.
