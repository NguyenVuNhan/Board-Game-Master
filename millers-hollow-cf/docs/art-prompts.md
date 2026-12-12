# Card art prompts (Gemini "Nano Banana")

Original compositions in the app's existing style. None of these describe or copy the published game's illustrations.
Output: render 1200×1600 (3:4), downscale to 600×800, export WebP ~85% into `public/cards/<role>.webp`.

## How to keep the series consistent

1. Upload 2–3 existing cards (e.g. `seer.webp`, `villager.webp`, `card-back.webp`) and start with:
   "Match the exact art style, line weight, palette, lighting direction and silver border of these reference cards."
2. Keep the style preamble and negative prompt word-for-word identical; change only the subject paragraph.
3. Light is always amber key light from the lower left, cool moon fill from the upper right.
4. One accent colour per card: sage = helpful village power, crimson = death/wolves, plum = curses/charms.
5. Keep the bottom third dark and quiet (the app overlays the role name there). No text in the image.
6. Edit by conversation ("keep everything, make the lantern smaller") instead of rerolling, which drifts the style.
7. Check new cards side by side at ~150 px wide against the existing set before shipping.
8. If an output starts to resemble known published card art, change the composition.

## Style preamble (paste before every prompt)

> STYLE: A single portrait illustration for a fantasy tarot-style game card, 3:4 vertical aspect ratio (1200×1600). Hand-engraved woodcut and copperplate etching look: fine cross-hatching, stippled shadows, crisp carved line work, visible ink texture on aged paper. Muted, desaturated palette of charcoal black, slate grey and soot brown, with a single warm amber lantern glow (#D99B43) as the key light, falling from the lower left at about 45 degrees and softly warming the edges of faces and objects; faint cool moonlight fill from the upper right. Accent colour only in small touches when the subject calls for it: muted crimson (#C84B4B), sage green (#5A9E78) or dusky plum (#8E6BA8). Heavy dark vignette fading to near-black (#0E1012) at the edges. Medieval European village setting: timber-framed cottages, thatch, cobbles, pines, mist. Ornate antique silver filigree border framing the image: engraved scrollwork, small crescent moons at the four corners, slightly tarnished, about 6% of the width on each side, identical on every card. Subject centred in the upper two-thirds, calm darker space in the lower third. Mood: hushed, candle-lit, folkloric, slightly ominous. No lettering anywhere.

## Negative prompt (append to every prompt)

> no text, no letters, no numbers, no captions, no title banner, no watermark, no signature, no logo, no modern objects, no guns newer than flintlock, no electric lights, no plastic, no photorealism, no 3D render, no CGI gloss, no anime, no cartoon, no vector flat style, no saturated neon colours, no bright daylight, no extra limbs, no deformed hands, no gore, no blood splatter, no busy background clutter, no frame other than the silver filigree border

## Role cards

**Defender** (replaces the current placeholder): A broad-shouldered villager in a long wool cloak standing guard in a cottage doorway at night. A tall battered wooden kite shield banded with iron is planted in front of him; one hand holds up a small amber lantern, the other rests on the shield's rim. Behind him, through the half-open door, a sleeping figure is just visible in candlelight. His gaze is steady, scanning the dark lane. Moonlit mist curls at his boots; the amber light catches the iron studs of the shield. Feeling: quiet vigilance, a wall between the house and the night.

**Elder**: A white-bearded old man seated on a carved oak bench, wrapped in a heavy patched shawl, gripping a gnarled walking staff with knotted fingers. On a stool beside him, two tall candles: one burning amber, one freshly snuffed with a thin curl of smoke. Deeply lined face, eyes knowing and tired. Behind him, dried herbs and an old wooden chest. Feeling: endurance, a man who has already survived once.

**Scapegoat**: A shaggy brown goat with curled horns tethered by a frayed rope to a weathered post in the empty village square at night. Hints of a gathered crowd appear only as long lantern-cast shadows reaching in from outside the frame. The goat looks straight at the viewer with patient, resigned eyes. A single amber lantern hangs on the post above it. Feeling: blameless, chosen when nobody can agree.

**Village Idiot**: A gangly young man in a patchwork tunic with mismatched sleeves, grinning broadly, holding a carved turnip on a stick like a royal sceptre; a floppy cloth cap droops over one ear. He perches on an upturned barrel beside a market cart of cabbages; a crow on the cart eyes him sceptically. Amber light makes his grin glow. Feeling: harmless, lovable, impossible to take seriously.

**Two Sisters**: Two young women in matching dark shawls embroidered with tiny sage-green leaves, standing shoulder to shoulder at a garden gate, hands clasped tightly between them. One holds a single amber lantern lighting both faces. They whisper together, eyes turned outward to the dark lane. Climbing ivy on the stone wall behind. Feeling: a bond, a secret shared.

**Three Brothers**: Three sturdy men of different ages side by side in front of a barn: the eldest leaning on a scythe, the middle one with a woodcutter's axe over his shoulder, the youngest gripping a pitchfork. Same strong jaw and heavy brow. An amber lantern on the barn door casts their three shadows forward as one block. Feeling: family loyalty, an unbreakable unit.

**Fox**: A lean fox, its colour muted to burnt amber, crouched on a low stone wall at the village edge, nose lifted, ears pricked, sniffing the air. Below, three small cottages side by side, one window lit amber; a faint trail of plum-tinted mist drifts toward the fox from one of them. Feeling: instinct, sniffing out danger nearby.

**Bear Tamer**: A stout, weathered woman in a leather apron and fur-trimmed hood holding a heavy iron chain that leads to a massive brown bear sitting calmly beside her. The bear's head is raised, lips curled in a low growl toward something outside the frame; she rests a hand on its shoulder. An amber lantern hangs from her belt. Feeling: a warning rumbling at her side.

**Knight with the Rusty Sword**: An elderly knight in dented, mismatched plate armour sitting on a stone well's edge, a long sword planted point-down before him. The blade is pitted with rust and notched, the rust showing as subtle crimson-brown stains. His helmet rests at his feet; grim, dignified expression. The lantern on the well lights the rusted edge. Feeling: old, but still dangerous to whoever strikes him.

**Wild Child**: A barefoot, tangle-haired child crouched on a thick oak branch in a ragged tunic, one hand gripping the bark. Half the face warm amber from a distant window, the other half in cold moonlight where the eyes catch a faint feral glint. Below, a single grown-up walks the lane with a lantern, watched intently by the child. Feeling: torn between two worlds, imitating a role model.

**Wolf-Hound**: A huge shaggy grey hound sitting upright at a crossroads signpost (no words), worn leather collar. Left half of the scene warm amber village light, right half cold moonlit forest. Head turned toward the forest, ears alert, tail curled toward the village. Feeling: undecided loyalty, a choice still to be made.

**White Werewolf**: A lone wolf with pale ash-white fur in delicate silvery etched lines, standing on a snowy ridge above the village, apart from a darker pack whose glowing eyes show far below in the trees. Cold pale amber eyes, frost on its whiskers, breath misting. Feeling: treacherous solitude, a pack of one.

**Big Bad Wolf**: An enormous hunched wolf seen from below, its shadow towering over sloped thatched roofs, one clawed forepaw resting on a chimney, jaws slightly open, breath steaming. Tiny amber windows below look fragile. Clouds part behind it to reveal a full moon. Feeling: overwhelming hunger.

**Accursed Wolf-Father**: An ancient grizzled wolf with a scarred muzzle and greying mane lying in a hollow among twisted roots, one forepaw resting protectively over a sleeping young villager curled beside it. Faint plum mist curls from the wolf's breath toward the sleeper like a spreading curse. Feeling: a dark inheritance.

**Piper**: A slender hooded figure in a long patched travelling coat playing a wooden flute while walking backward down a moonlit lane. Thin ribbons of plum-tinted mist flow from the flute and wind around two villagers following in a trance, eyes half-closed. Small amber lanterns hang from the Piper's belt. Feeling: an enchanting, creeping charm.

**Angel**: A pale, gaunt young figure in a plain white linen shift standing barefoot on a gravestone in a small churchyard. Tattered, moth-eaten feathered wings folded behind them (nothing like Cupid's). A ring of small amber candle flames floats like a halo behind the head; serene, slightly impatient expression gazing upward. Feeling: eager to leave this world early.

**Stuttering Judge**: A stooped magistrate in a dark robe and a tall, slightly crooked hat, seated behind a worn wooden lectern. One hand raises a gavel mid-strike, the other is held up with two fingers extended in a discreet hand sign. A small brass hourglass on the lectern glows amber; lips pursed mid-word. Feeling: a hesitant authority who can demand one more vote.

**Raven**: A large black raven perched on the latch of a cottage door, a single long black feather in its beak, about to drop it on the doorstep. The door's wood is etched with scratches; a faint crimson glint at the feather's tip. A lantern beside the door casts the raven's long shadow across the planks. Feeling: an ominous mark.

## UI art (same preamble; swap the size/border as noted)

**Dawn banner** (wide 3:1, no border, vignette on the top edge only): First light breaking over a misty valley village. Pale amber sunlight spills over thatched roofs; a small steeple with bells; a rooster silhouetted on a fence. A thin plume of chimney smoke rises from one cottage, and a single dark shape lies at a doorstep, too far away to make out. Feeling: relief tinged with dread.

**Night banner** (same format): The same village at deep night seen from the forest edge. Every window dark except one faint amber lantern in the square. A crescent moon over the pines; a pair of barely visible glowing eyes in the foreground undergrowth. Heavy fog. Feeling: everyone asleep, something awake.

**Village victory** (3:4 with border): Villagers gathered in the square at sunrise around a bonfire, raising lanterns and pitchforks, tired grateful faces lit amber. Wolf tracks in the frost lead away into the forest and end. Sage-green accents on bunting. Feeling: hard-won peace.

**Pack victory** (3:4 with border): The empty square at midnight, doors hanging open, a knocked-over lantern still flickering. On the hill above, silhouettes of a wolf pack howling at a huge pale moon. Muted crimson glow in the sky. Feeling: the village has fallen silent.

**Death card** (3:4 with border): A weathered stone grave marker leaning in long grass, a wilted sprig of herbs at its base, a snuffed candle with rising smoke. The stone's face is blank and smooth (the app overlays text). Feeling: solemn finality.
