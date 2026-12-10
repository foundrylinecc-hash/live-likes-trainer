# Custom 8-Ball Rack — CAD Pack

A triangle rack with the ball placement printed right on it, so anyone can
see what goes where.

## What it is

- A standard 15-ball triangle rack for 2.25 in (57.15 mm) pool balls.
- On the top face of the frame, along the two side edges, it carries ball
  icons that show the placement — just a solid or a stripe image, no
  numbers:
  - **Apex (front top narrow edge): solid (the 1-ball).**
  - **Left edge, going down: solid, stripe, solid, stripe.**
  - **Right edge, going down: stripe, solid, stripe, solid.**
- The icons are 10 mm circles that sit fully inside the frame band, so
  there is no bubble past the outline at the apex — clean for cutting
  or 3D printing.
- The 8-ball sits in the center, and the two back corners hold one solid
  and one stripe, per the official rules. Everything else follows the
  alternating house pattern.

## Full ball layout (apex first, left to right per row)

```
Row 1:  1
Row 2:  2(solid)  9(stripe)
Row 3:  10(stripe)  8  3(solid)
Row 4:  4(solid)  11(stripe)  5(solid)  12(stripe)
Row 5:  13(stripe)  6(solid)  14(stripe)  15(stripe)  7(solid)
```

Left edge reads 1 - 2 - 10 - 4 - 13 (solid, stripe, solid, stripe).
Right edge reads 1 - 9 - 3 - 12 - 7 (stripe, solid, stripe, solid).
Back corners: 13 (stripe) and 7 (solid) — one of each.

## Files

- `rack-top-view.svg` — dimensioned top-view drawing. Open it in a
  browser to view/print, or hand it to a laser/engraving shop.
- `rack-cad.dxf` — DXF R12 in millimeters, for CAD/CAM and laser work.
  Layers:
  - `OUTLINE` — outer triangle (cut this).
  - `INNER` — inner triangle opening (cut this).
  - `ENGRAVE` — ball icons on the top face (engrave this). Solid icons:
    fill the circle. Stripe icons: fill only the band between the two
    lines. No numbers on the icons.
  - `BALLS` — ball positions, reference only (do not cut).
  - `TEXT` — title and notes.
- `make_rack.py` — the generator script. Edit the `ROWS` layout or the
  dims at the top and re-run it to regenerate the SVG and DXF.

## Dimensions

- Ball: 2.25 in (57.15 mm) diameter.
- Frame width (top face): 12 mm — the flat band the icons sit on.
- Ball-to-frame clearance: 1.0 mm.
- Overall size: see the drawing.
- Icons on the frame are 10 mm circles, no numbers — a filled circle
  means solid, a circle with a band means stripe. They sit fully
  inside the frame band.

## How to get it made

1. Take `rack-cad.dxf` to a laser-cutting/engraving shop (or a makerspace
   with a laser). Cut the OUTLINE and INNER layers from 6–12 mm hardwood,
   acrylic, or aluminum.
2. Engrave the ENGRAVE layer on the top face — the icons. Fill solid
   icons in completely; fill only the band on stripe icons. Fill the
   engraving with paint or epoxy if you want the icons to pop.
3. Or: print `rack-top-view.svg` at full size, glue it to a wood triangle
   as a drilling/painting template, and paint the icons on by hand.

## Notes

- The alternating pattern is a house convention, not the official rule.
  Officially only the 8-ball center and the back-corner solid/stripe are
  fixed. This rack prints the house pattern as a guide.
- If you want a different house pattern, edit `ROWS` in `make_rack.py`
  and re-run it — the icons, layout, and DXF all regenerate.
