# Handoff: website for Alice (the user's girlfriend)
Brief: black galaxy landing with calligraphy "Hi baby" -> scroll -> quiz -> small glowing flower, tap and hold while music rises ->
3D LILY made of "I love you" sentences (117 languages + personal lines) with code scrolling, music in full ->
final message "117 languages in this flower but all i wanna say is I love you my lil Alice".
Base code: github.com/Argupta99/creative-code-reels/love-words-flower (credit the author, Arpita Tech AI).
Song: Ed Sheeran "Perfect" (user supplies the file at public/music.mp3).
Nicknames: Alsu, jaanu, baby, jaan. Memories and quiz text: user will give at the end (placeholders in src/content.js).

Done (v1): lily geometry, full page flow, music with placeholder chord, code overlay, final message. Builds.
Done (v4): tour is one continuous spline camera (no cuts, Tour.jsx; CameraController no longer fights it); active sentence glows red (uHiPos/uHiAmt in wordShaders.js); card moved right + bigger; intro line types/erases in parts with tick sound (music.js tick); one slow orbit after bloom (~20s) then tour of 10 stops, then pull-back + FINAL message; song at public/music.mp3, start second = MUSIC_START in src/content.js or ?t=45 in URL.
Done (v5): FIXED tour desync (stops re-randomised on re-render; now frozen in ref + memoised head) so card/red highlight match every stop; hold 8s, card shows from 80% of travel through hold; fake live counter top-left (Counter in App.jsx). Dev: ?tour&seek=40 jumps straight to tour.
Not yet checked: visual look of the lily and flow on a real phone, song playback, tour framing on real screens.
Next: tune lily from user's screenshots, fill src/content.js, host it (e.g. Netlify drop of dist/).
Run: npm install && npm run dev | npm run build (hosting) | npm run build:single (one HTML in dist-single/)

Done (v23, based on v22(1)/B): 
- Frenzy camera = B's glide path + snap-cuts: every 3rd/4th hop is a hard cut (tv 0.001, 1.7x distance, random roll tilt FAST_CUT_TILT, white-hot flash uFlash/uFlashPos); glides 1.4x; hops speed up toward the end (Tour.jsx seq build).
- Magic revolve (replaces the old instant light-up before the tap): in the pull-back, camera spins fast (MAGIC_SPIN) while every sentence ignites at its own random moment (uMagic 0->1 over MAGIC_SECS, per-sentence threshold from seed, white ignition flash uIgn, wordShaders.js); ends with the whole flower violet, then TAP prompt. Controls in content.js: MAGIC_SECS (3-4), MAGIC_SPIN, MAGIC_GLITTER.
- Glitter (components/Glitter.jsx, uGlit): pink/violet/gold sparkles burst from the flower during the magic revolve, spread over the screen and drift up, fading ~3s after.
- Home page: 5 quick taps anywhere on the first (home) section -> straight to the seed (App.jsx homeTap; same as ?seed).
- Haptics: long-press now sends ONE long heartbeat pattern (haptic.js heartbeat), beats get stronger/faster as the hold grows, re-armed if it runs out, stopped on release. Android Chrome only (iPhone ignores vibrate).
- Kept from B: tap line + 45s auto-release, B's butterflies, corner skip (90px, flower scene only).

Done (v24, on v23):
- Hard snap-cuts REMOVED completely (no cut hops, no tilt, no white flash on hops). Frenzy = B's smooth glides only (1.4x distance, speeding up toward the end). Violet part is B's.
- Lit sentences in the frenzy now GLOW (violet halo in the glow pass + brighter core, wordShaders.js vWl) and the glow stays for the rest of the finale; whole-flower lit state has a lighter halo.
- Magic revolve retimed (content.js): camera pulls out over PULL_SECS=3.5 and spins; first ignition only after MAGIC_DELAY=2.5s; ignition then runs MAGIC_SECS=5s with the revolve at full speed the whole time, ending fully lit, then spin eases down -> TAP prompt. Glitter unchanged, but now starts at the first ignition.
- Secret jump: once the lily is building (Bloom scene) tap the top-left corner (90px) 5 times quickly -> lily instantly fully built, tour skips the sentence stops and goes straight to the pull-back + "Every sentence here says the same thing, so let me light them up for you" -> glow finale. Tapping 5x again during the tour still skips to the very end (App.jsx cornerSkip, Experience jump prop, Tour jump prop).
- content.js: MUSIC_START 16, MUSIC_HOLD_MIN 0.0 (others as given).
- Not run on a device: only a build check was done.

Done (v25, on v24):
- Butterflies (wordShaders.js): each sentence quad becomes a two-wing butterfly (mirrored upper/lower lobes, gold rim, veins, sentence's words tiled across the membrane, opaque + blooms). 75% roam: each wanders its own lazy loop over a wide area (radius 2-7, height 1-8) so the screen fills; 25% still circle the stem. Wing size span clamp(len*0.5, 0.22, 0.62).
- Kashmiri (Koshur) lines in content.js KASHMIRI (shown on the card as 'Kashmiri · Koshur' + meaning): Bi chhus tse pyar karaan / Dilbar myaane / Zu vandai / Lagyi balai. pickStops (Tour.jsx) always puts exactly 3 Kashmiri stops in the tour (slots ~1-2, 4-5, 7-9). SPELLING NOT VERIFIED by a native speaker (Zu vandai / Lagyi balai from gyawun.com; 'Dilbar myaane' from the song title 'myaani dilbaro'). Edit/add lines in KASHMIRI only.
- Tour holds: TOUR_HOLD = 3.5s in content.js (was 5).

Done (v26, on v25):
- All tour timing now in src/content.js (TOUR TUNING block): TOUR_STOPS, TOUR_HOLD, TOUR_TRAVEL, WIDE_TRAVEL, WIDE_HOLD, FRENZY_HOPS, FRENZY_TRAVEL [first,last], FRENZY_HOLD [first,last]. Kashmiri/own-line slots in pickStops now scale with TOUR_STOPS (use 6+).
- Butterflies rewritten (wordShaders.js): no words in wings any more; clean smooth two-lobe wings, dark scalloped border with light dots, veins, gold edge, small body, AA edges. Body points along its flight direction. Per-butterfly randoms use hs() hash (old fract(seed*k) made neighbours follow trails). Kinds: ~18% circle the stem, BF_LEAVERS (14%) sail across and fully off screen on a loop (camera-relative), rest roam with their own random waves. Launch = burst in random direction (no petal trails).
- BF_HEROES (default 2): big butterflies swoop from far toward the camera (nearly fill screen) then veer off and shrink away; opposite sides, 5.2s apart, 6.2s each, timed by uniform uBfT (set in Tour.jsx). BF_HOLD raised 10 -> 12 (content.js) so both finish before the return; keep BF_HOLD >= 12 if BF_HEROES is 2.
- NOT run in a browser: GLSL was reviewed by hand + vite build only. If the butterfly shader fails to compile, check the browser console for the line number (all new code is in wordShaders.js helpers + the '---- butterflies' block + the 'vBf > 0.5' fragment block).

Done (v27, on v26):
- Butterflies: colours kept below bloom threshold (no white blowout), dark slim body, hero size 0.62 (was 0.9). Stem now also turns into GREEN butterflies. BF_AMOUNT (content.js, 0-1) = share of sentences that become butterflies (rest stay on the flower). BF_HEROES up to 3 (spacing 4s, uHeroSeed[3]).
- Kashmiri: added 'Tsi chhukh myon anmol' (you are so precious to me) and 'Tsi chhukh myani jannat' (you are my paradise); KASHMIRI_MUST = the paradise line, pickStops always lands on it once. SPELLING NOT VERIFIED (gender/verb forms especially).
- Home pane: .frame bg alpha .14, no backdrop blur -> stars visible.
- Glitter: each sparkle has a short additive line streak (GLITTER_STREAK in content.js, 0 = off). New code in Glitter.jsx.
- NOT built/run (no network in sandbox): check browser console for GLSL errors.

v28:
- Butterflies: glow pass (halo + comet streak, stretched along flight) via GLOWPASS define on glowVertex; BF_SIZE / BF_TRAIL / BF_GLOW / BF_AMOUNT in content.js. Whole flower (all sentences, incl. stem/leaves) now leaves; BF_AMOUNT = share that stay visible, the rest shrink away in flight and re-form on return.
- Ending: Paradise component (heart flies from projected flower head, headScreen in src/capture.js, lands beside PARADISE line), FOREVER poem, SaveBar (PNG + GIF). GIF = src/gif.js (own encoder, tested in node); frames grabbed in useFrame priority 2 after the composer pass; the ending words are drawn onto saved images.
- Still NOT built/run in a browser (no network): check console for GLSL errors.

v29:
- home.js, content.js, quiz.js replaced with the user's latest versions (content.js: BEAT_SYNC false, INTERLUDE 'light all of them up'); SaveBar decorate() now draws the FOREVER poem too (App.jsx).
- KASHMIRI_MUST is now an array: 'Tsi chhukh myani jannat' + 'Lagyi balai' are both mandatory tour stops (Tour.jsx pickStops).
- HOME.greetLead: soft line above the time-of-day greeting (fixes the abrupt 'Good night'); css .greetlead.
- haptic.js: seed hold = continuous buzz whose gaps shrink to a steady hum as it completes (Android only).
- Overture faster (line 1.3s, hint 2.6s, heartbeat 1.3s cycle, 4 thumps + 4 haptic beats on touch, opens in ~1.9s).
- Tested: build + headless tour, no GLSL/JS errors. Not tested on a phone.

v38 (performance, no visual/timing change):
- public/_headers: long cache for /assets/* (hashed), 1 day for music/voice/favicon (Netlify applies it automatically).
- index.html: preconnect to Google Fonts; vite.config.js plugin preloads the script fonts at low priority (hosted build only).
- App.jsx: prepare() (fonts+atlas+flower) and preloadSong() now start ~5s after the overture closes (idle callback), at once for ?seed/?tour/5-tap shortcut. music.js: song element preload='none' until preloadSong(); unlockAudio only wakes the engine until then.
- music.js: thump() waits for the audio engine to run, then App fires the vibration with it (sound and buzz line up on first visit); tick noise buffer built once in init(); ticks skipped while the engine is suspended (no late/bunched ticks).
