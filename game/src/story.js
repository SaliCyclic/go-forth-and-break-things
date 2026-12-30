// Story mode: chapter cards shown on the world map (MIT)
// One card per region (shown when the region opens) plus an ending. Text is plain ASCII the pixel font can draw.

export const STORY = {
  us: [
    { title: 'CHAPTER 1: GREEN MEADOWS', text: "The Horde has raided the kingdom and carried off its gold. The King gives one order: go forth, break their lines and bring the gold home. Orc warbands hold the meadows. Clear them out." },
    { title: 'CHAPTER 2: MOUNTAIN PASS', text: 'The pass is narrow and cold, and the dead walk it. Skeleton patrols guard every turn of the road. Keep the column moving and watch for falling rocks.' },
    { title: 'CHAPTER 3: ROLLING HILLS', text: 'The hill villages have been burned out, and demons now hold the farms. The elders ask you to drive them off before the harvest is lost.' },
    { title: 'CHAPTER 4: STORMY PLAINS', text: 'Storms sweep the open plains, and werewolves hunt under them. The Horde has left supply caches across the grass. Take what you can use.' },
    { title: 'CHAPTER 5: STONE SPIRES', text: "The Evil Wizard waits in his tower with the kingdom's gold. His strongest servants stand between you and the gate. End this here." },
    { title: 'THE END?', text: 'The gold is home and the kingdom is safe for now. Out in the dark, the Horde is already gathering again. (Endless mode awaits.)' },
  ],
  them: [
    { title: 'CHAPTER 1: DUSK PEAKS', text: 'The humans have walled off the mountains and the rivers. The Warchief has seen enough. Go forth and break their walls, starting with the scout forts on the peaks.' },
    { title: 'CHAPTER 2: ROCKY PASS', text: 'Knights in heavy armour hold the pass. The skeletons march at the front, as they always do. Break the line and the road below is open.' },
    { title: 'CHAPTER 3: TALL FOREST', text: 'The Huntress and her rangers know every path in these woods. Bring torches and keep together. The forest is theirs only until you burn through it.' },
    { title: 'CHAPTER 4: MAGIC ROAD', text: 'The road to the capital is guarded by human magic. The Necromancer says the wards will break if you hit them hard enough. Hit them hard.' },
    { title: 'CHAPTER 5: TWILIGHT RANGE', text: 'The human King waits in his castle behind his strongest walls. This is the last wall. Break it.' },
    { title: 'THE END?', text: 'The King has fled and his walls are rubble. The Horde feasts tonight. But the humans will come back, and they will build more walls. (Endless mode awaits.)' },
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
