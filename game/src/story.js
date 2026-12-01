// Story mode: chapter cards shown on the world map (MIT)
// One card per region (shown when the region opens) plus an ending. Text is plain ASCII the pixel font can draw.

export const STORY = {
  us: [
    { title: 'CHAPTER 1: GREEN MEADOWS', text: "The Horde has stolen the kingdom's gold. Also its snacks. The King has one order for you: go forth, break things, get the snacks back. Orcs fill the meadows. None of them has ever met a gate it didn't walk into." },
    { title: 'CHAPTER 2: MOUNTAIN PASS', text: 'The pass is narrow, cold and full of skeletons. Nobody knows where the skeletons come from. Nobody asks. Keep the column moving and mind the falling rocks.' },
    { title: 'CHAPTER 3: ROLLING HILLS', text: 'The hills roll. The barrels roll. The demons do not roll, but they do explode. The village elders ask that you break fewer of their fences this time. You will not.' },
    { title: 'CHAPTER 4: STORMY PLAINS', text: 'Lightning, werewolves and a suspicious number of crates. The Wizard says this is fine. The Wizard says a lot of things.' },
    { title: 'CHAPTER 5: STONE SPIRES', text: 'The Evil Wizard waits in his tower. He has the snacks. He has eaten some of the snacks. Make him pay for every crumb.' },
    { title: 'THE END?', text: 'The snacks are safe. The kingdom cheers. Somewhere out in the dark, the Horde is already regrouping. (Endless mode awaits.)' },
  ],
  them: [
    { title: 'CHAPTER 1: DUSK PEAKS', text: 'The humans built a wall. Then another wall. Then a gate with numbers on it. The Warchief has seen enough. Go forth. Break things. Start with their little scout forts.' },
    { title: 'CHAPTER 2: ROCKY PASS', text: 'Knights guard the pass. Their armour is very shiny. It will be less shiny soon. The skeletons volunteered to go first. They always do.' },
    { title: 'CHAPTER 3: TALL FOREST', text: 'The Huntress hunts in these woods. Today, the woods hunt back. Bring torches. The Imp is already holding several.' },
    { title: 'CHAPTER 4: MAGIC ROAD', text: 'The road to the capital glows with human magic. The Necromancer licked it and says it tastes like batteries. Nobody knows what batteries are.' },
    { title: 'CHAPTER 5: TWILIGHT RANGE', text: 'The human King waits in his castle, behind his finest walls. Walls are for breaking. This is the last wall.' },
    { title: 'THE END?', text: 'The King has fled. The walls are rubble. The Horde feasts. But the humans always come back with more walls. (Endless mode awaits.)' },
  ],
};

// which card is due: chapter r opens once level r*20+1 is unlocked; the ending once level 100 is beaten
export function storyDue(save) {
  const seen = (save.story && save.story.seen) || [];
  const due = [0];
  for (let r = 1; r < 5; r++) if (save.unlocked > r * 20) due.push(r);
  if (save.beatGame) due.push(5);
  return due.find(i => !seen.includes(i));
}

// word-wrap for the 6px pixel font
export function wrapText(text, maxChars) {
  const out = []; let line = '';
  for (const w of text.toUpperCase().split(/\s+/)) {
    if (!w) continue;
    if ((line + ' ' + w).trim().length > maxChars) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}
