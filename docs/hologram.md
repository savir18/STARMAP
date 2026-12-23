# Making a hologram

Open **Discover → Hologram** (`?play=hologram`). It shows any star, nebula, galaxy, black hole, the whole sky or the nearby stars so that clear plastic reflects it and it seems to float in the air.

This is a reflection trick called Pepper's ghost, first used on stage in the 1860s. It is not a true hologram, but it looks three-dimensional because each side of the pyramid shows the object from its own direction.

## Which one to build

| Build | You need | Good for | Setting |
|---|---|---|---|
| **Phone pyramid** | A phone, clear plastic, a ruler, a cutter, clear tape | Trying it tonight, one or two people | Pyramid |
| **Tablet or monitor pyramid** | The same, with a bigger sheet, 2 mm acrylic and a screen lying flat | A desk or a classroom | Pyramid |
| **Stage** | A box open at the front, with three sheets and its back to a wall | A stall or an exhibition | Stage |
| **One sheet** | A monitor or TV lying flat, one sheet of acrylic or thin glass leaning at 45°, black cloth behind | The biggest picture, a crowd in front | One sheet |
| **Bought display** | A see-through screen, a projector with see-through film, or a spinning LED "hologram fan" | Events | Plain, then **Save a video** |

Start with the phone pyramid. It costs almost nothing, and it shows whether the bigger one is worth building.

## The phone pyramid

You need:

- a clear, stiff plastic sheet: acrylic, the lid of a CD case, or overhead projector film
- a ruler, a cutter and clear tape
- a dark room: this matters more than anything else

Steps:

1. In Hologram, open **How to build it** and set the short side of your screen. The size of each piece appears. **Save the pattern to print** gives you all four pieces at full size: print it at 100%, then check the 5 cm line with a ruler.
2. Cut four pieces. For a 7 cm wide phone each is 7 cm wide at one end, 1 cm at the other and 4.2 cm high.
3. Tape the slanted edges together. You get a pyramid with a small square hole where the point would be.
4. Turn the brightness right up, choose what to show and press **Start**.
5. Stand the pyramid on its small end in the dashed square in the middle, and look from the side, level with the screen.

Any width works. The sides lean at 45°, so the height of a piece is (wide end − small end) ÷ 2 × 1.414.

**Cutting safely:** score acrylic several times and snap it instead of forcing the blade, cut away from your fingers, and wear eye protection. Sand sharp edges.

## Bigger builds

- **Screen on top.** Hang the screen face down over the pyramid, wide end up, and tick **The screen is on top, facing down**. People then see it without looking down past a bright screen.
- **One sheet.** Lay the screen flat, lean the sheet at 45° above it, and hang black cloth behind. Viewers stand in front. The picture appears as far behind the sheet as the screen is below it, so leave that much room.
- **Thin is better.** Both faces of a sheet reflect, so thick acrylic shows a faint second picture. Use 2 mm or less where it is stiff enough.
- **Fix it well.** A large sheet of glass or acrylic must be clamped, not balanced.
- **Hologram fan.** The blades spin fast and are hard to see. Keep it in its cover or out of reach.

## Using a saved video

**Save a video** records one full turn that loops without a jump. Set the video player to repeat. Most hologram fans need it copied over with their own app. Saving works best in Chrome on a computer; some browsers can't do it.

## What to show

Bright things on black float best: the black hole M87*, the Crab Nebula, the Milky Way, the nearby stars. Large dark objects are hard to see, because black is see-through.

## How it works

`web/src/ui/hologram.ts` draws the same object from four sides (0°, 90°, 180° and 270°), turns each picture towards its own side of the screen and mirrors it, since the plastic mirrors it back. `layoutPlan` works out the places, `pyramidPiece` and `template` the pieces to cut. `web/tests/hologram.test.ts` follows light rays from the screen to the eye to check that left stays left and up stays up.

It has been tested as a drawing and in the maths, not yet with a real pyramid. If something looks mirrored or upside down on yours, please open an issue with a photo.
