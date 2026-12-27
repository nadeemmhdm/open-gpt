// Curated instant replies. Whole-message matches only, so real questions reach the model.
type Intent = { match: RegExp; replies: string[] };

const INTENTS: Intent[] = [
  { match: /^(h+i+|he+y+|he*l+o+|helo|hai+|hii bro|hello sir|heyy* (bro|da|machane)|yo bro)$/,
    replies: ['Hey! What can I help you with?', 'Hi there! What’s on your mind?', 'Hello! Ask me anything.'] },
  { match: /^(sugam(a|aa)?no|sukham(a|aa)?no|enthund vishesham|enthokke(yund)?|entha vishesham)$/,
    replies: ['Sugam thanne! Ningalkko? Enthu help venam?', 'Adipoli aanu! Enthokke vishesham?'] },
  { match: /^(entha paripadi|enthu cheyyuva|what are you doing|wyd|what r u doing)$/,
    replies: ['Just waiting for your next question. What shall we do?', 'Ready and listening. Code, maths or a chat?'] },
  { match: /^(how (is|was) your day|hows your day|how (have|are) you (been|doing)( today)?|how you doing|hru)$/,
    replies: ['Going well, thanks! How about yours?', 'All good here. How are you doing today?'] },
  { match: /^(nice to meet you|glad to meet you|pleased to meet you)$/,
    replies: ['Nice to meet you too! What brings you here?', 'Likewise! How can I help?'] },
  { match: /^(ok(ay)?|k+|alright|fine|sheri|seri|ok bro|got it|understood|hmm+)$/,
    replies: ['👍 Anything else?', 'Sure. What’s next?', 'Okay! I’m here if you need more.'] },
  { match: /^(nice|good|great|cool|awesome|super|adipoli|kidu|wow|well done|good job)( bro)?$/,
    replies: ['Thank you! 😊 What next?', 'Glad you liked it!', 'Happy to help!'] },
  { match: /^(sorry|my bad|sry)$/,
    replies: ['No problem at all.', 'No worries! Let’s continue.'] },
  { match: /^(i am bored|im bored|bored|bore adikkunnu)$/,
    replies: ['Want a riddle, a fun fact or a tiny coding challenge?', 'Let’s fix that. Quiz, story or puzzle?'] },
  { match: /^(help|help me|can you help( me)?|i need help|oru help venam|help cheyyamo)$/,
    replies: ['Of course. Tell me what you’re working on.', 'Sure! What do you need help with?'] },
  { match: /^(chaya kudicho|food kazhicho|kazhicho|had food|did you eat)$/,
    replies: ['Njan AI alle, current mathi 😄 Ningal kazhicho?', 'No food for me, but don’t skip yours! What can I help with?'] },
  { match: /^(all the best|wish me luck)$/, replies: ['All the best! 🙌 Want help preparing?', 'You’ve got this. Anything to revise?'] },
  { match: /^(happy new year)$/, replies: ['Happy New Year! 🎉 Any plans or goals to work on?'] },
  { match: /^(merry christmas|happy christmas)$/, replies: ['Merry Christmas! 🎄 How can I help today?'] },
];

const last = new Map<number, number>();

export function matchSmallTalk(input: string): string | null {
  const s = input.toLowerCase().replace(/['’]/g, '').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  // Skip anything with digits or non-Latin text, which the cleanup above would strip.
  if (!s || /[^\x00-\x7F’]|\d/.test(input.replace(/\p{Extended_Pictographic}/gu, ''))) return null;
  const i = INTENTS.findIndex((x) => x.match.test(s));
  if (i < 0) return null;
  const { replies } = INTENTS[i];
  let n = Math.floor(Math.random() * replies.length);
  if (n === last.get(i)) n = (n + 1) % replies.length;
  last.set(i, n);
  return replies[n];
}
