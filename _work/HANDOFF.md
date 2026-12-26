# Where this stands (delete the whole _work folder before the repo goes public)
Read BRIEF.md, then BRIEF-2.md (it wins where they differ). Test pages here use the URL paths /haq-mehr/... and /dev/...; adjust them to wherever the repo is served.

## Done
- docs/flora.js: flower recipes (gulab, genda, nargis, motia, kanwal, lala, surajmukhi). Seen on screen, they look right.
- docs/grow.js: WebGL2 renderer. Hero flower costs about 7 ms at 1440x900 on an Intel UHD 620. API: new Garden(canvas,{font,code,maxDpr}); setSky(frag), setPrint(canvas), plantBed(bed,{mesh}), remove(B), scatter(B,n), flight(from,to,chars,{visible,cell,hub}) then G.fly.t 0..1 (letters wind in along a spiral around hub [x,y,turns]), B.bloom, B.reveal (0 = nothing, about .35 = made of code text, 1 = petals), G.ptr=[x,y,strength,0] turns petals back into code near the pointer, G.shift moves the picture in NDC, G.day 0..1 mixes in the sky, G.box=[x0,y0,x1,y1] in 0..1 from bottom left + G.ink 0..1 exposes the print, G.soft blurs, G.print 0 clean 1 photocopy 2 negative 3 infrared, G.grain, G.wear, G.unproject(px,py,z), G.perPixel(z).
- docs/scene.js: the night garden (DARK, NIGHT, mixLook, SKY, garden(aspect)). See _work/garden.html for the camera settings. The new cloud (stacked round heaps in mass()) has NOT been seen yet; the old one looked like a mountain.
- docs/posters.js: print(id) and card(name, back). NOT seen yet. The print shader in grow.js (STUDIO) has not been seen either.
- kit/, README.md, CLAUDE.md: written. OWNER is a placeholder for thealrightkid1. Not checked against the finished app.
- app/engine, app/main.js, mcp.mjs, hook.mjs, connect.mjs: written by an agent that was stopped mid-way. Untested, unreviewed.
- home/: api.js, palettes.js, ui.js, dev-data.js, dev-pins.js started; no index.html or app.js yet. home/worlds/sky.js exists; reef, city, mehndi, brain, spiral, wall, garden do not (unless present in the tree).
- app/widgets: not started or only just.

## To build: docs/index.html, site.css, site.js, husband.html
One screen, no scrolling, tap to advance, one thing at a time. Fonts: Google Fonts link with only `Archivo:wdth,wght@125,400..900` (so the family is always the wide cut, canvas too), `Martian Mono` for code, `Noto Nastaliq Urdu` for Urdu. Colours: INK in posters.js. noindex. Wait for document.fonts before drawing prints.
Flow:
1. Dark screen of real-looking code, typed on, coloured with restraint. `// nikkah.js` / `// for {name}. written by her husband at 3am` / `const us = situationship({ years: 2 })` / `us.status // "it's complicated"` / `us.label // undefined` / `us.haqMehr // null. she has noticed` / `while (!us.married) ask({name})` / `// nothing here is legally binding`. Button: Run it. If prefers-reduced-motion: say "Your device asks for less animation. This is mostly animation." and offer Play it anyway / Keep it calm.
2. Three vows. Screen shows three huge stacked rows "Qabool hai", outlined; each yes fills one with acid ink. Buttons: "Qabool hai" and "Soch ke batati hoon", whose label changes when tapped ("Ammi se pooch loon?", "Network ka masla hai", "Out of stock", then a small "Qabool hai" that works).
   Q1 "Do you accept this man, who spent two years calling it 'seeing where things go'?" then Gulab, Genda.
   Q2 "Do you accept him with his 47 open tabs, his camera roll and his opinions about fonts?" then Motia, Nargis.
   Q3 "Last one. After this it's in version control and nobody in this family knows how to revert." then Surajmukhi, then the garden.
3. Each flower: its own few lines of code are typed, the letters lift off the text (measure each character's box, unproject, same size) and wind in a spiral into the flower while the print behind it exposes dot by dot; the flower overlaps the edge of its print and casts a shadow on it. Desktop: print right of centre, words left. Phone: print on top, words under. Then name and one line:
   Gulab "Forty-six petals, all of them maths. A bouquet would have been Rs 800."
   Genda "She comes from a mehndi that hasn't happened. I counted 190 petals because the loop made me."
   Motia "For your wrist, or the car mirror. You can't smell this one. I've complained to the browser."
   Nargis "Poets compare eyes to nargis. Yours look at kerning, so I kept the spacing even."
   Surajmukhi "You like spirals. Every seed turns 137.5 degrees from the last one and the spirals just turn up. I didn't draw them."
4. Garden: letters fall everywhere, the field wakes row by row, the bare tree blossoms, `{ }` butterflies. "Nikkah mubarak, {name}." / "Official in every way except the legal, social and actual ones." Hint: touch anything, it's still code underneath. Button: And my haq mehr?
5. Haq mehr, part one: the card (tilts, turns over). "One Visa card. Balance: Rs 0." "It's empty. You only need it to sign up for Claude and take your free week." "He'll send you the number himself. It isn't on this website because I love you." "Cancel before day 7, or Claude will try to charge it and we'll both be embarrassed." Button: Start my free week (only if the private link carries one), else Ask him for the link (WhatsApp if a number is there).
6. Haq mehr, part two: Yaad. "A memory that likes what you like." Pictures of the real worlds, switched by name (spiral first). "Feed it references, Pinterest boards and strong opinions. Claude or Codex remembers them every time you work. My design rules are in there on loan. Overrule them, you will anyway."
7. Get it: Download for Mac (Apple chip, Intel) and Windows from releases/latest/download/, or copy the repo link and paste it into Claude Code. On a phone: Send it to my laptop (share or copy). Honest one-liner about the unsigned-app warning. Back to the garden.
Corner "View" menu: sound (soft low plucks and air, starts with Run it, quiet), motion, print treatment, skip to the haq mehr, start over.
husband.html: he types her name, the guest-pass link and his WhatsApp number and gets a private link `index.html#k=<base64url JSON {n,p,w}>`. No field for card numbers. The page reads the fragment safely: name as text, max 40 characters; pass link only if https and host is claude.ai or claude.com; number digits only.

## Then
Finish app, home, worlds (spiral is the default world; she loves spirals), widgets. Build and smoke-test on GitHub Actions for Windows and both Macs. Test connect/disconnect with a fake home folder. Check phone 390x844 and desktop 1440x900. Privacy sweep, replace OWNER, remove _work.
