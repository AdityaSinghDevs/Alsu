// EDIT EVERYTHING PERSONAL HERE
// words that are automatically shown in pink italics everywhere (you can also wrap any word in *stars*)
export const KEYWORDS = ['baby', 'lily', 'lilies', 'I love you', 'my lil Alice', 'Alice', 'Alsu', 'jaanu', 'jaan', 'meri jaan']
export const EYEBROW = 'FOR YOU'
export const HELLO = ['Hi baby', 'I made something for you, Alice']
// these are woven into the petals
export const LINES = ['I love you Alice', 'my lil Alice', 'Alsu', 'jaanu', 'baby', 'meri jaan', '[memory one]', '[memory two]', '[memory three]']
// shown above the finished lily
// first entry is typed in parts (typed, erased, next part typed...)
export const BLOOM = [['Well, I know what my girl loves,', ' so not a real one,', ' but here’s a more beautiful digital lily for you.'], '(You can keep this till eternity, it won’t die, sweetheart.)']
// English meaning shown on the card for your own lines
export const TRANSLATIONS = { Alsu: 'Alsu, my love', jaanu: 'my darling', baby: 'baby', 'meri jaan': 'my life' }
export const FINAL = ['117 languages in this flower,', 'but all I wanna say is', 'I love you, my lil Alice.']
export const MUSIC = '/music.mp3' // put your song at public/music.mp3
export const MUSIC_START = 0 // second the song starts from (override in the URL with ?t=45)

// ---- the final scene (when the I love you message shows) ----
export const FINAL_ORBIT_SPEED = 0.16 // how fast the whole scene revolves (radians/second; 0.16 = one turn per ~40s, 0 = still)
export const FINAL_SWAY = 2.5 // gentle sway of flower, petals and leaves (1 = the old subtle sway, 0 = none)
export const FINAL_BOB = 1 // gentle up-and-down motion (0 = none, 2 = double)
export const FINAL_LOOK_Y = -1.6 // final scene: where the camera aims, relative to the flower head (lower number = flower sits higher in frame, more of the stem shown)
// music volume while she holds the first flower: starts at MIN the moment she presses, swells to MAX at 100% (0 to 1)
export const MUSIC_HOLD_MIN = 0.3
export const MUSIC_HOLD_MAX = 0.9

// typed after the lily message, right before the tour starts
export const BRIDGE = '...and for the 117 ways of saying what I wanna say...'
export const VOICE = '/voice.mp3' // her voice note, plays with the final message
export const HOLD_SECS = 8 // how long she has to hold the first flower (seconds)
// shown while the camera pulls all the way back, just before the fast violet finale
// asked once the whole flower is lit and the camera revolves; her tap makes the flower fly apart into butterflies
export const TAP_ASK = ['Every sentence is lit for you now.', 'Tap the flower, *jaanu*.']
export const FRENZY_JUMPS = 16 // how many sentences the camera jumps between in the violet frenzy (10-20)
export const INTERLUDE = ['Every petal says the same thing,', 'so let me light them all up for you.']
