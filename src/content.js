// EDIT EVERYTHING PERSONAL HERE
// words that are automatically shown in pink italics everywhere (you can also wrap any word in *stars*)
export const KEYWORDS = ['baby', 'lily', 'lilies', 'I love you', 'my lil Alice', 'Alice', 'Alsu', 'jaanu', 'jaan', 'meri jaan']
// the opening: black, one pulsing light, one line. Touching the light is also what wakes up the sound.
export const OVERTURE_LINE = 'A lil Surprise for my Alice' // the single line of the opening
export const OVERTURE_HINT = 'touch the light' // tiny hint under it
export const OVERTURE_ON = true // false = skip the opening and go straight to the first page (it is also skipped with ?seed or ?tour)
export const EYEBROW = 'FOR YOU'
export const HELLO = ['Sup baby', 'I made something for you, Alice']
// these are woven into the petals
// Kashmiri (Koshur) lines in English letters -> their meaning on the card. The tour always stops on 3 of them. (have a Kashmiri speaker check the spelling!)
export const KASHMIRI = { 'Bi chhus tse pyar karaan': 'I love you', 'Dilbar myaane': 'my darling', 'Zu vandai': 'I’d give you my life', 'Lagyi balai': 'may all your troubles be mine', 'Tsi chhukh myon anmol': 'you are so precious to me', 'Tsi chhukh myani jannat': 'you are my paradise' }
export const KASHMIRI_MUST = ['Tsi chhukh myani jannat', 'Lagyi balai'] // the tour ALWAYS lands on each of these (keys of KASHMIRI)
// your memories: a backslash-n wraps a line, so each one stays a compact block on the petals (a long single line would spike out of the flower)
export const MEMORIES = [
  'I still can’t forget how\nmagical our first kiss felt',
  'Remember how I kept your eyes\nclosed so long, before our first waffles',
  'Sun on your pretty eyes,\nso dreamy I get lost in them',
  'Can’t ever forget how\nin Lodhi Garden you held my\nhead to your heart,\nsitting on my lap,\nwhen I was down',
]
export const LINES = ['I love you Alice', 'my lil Alice', 'Alsu', 'jaanu', 'My baby', 'meri jaan', ...MEMORIES, ...Object.keys(KASHMIRI)]
// ---- TOUR TUNING (all in one place) ----
export const TOUR_STOPS = 18 // sentences visited in the first tour (slots for Kashmiri/our-own lines scale with this; 6+ recommended)
export const MEMORY_STOPS = 3 // how many of your MEMORIES the tour is guaranteed to stop on (spread through the tour; capped by how many memories exist)
export const MEMORY_HOLD_MAX = 3 // longer memories rest longer: up to this many extra seconds for the longest (the Lodhi Garden one); the tour as a whole stays the same length
export const TOUR_PAD = 2 // seconds added to the whole tour (spread over the normal stops) = pushes the glitter later by this much (negative = earlier)
export const TOUR_HOLD = 2.5 // seconds the camera rests on each sentence in the first tour (3-4)
export const TOUR_TRAVEL = 3.5 // seconds of travel between sentences in the first tour (card + red highlight appear at 80% of it)
export const WIDE_TRAVEL = 5 // seconds of the big pull-back after the last sentence
export const WIDE_HOLD = 3 // seconds it holds there for the 'Every sentence here...' message
export const FRENZY_HOPS = 20 // number of quick violet hops
export const FRENZY_TRAVEL = [0.55, 0.25] // seconds per hop: [first, last] (speeds up)
export const FRENZY_HOLD = [0.4, 0.2] // seconds resting on each hop: [first, last]
// ---- BUTTERFLIES ----
export const BF_AMOUNT = 0.7 // the WHOLE flower comes apart; this is how many of its pieces stay visible as butterflies at once: 0.2 = few, 0.6 = many, 1 = all (the others dissolve in flight and re-form when they return)
export const BF_SIZE = 0.8 // size of every butterfly (0.5 = half, 1 = normal, 1.5 = bigger)
export const BF_TRAIL = 1 // length of the comet streak behind each butterfly (0 = none, 1 = short, 2 = long)
export const BF_GLOW = 1.5 // soft glow around each butterfly (0 = none, 1 = soft, 2 = strong)
export const BF_HOLD = 9 // seconds the butterflies keep flying before they fly home
export const BF_HEROES = 3 // big butterflies that fly toward the screen and away (0-3)
export const BF_LEAVERS = 0.3 // share of butterflies that fly right off the screen and come back (0-0.4)
// shown above the finished lily
// first entry is typed in parts (typed, erased, next part typed...)
export const BLOOM = [['Well, I know what my girl loves,', ' and I couldn’t get you a real one,', ' so here’s a digital, even more beautiful, Lily made of light, just for you.'], '(And you can keep this one till eternity, sweetheart. It won’t ever die.)']
// English meaning shown on the card for your own lines
export const TRANSLATIONS = { Alsu: 'Alsu, my love', jaanu: 'My darling', 'My baby': 'baby', 'meri jaan': 'my life', ...KASHMIRI }
export const FINAL = ['117 languages in this flower,', 'but all I wanna say is', 'I love you, my lil Alice.']
export const PARADISE = 'Baby, you’re my paradise.' // last line of the ending; a heart leaves the flower and settles beside it
// small poem under the ending (voice-note promise)
export const FOREVER = ['Wherever I am, however far the days have carried me,', 'open this little sky, and my voice will be here,', 'waiting for you like a lantern left on in the dark.']
export const SAVE_GUIDE = 'Keep a little piece of this sky with you' // soft line above the two save buttons (appears after the poem)
export const SAVE_LABELS = ['save picture', 'save GIF'] // the two save buttons
export const SAVE_NOTES = { rec: 'catching the moment, hold still…', enc: 'wrapping it up for you…', pic: 'saved, it’s in your photos or downloads ♥', gif: 'saved, it’s in your photos or downloads ♥' } // small notes shown while saving
export const GIF_SECS = 3 // length of the saved GIF
export const GIF_WIDTH = 480 // width of the saved GIF in pixels (smaller file = lower)
export const MUSIC = '/music.mp3' // put your song at public/music.mp3
export const REPLAY_LABEL = 'watch it again' // small replay link at the very end
export const LOOP_FADE_IN = 3 // seconds the song takes to fade back in when it loops from the start
export const MUSIC_START = 0 // second the song starts from (override in the URL with ?t=45)

// ---- beat sync (the song's beat drives the cinematic) ----
export const BEAT_SYNC = false // master switch for everything below (false = cinematic ignores the song)
export const BEAT_PULSE = 1 // how strongly the glow and camera kick on each beat during the finale, butterflies and ending (0 = none, 1 = soft, 2 = strong)
export const BEAT_SNAP = true // the first sentence igniting waits for the next bar, and the tap's butterfly burst lands on the next beat

// the song jumps so the magic lighting lands on a chosen moment of it: when the tour pulls back, the music fades out and fades in again from a earlier part that runs up to that moment
export const GLITTER_SONG_AT = 0 // OFF (the lighting simply lands about 3:19 into the first play, from the tour length). Set to a song second (e.g. 71) to make the song jump there with a crossfade instead
export const JUMP_FADE_OUT = 1.2 // seconds the old part fades out
export const JUMP_FADE_IN = 1.8 // seconds the new part fades in

// ---- the final scene (when the I love you message shows) ----
export const FINAL_ORBIT_SPEED = 0.9 // how fast the whole scene revolves (radians/second; 0.16 = one turn per ~40s, 0 = still)
export const FINAL_SWAY = 4 // gentle sway of flower, petals and leaves (1 = the old subtle sway, 0 = none)
export const FINAL_BOB = 4 // gentle up-and-down motion (0 = none, 2 = double)
export const FINAL_LOOK_Y = -2.3 // final scene: where the camera aims, relative to the flower head (lower number = flower sits higher in frame, more of the stem shown)
// music volume while she holds the first flower: starts at MIN the moment she presses, swells to MAX at 100% (0 to 1)
export const MUSIC_HOLD_MIN = 0.0
export const MUSIC_HOLD_MAX = 0.5

export const BUILD_CUE_SECS = 5 // seconds from the start until the build message above the lily fades away (it needs ~2.5s to type in, so 4-6 is comfortable)
// shown softly at the top while the lily builds itself (it fades out when the lily is done)
export const BUILD_CUE = ['And now put everything down love,', 'just sit back, and watch what I made for you.']

// typed after the lily message, right before the tour starts
export const BRIDGE = '...and for the 117 ways of saying what I wanna say...'
export const VOICE = '/voice.mp3' // her voice note, plays with the final message
export const HOLD_SECS = 8 // how long she has to hold the first flower (seconds)
// shown while the camera pulls all the way back, just before the fast violet finale
export const INTERLUDE = ['Every sentence here tryna tell the same thing,', 'so let me light all of them up for you.']
export const ASK_TAP = 'Now tap the flower, jaanu.' // asked once the whole flower glows and revolves

// the magic revolve (just before the tap): the camera spins fast around the flower while sentences ignite one after another, the whole flower ends up violet
export const PULL_SECS = 3.5 // seconds the camera takes to pull all the way back before/while it revolves
export const MAGIC_DELAY = 2.5 // seconds of zooming out + spinning BEFORE the first sentence ignites
export const MAGIC_SECS = 7 // then seconds of lighting up (revolving the whole time) until the whole flower is lit
export const MAGIC_SPIN = 2.2 // how fast the flower + background revolve during it (radians per second)
export const MAGIC_GLITTER = 1.6 // glitter amount during it (0 = none, 1 = lots, 2 = a storm)
export const GLITTER_AT = 0.5 // glitter starts at this fraction of the zoom-out (PULL_SECS), on real time, so it no longer waits for the beat
export const GLITTER_RAMP = 3 // seconds for the glitter to build from a few slow sparkles up to the full storm at full speed (0 = full from the start)
export const GLITTER_START_SPEED = 0.6 // how fast the first sparkles move, as a fraction of full speed (1 = no speed ramp)
export const GLITTER_STREAK = 1.1 // length of the short streak behind each glitter (0 = none, 1 = short, 2 = long)
