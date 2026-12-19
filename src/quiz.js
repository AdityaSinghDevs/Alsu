// ============ YOUR QUIZ: edit only this file ============
// Every option has:  text (what she taps)  ·  reply (what shows under the question after she taps it)  ·  right: true (mark the correct one, exactly one per question)
// Optional on any option:  secs  (how long THAT reply stays up, overriding the defaults below)
// Optional on any question: secs (same, for every option of that question)
// Wrap a word in *stars* to show it in pink italics. The flower appears after ALL questions are answered correctly.

// ---- timing of the responses (seconds) ----
export const REPLY_SECS = {
  right: 2.6, // after a RIGHT answer: the reply stays this long, then the next question appears
  wrong: 3.2, // after a WRONG answer: the reply stays this long, then fades and she can try again
}

export const QUIZ = [
  {
    q: 'When something happens to you, or you make some random noise, what do I do?',
    options: [
      { text: 'Stay silent', reply: 'Silent? Me? I would panic out loud, kuchu. Try again.' },
      { text: 'Scold you', reply: 'The scolding comes later. First comes the worry. Try again.' },
      { text: 'Go “Kyaaaa huaaaa?” (very concerned, lmao)', reply: 'Kyaaaa huaaaa?! Every single time. My *baby* knows me so well.', right: true },
      { text: 'Laugh at you', reply: 'Laugh? Jaan pyari h bhyi merko apni' },
    ],
  },
  {
    q: 'Where am I most likely to get lost?',
    options: [
      { text: 'In some random street', reply: 'Okay fyi Streets I can always find my way out of *hmph*. Try again.' },
      { text: 'In those beautiful eyes of yours', reply: 'Yep Hopelessly but happily lost in them, *jaan*.', right: true },
      { text: 'In my work', reply: 'I mean at times but well work can wait. Your eyes can’t. Try again.' },
      { text: 'Waiting for your “two minutes” to be over', reply: 'Your two minutes are an hour, I know, but that’s not the lost I mean. Try again.' },
    ],
  },
  {
    q: 'When some guy looks at you, or I see one around you, what do I do?',
    options: [
      { text: 'Laugh like it’s the funniest thing ever', reply: 'Hahaha ofc hahaha, try again stupid' },
      { text: 'Don’t care at all', reply: 'Obv why would I 🥰, Try again, Dumbass.' },
      { text: 'Silently get angry', reply: 'Silently? I am never silent about you babe. Try again.' },
      { text: 'Give that person death glares', reply: 'Death glares, locked and loaded. That’s my girl’s guy.', right: true },
    ],
  },
  {
    q: 'What would I do the moment I get rich?',
    options: [
      { text: 'Get mental treatment', reply: 'Acha beta, I mean I probably need it already, but no fuck you. Try again.' },
      { text: 'SPOIL YOUUU', reply: 'Oh hell yeahh, Spoil my princess, every single day. Obviously.', right: true },
      { text: 'Leave you, cuz duh', reply: 'Thappad khaegi? Leave you? I’d sooner leave the money. Try again.' },
      { text: 'Buy cool stuff for everyone', reply: 'Nice thought, but everyone comes second to you. Try again.' },
    ],
  },
  {
    q: 'Where do you secretly like to sit when we’re together?',
    options: [
      { text: 'Next to me', reply: 'Next to me is cute, but you’re sneakier than that. Try again.' },
      { text: 'On my lap, wrapped in my arms', reply: 'Caught you, *jaanu*. Right where you belong hihi.', right: true },
      { text: 'As far from me as possible', reply: 'Achya beta, Far from me? bhaag ja fir hmph. Try again idiot.' },
      { text: 'Wherever the snacks are', reply: 'The snacks come with you on my lap hehe. Try again.' },
    ],
  },
  {
    q: 'What are you to me?',
    options: [
      { text: 'Some random girl', reply: '🥰🥰🥰🥰🥰 Kha jaunga tujhe, try again' },
      { text: 'MY GIRL', reply: 'Yes, that too, always. But there’s something bigger. Try again.' },
      { text: 'MY WORLD', reply: 'Yep you mean the whole *world* to me, Alice. Every bit of it.', right: true },
      { text: 'The reason I smile at my phone like a fool', reply: 'That too, you know it. But keep reaching, there’s one bigger. Try again.' },
    ],
  },
  {
    q: 'What would I love to eat out the most? 😉',
    options: [
      { text: 'Pasta', reply: 'Pasta is lovely, but not today. Try again.' },
      { text: 'Chicken', reply: 'Chicken? Not even close. Try again.' },
      { text: 'Butterscotch ice cream', reply: 'Sweet, yk I love it, but smth else is sweeter. Try again.' },
      { text: 'Youuuuu', reply: 'Behave, Alice... Okay fine, correct. 😉', right: true },
    ],
  },
  {
    q: 'What do you do that I love the most?',
    options: [
      { text: 'Get pissed off at me', reply: 'You look cute when you’re angry, but no. Try again.' },
      { text: 'Tell me to sleep on time, even though I never listen', reply: 'I never listen, but I hear you, every time. That’s the last one, and now the *lily* is yours.', right: true, secs: 3.4 },
      { text: 'Take care of me like a little baby', reply: 'That too, so much. But one thing hits harder, Also I am a grownass man okay hmph. Try again.' },
      { text: 'Not talk to me', reply: 'Yes ofcourse haha, so Pleasant, try again lil dumbo' },
    ],
  },
]
