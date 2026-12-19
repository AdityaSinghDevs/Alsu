// ============ HOME PAGE COPY: edit all the words here ============
// Wrap a word in *stars* for pink italics. Words from KEYWORDS in content.js are pink automatically.
export const TITLE = 'for-my-alice' // text in the little window bar at the top

export const HOME = {
  eyebrow: 'FOR MY ALICE',
  title: 'Sup *baby*',
  lede: 'I made something for you, Alice. It took me a while to find the right way to say it.',
  hint: ['SCROLL DOWN', 'IT IS WAITING FOR YOU'],

  // small soft line right above the greeting, so the greeting doesn't arrive abruptly
  greetLead: 'and before anything else\u2026',

  // line under the opening text, chosen by the time on her phone (hours are 0-23)
  greet: [
    { from: 5, to: 11, text: 'Good morning, *Alsu*. I hope today starts kindly for you babyy' },
    { from: 12, to: 16, text: 'Good afternoon, *Alsu*. Taking a little break for me? hihi' },
    { from: 17, to: 20, text: 'Good evening, *jaanu*. Perfect time for this.' },
    { from: 21, to: 4, text: 'Good night, *baby*. It is late, and I am so glad you are here, But sleep on time okay?' },
  ],
  // special days override the line above. month 1-12, day 1-31. Add yours, for example her birthday or your anniversary:
  // { m: 2, d: 14, text: 'Happy Valentine\u2019s Day, *Alsu*.' },
  greetDates: [],

  considered: {
    eyebrow: 'WHAT I CONSIDERED',
    title: 'It took many nights to decide what to give you.',
    options: [
      { strike: 'Write you a sweet letter', but: 'But yk the words fall short the moment I sit down.' },
      { strike: 'Send you a song', but: 'But a song is always someone else\u2019s words, no?.' },
      { strike: 'Buy you something pretty', but: 'But anyone can buy what a shop sells.' },
    ],
    closing: 'I wanted something that exists nowhere else, just for my *lil Alice*.',
    nights: ['NIGHT ONE', 'NIGHT TWO', 'NIGHT THREE'],
    next: 'SO I WENT LOOKING',
  },

  languages: {
    eyebrow: 'SO I WENT LOOKING',
    unit: 'languages', // the big number is the real language count
    p1: 'Across the world, people say one and the same thing. Each in their own way, in their own letters.',
    p2: 'I gathered them one by one. I won\u2019t show them to you all at once. Together, they became a seed.',
    stats: '117 LANGUAGES \u00b7 ONE GIRL \u00b7 FOR ALICE',
  },

  // the search bar. She has to type what you always say to her; anything containing one of the phrases below opens the way.
  gate: {
    eyebrow: 'ONE MORE THING',
    title: 'Before I show you, I want you to tell me what I always say to you.',
    placeholder: 'type it here\u2026',
    button: 'Send',
    accept: ['i love you', 'love you'],
    hint: 'Three words. I say them every single day.',
    wrong: 'Hmm, not quite babe. Think about it\u2026',
    right: 'There it is. Now stay with me a little longer, *Alsu*\u2026',
  },

  // the page that appears right before the first question
  quizIntro: { eyebrow: 'BEFORE YOU REACH WHAT I MADE FOR YOU', title: 'Here\u2019s a little quiz, *jaanu*.', lede: 'Nothing scary, just us. Get them right and the rest opens up.', hint: 'scroll down' },

  // small lead-in above each question (one per question, in order) so it reads like a conversation
  leads: ['FIRST, TELL ME', 'AND THEN', 'NOW THIS ONE', 'NEXT', 'KEEP GOING', 'ALMOST THERE', 'ONE MORE AFTER THIS', 'LAST ONE, I PROMISE'],

  // a bunny hops across between questions: it shows before these question numbers (1 = before the 1st question... counting from 1)
  bunnyBefore: [3, 6],
  // first visit = bunny, second = puppy (same order as bunnyBefore)
  critters: [
    { kind: 'bunny', eyebrow: 'HUH, WHERE DID THIS BUNNY COME FROM?', prompt: 'Catch it, *Alsu*!', caught: 'Got it! Look at you, my little *bunny* catching a bunny. One more\u2026' },
    { kind: 'puppy', eyebrow: 'OH HELL NAH, NOW A PUPPY?', prompt: 'Catch the puppy, *jaanu*!', caught: 'You caught it. Fine, I\u2019m your *puppy* anyway hihi. Almost there\u2026' },
  ],

  seed: { eyebrow: 'My sweet lil Good Girl', title: 'Hold this lil *seed*.', pct: 'growing\u2026' },
}
