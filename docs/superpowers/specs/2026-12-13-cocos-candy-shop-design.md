# Coco's Candy Shop design (2026-12-13)

A memory minigame set in Coco's, the candy shop in Great Barrington. A customer walks in and shows an order of 3–10 candies in a speech bubble. The bubble fades. The player taps candy jars to fill a brown paper bag from memory.

Mockups (480×270, shown at 2×), all in `docs/mocks/`:

| File | Shows |
|---|---|
| `CocosCandy.dc.html` | The playable screen. Its script is a working prototype of every rule below. |
| `CocosCandyJars.dc.html` | The 10 jars, a regular customer, an NY visitor, and the bag. |
| `CocosCandyRules.dc.html` | How to play and the level table. |
| `CocosCandyScoring.dc.html` | How a bag is judged, and pay. |

## The shop

- **Back wall:** two wooden shelves of 5 glass jars. Each jar's lid matches its candy (the Gummy cluster lid is rainbow-striped). Jars never move, so players learn where each candy lives.
- **Window:** on the right. It looks out on a close tree and a small two-storey shop across the street, with every color desaturated 50% so the shop interior stands out.
- **Counter:** the bag sits in the middle.
- **Customer:** stands behind the counter under the window, drawn from the waist up.

### The 10 jars

The three gummies never sit side by side or one above another.

| Shelf | Jars, left to right |
|---|---|
| Top | Blueberry gumball · Sunrise gummies · Swirl lollipop · Cocoa truffle · Gummy bear |
| Bottom | Butter toffee · Grape jelly bean · Gummy cluster · Maple leaf · Cherry licorice |

The candies are 12×12 sprites:

- **Sunrise gummies:** a sugared orange-slice gummy.
- **Gummy cluster:** rainbow balls, like a Nerds cluster.
- **Maple leaf:** a nod to the Berkshires.

### Customers

- **Art:** customers use the `person()` template from `src/art/people.ts`: 16×24, the same outline, hair, skin, neck shadow, shirt and pants shapes, with colors from `src/palette.ts`. Regulars get a random skin tone (with its matching neck shade), hair, shirt and pants, and sometimes a cap.
- **Expressions:** neutral mouth while ordering, a wide smile for a perfect bag, and a frown with raised brows when they leave upset.
- **NY visitors:** dark jacket, dark hair, sunglasses, and a tote strap. They always order one level above the player's level.

## A round

1. **Walk in:** the customer walks in from the right (0.9 s).
2. **Order:** the bubble shows the order. It stays up for the pop-up time of that order's level, and fades over its last 0.4 s. Matching candies are grouped side by side. An NY visitor's bubble carries a "NY VISITOR · LEVEL n" tag.
3. **Fill the bag:** the player taps jars. Each tap throws one candy in an arc that drops behind the front of the bag, so the player cannot see what is already inside. A small ×n count next to the bag shows how many candies have gone in. **Empty Bag** clears the bag.
4. **Hand-over:** once the bag holds as many candies as were ordered, it goes to the customer by itself. Extra candies cannot be added. There is no Hand Over button.
5. **Result:** the customer reacts. A wrong bag shows WANTED and GOT rows. Then they walk out and the next customer comes in.

## Levels

| Level | Candies | Pop-up time | Doubles |
|---|---|---|---|
| 1 | 3 | 4.0 s | No |
| 2 | 4 | 4.0 s | No |
| 3 | 5 | 4.0 s | Yes |
| 4 | 6 | 4.0 s | Yes |
| 5 | 7 | 4.0 s | Yes |
| 6 | 8 | 4.0 s | Yes |
| 7 (NY visitors only) | 10 | 4.0 s | Yes |

- **Pop-up time (changed 2026-12-17, issue #38):** 4.0 s at every level; a jar tap while the bubble shows hides it and counts as the first candy.
- **Shift (changed 2026-12-17, shortened 2026-12-23):** 1 minute instead of a set number of customers. The shift ends when the clock reaches 0:00 (issue #44): a bag that is not full pays nothing, and a full one is still scored.
- **Doubles:** an order may ask for the same candy more than once, up to 3 of one candy.
- **Level up:** after 5 perfect bags. They need not be in a row, and the count resets when the level changes.
- **Level down:** after 2 upset customers in a row. An accepted bag that is not perfect breaks the row.
- **Carry-over:** the level carries over to the next day. The player's own level tops out at 6.
- **HUD:** shows the level as 6 pips, 5 green dots for perfect bags so far, and 2 red dots for upset customers in a row.

## Days

The top bar shows the in-game day ("Main St · Thursday"). Next Day moves to the next day, Sunday to Monday.

| Days | Customers per shift | Chance a customer is an NY visitor |
|---|---|---|
| Monday–Thursday | 8 | 1 in 10 |
| Friday–Sunday | 10 | 1 in 3 |

## Scoring

**How right is the bag.** For each candy type, take the smaller of how many are in the bag and how many were ordered. Add those up to get *matched*, then divide by the number of candies ordered:

$$f = \frac{\text{matched}}{|\text{order}|}$$

Order does not matter. Because the bag cannot hold more than the order, extras never happen.

| Fraction right | Customer | Tip $m$ |
|---|---|---|
| under 50% | Leaves upset, pays $0 | none |
| 50–99% | Takes it | 1 |
| 100% | Perfect | 1.5 |

**Pay.** Each customer who leaves with candy pays

$$\text{pay} = \$0.50 \times L \times m$$

where $L$ is the level of that customer's order (the player's level, or one higher for an NY visitor). A shift's pay is the sum over its customers. Examples: a perfect bag at level 4 pays $3, and an OK bag at level 2 pays $1. The end-of-shift screen shows Perfect, OK and Upset counts, the pay, and tomorrow's day and level.

All numbers are drafts to tune in playtesting.

## Open questions

- **Empty Bag:** keep it, or make every tap final?
- **The ×n count:** keep it, or hide how many candies are in the bag?
- **Friday:** it counts as a weekend day here, to match the plan's busier Fri–Sun days.
- **Patience:** filling the bag has no time limit. A visual-only patience cue (foot tapping, then a cross face) has been floated but not chosen.

## Code sketch

These files do not exist yet. The prototype's script in `CocosCandy.dc.html` has working versions of every function below.

- **`src/logic/candyShop.ts`:** pure functions with tests in `tests/candyShop.test.ts`.
  - `makeOrder(level, rng)`: no doubles below level 3, at most 3 of a candy.
  - `scoreBag(got, wanted)`
  - `outcome(fraction)`: upset, ok or perfect.
  - `levelAfter(state, outcome)`: the 5-perfect and 2-upset rules.
  - `pay(level, outcome)`
  - `isNyVisitor(day, rng)`
- **`src/art/candyShop.ts`:** jar, candy, bag and shop-wall art from the mockup paths. Customers reuse `person()` from `src/art/people.ts`.
- **`src/scenes/minigames/CandyShop.ts`:** the scene.
