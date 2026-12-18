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

Done (v22): secret jump = 5 quick taps in the top-left corner (any page) -> finished flower + final message + voice (App.jsx, `jump`). Tap-to-skip during the tour removed. Finale now: wide hold + interlude -> FRENZY (16 hard-cut jumps, FRENZY_JUMPS in content.js, each sentence lights violet and stays lit, subtle caption .flash) -> whole flower violet + pull-back/revolve -> TAP_ASK -> her tap: sentences fly off as butterflies circling the stem (uDis in wordShaders.js; SCATTER/FLUTTER/RETURN seconds in Tour.jsx) and return to pink/green -> FINAL message -> voice.
