(function (root) {
  'use strict';

  const HANDCRAFTED_HINTS = {
    1: 'Stop before the middle gap! The smooth floor under "JUST WALK →" collapses. Jump right over it to the exit.',
    2: 'Pop-up spikes ambush you on both platforms. Inch forward or jump early over the middle of each ledge.',
    3: 'Ignore the "REST HERE" sign — those ledges crumble and vanish fast. Keep moving and hop over the spike on the end platform.',
    4: 'Jump over the sliding spike, stay off the second step (it falls!), and watch out for the pop-up spike before the door.',
    5: 'Hit the real checkpoint flag first. The "SAFE" green block drops! Jump onto the high ledge above it, then dodge the patrolling spike.',
    6: 'Ceiling spikes drop right after you pass under them. Dash under, watch the cyclic platform, and jump over both floor spikes.',
    7: 'The bridges shift and fall quickly. Keep jumping without stopping and watch for the surprise spike on the final ledge.',
    8: 'Ride the moving elevator up, grab the real checkpoint on the middle ledge, jump the spike, and skip the fake bridge right before the goal.',
    9: 'Sprint across the falling and blinking platforms. Two spikes ambush you at the end — one pops up, one slides toward you.',
    10: 'BOSS (THE FLOOR): Keep jumping! The floor blocks collapse one by one. Use the falling ledges above to reach the right platform, and dodge the last pop-up spike.',
    11: 'TRAP DOOR! Ignore the right door under "REAL EXIT ↑" — it is a fake spike door! Walk to the center and jump onto the floating platform to enter the REAL door up top.',
    12: 'The exit door runs away twice when you get close. Chase it onto the upper middle platform, then catch it back at the start spot when it runs out of tricks.',
    13: 'Left door laughs, middle door teleports you back. Jump across to the far-right upper platform — that third door is real!',
    14: 'Ignore "DEFINITELY ME" on the far right (fake spike door!). The REAL door sits right at the front of the final ledge — jump the falling platform and enter immediately.',
    15: 'Don’t walk into the glowing cyan portal at the edge — it sends you back to start! Jump over it to reach the high-right REAL door.',
    16: 'Two floor spikes slide back and forth. Use the moving and blinking upper platforms to glide safely across to the exit.',
    17: 'That checkpoint flag on the middle ledge is fake ("NOPE"). Clear the jump, dodge the surprise spike on the right ledge, and reach the door.',
    18: 'The exit runs to the upper middle platform once you approach. Jump across the falling and disappearing ledges to catch it!',
    19: 'All three upper doors are decoys (teleport, spike, laugh). Stay low, hop over the sliding spikes, and enter the bottom-right REAL door.',
    20: 'BOSS (THE DOOR): The decoy on the left laughs at you. Chase the glowing boss door as it teleports between spots — once it stops running, touch it to win!',
  };

  const WORLD_HINTS = {
    3: 'Invisible ledges shimmer faintly when you get close. Hop carefully in small arcs and watch for stealth spikes on the solid ledges.',
    4: 'Run through the purple ⇅ strips to flip gravity safely between floor and ceiling. Wait for the spikes to clear before jumping.',
    5: 'Watch the green tiles when they flash and memorize their heights! The final tile gap hides a near-invisible spike.',
    6: 'Use the first flag (it is real!). Avoid the middle flag and the green "SAFE?" block — both troll you. Dodge the pop-up spike near the end.',
    7: 'Your pink clone copies your exact path after a short delay. Never backtrack or linger — use the high ledges to keep moving forward.',
    8: 'The spiked wall pushes you from the left! Sprint across the tilting, shifting, and moving platforms without pausing.',
    9: 'Combine every trick: leap off the fake ledge, time the blinking/memory tile, skip the laughing fake door, find the invisible ledge, and jump the last spike.',
    10: 'Once you pass the "← IS →" sign, LEFT and RIGHT are swapped! Stay calm, reverse your thumb/keys, jump the falling ledge and spikes, and enter the door.',
  };

  const BOSS_EXTRA_HINTS = {
    30: 'Stay steady on the invisible bridges and wait for hidden spikes to glint before jumping.',
    40: 'Gravity flips on a timer — stay centered between floor and ceiling so you land safely after each flip.',
    50: 'Memorize the flashing heights fast! Once the tiles fade, trust your jump rhythm.',
    60: 'Trust only the first checkpoint flag and skip the "SAFE?" block completely.',
    70: 'Your clone hunts your exact trail. Keep flowing left-to-right across upper platforms.',
    80: 'Earthquakes shake your timing — focus on landing cleanly ahead of the closing wall.',
    90: 'Skip the laughing decoy door and chase the runaway exit until it stops dodging.',
    100: 'FINAL BOSS: Controls flip back and forth during the glitch pulses! Watch the "CONTROLS FLIPPED!" banner and push steadily right.',
  };

  const HintsSystem = {
    HINT_COST: 1,
    STARTER_COINS: 10,
    AD_REWARD_COINS: 5,

    getHint(levelNumber) {
      const safe = Math.max(1, Math.min(100, Math.floor(levelNumber)));
      if (HANDCRAFTED_HINTS[safe]) return HANDCRAFTED_HINTS[safe];
      if (BOSS_EXTRA_HINTS[safe]) return BOSS_EXTRA_HINTS[safe];
      const worldId = Math.floor((safe - 1) / 10) + 1;
      return WORLD_HINTS[worldId] || 'Watch closely — the obvious path is usually a trap!';
    },
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = HintsSystem;
  }
  root.DTTG = root.DTTG || {};
  root.DTTG.HintsSystem = HintsSystem;
})(typeof window !== 'undefined' ? window : globalThis);
