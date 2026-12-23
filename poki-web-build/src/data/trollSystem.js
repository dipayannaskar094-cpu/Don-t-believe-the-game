(function (root) {
  'use strict';

  const milestoneMessages = {
    1: { id: 'm_1', text: "Oops! That wasn't supposed to happen!", tag: 'FIRST DEATH', isRare: false, animStyle: 'BONK_SPIN' },
    2: { id: 'm_2', text: 'Are you sure you know how to play?', tag: 'DEATH #2', isRare: false, animStyle: 'FACEPALM_DROP' },
    3: { id: 'm_3', text: 'Is your keyboard broken or is it just you?', tag: 'KEYBOARD?', isRare: false, animStyle: 'BONK_SPIN' },
    5: { id: 'm_5', text: 'Bro... go PLAY LUDO! Roll a six instead.', tag: 'PLAY LUDO!', isRare: false, animStyle: 'CONFETTI_SHAME' },
    10: { id: 'm_10', text: "Maybe the problem isn't the game.", tag: 'DEATH #10', isRare: false, animStyle: 'DRAMATIC_ZOOM' },
    15: { id: 'm_15', text: "I'm honestly running out of insults.", tag: 'DEATH #15', isRare: false, animStyle: 'GLITCH_SHATTER' },
    20: { id: 'm_20', text: 'You and gravity need couples therapy.', tag: 'DEATH #20', isRare: false, animStyle: 'SPLAT_SQUISH' },
    35: { id: 'm_35', text: "Plot twist: you're my favorite victim.", tag: 'DEATH #35', isRare: false, animStyle: 'CONFETTI_SHAME' },
    50: { id: 'm_50', text: '50 deaths?! Dedication level: LEGEND.', tag: 'DEATH #50', isRare: false, animStyle: 'DRAMATIC_ZOOM' },
  };

  // Hilarious challenge achievements shown when players keep dying on a level or overall
  const memeAchievements = [
    { id: 'ach_l3', scope: 'level', threshold: 3, title: 'KEYBOARD BROKEN?', sub: "Blaming the keyboard won't save you!" },
    { id: 'ach_l5', scope: 'level', threshold: 5, title: 'PLAY LUDO!', sub: 'Seriously bro, maybe roll dice instead?' },
    { id: 'ach_l8', scope: 'level', threshold: 8, title: 'SKILL ISSUE PRO MAX', sub: 'Your free trial of jumping has expired.' },
    { id: 'ach_l12', scope: 'level', threshold: 12, title: 'CALL YOUR FRIEND', sub: 'Hand over the screen. Just once.' },
    { id: 'ach_l16', scope: 'level', threshold: 16, title: 'TRY SNAKE 3310', sub: 'Simpler times. Zero fake doors.' },
    { id: 'ach_t20', scope: 'total', threshold: 20, title: "GRAVITY'S FAVORITE", sub: 'The floor hugs you way too often.' },
    { id: 'ach_t30', scope: 'total', threshold: 30, title: 'NO MERCY VICTIM', sub: 'Prove me wrong. Beat the next level!' },
    { id: 'ach_t50', scope: 'total', threshold: 50, title: 'CERTIFIED LEGEND', sub: 'Still fighting? Respect. Now stop dying!' },
    { id: 'ach_t100', scope: 'total', threshold: 100, title: 'IMMORTAL NOOB', sub: '100 oopsies! Frame this moment.' },
  ];

  const randomPool = [
    { id: 'r_1', text: 'That looked painful. Do it again!', tag: 'OOF', isRare: false, animStyle: 'BONK_SPIN' },
    { id: 'r_2', text: 'Pro tip: try not hitting the sharp part.', tag: 'TIP?', isRare: false, animStyle: 'FACEPALM_DROP' },
    { id: 'r_3', text: 'The floor sends its warmest regards.', tag: 'BETRAYED', isRare: false, animStyle: 'SPLAT_SQUISH' },
    { id: 'r_4', text: 'You pressed the wrong button. Probably.', tag: 'INPUT?', isRare: false, animStyle: 'BONK_SPIN' },
    { id: 'r_5', text: 'Almost! (Not really.)', tag: 'CLOSE', isRare: false, animStyle: 'CONFETTI_SHAME' },
    { id: 'r_6', text: 'I laughed. Respectfully.', tag: 'HAHA', isRare: false, animStyle: 'BONK_SPIN' },
    { id: 'r_7', text: 'Trust issues unlocked!', tag: 'TRUST -1', isRare: false, animStyle: 'GLITCH_SHATTER' },
    { id: 'r_8', text: 'The door says hi. From over there.', tag: 'PSYCHE', isRare: false, animStyle: 'CONFETTI_SHAME' },
    { id: 'r_9', text: 'Bold move jumping straight into chaos.', tag: 'BRAVE', isRare: false, animStyle: 'BONK_SPIN' },
    { id: 'r_10', text: "Retry #something. Who's counting? Me.", tag: 'TRACKED', isRare: false, animStyle: 'DRAMATIC_ZOOM' },
    { id: 'r_11', text: 'Your cube just filed a complaint.', tag: 'BONK', isRare: false, animStyle: 'SPLAT_SQUISH' },
    { id: 'r_12', text: 'Speedrun category: Fastest Faceplant.', tag: 'WR PACE', isRare: false, animStyle: 'FACEPALM_DROP' },
    { id: 'r_13', text: 'Oh look, you discovered the trap!', tag: 'DISCOVERY', isRare: false, animStyle: 'CONFETTI_SHAME' },
    { id: 'r_14', text: '10/10 landing. On your forehead.', tag: 'STYLE', isRare: false, animStyle: 'BONK_SPIN' },
    { id: 'r_15', text: "Don't worry, the game is totally fair.*", tag: '*LIE', isRare: false, animStyle: 'GLITCH_SHATTER' },
    { id: 'r_16', text: 'PLAY LUDO! At least the dice are honest.', tag: 'MEME', isRare: false, animStyle: 'CONFETTI_SHAME' },
    { id: 'r_17', text: 'Lag? No bro, that was pure skill issue.', tag: 'SKILL ISSUE', isRare: false, animStyle: 'FACEPALM_DROP' },
    { id: 'r_18', text: 'Is your spacebar crying for help yet?', tag: 'KEYBOARD', isRare: false, animStyle: 'BONK_SPIN' },
    { id: 'r_19', text: '1000 IQ play... in reverse.', tag: 'BIG BRAIN', isRare: false, animStyle: 'GLITCH_SHATTER' },
    { id: 'r_20', text: 'Even a tutorial bot dodged that.', tag: 'BOT CHECK', isRare: false, animStyle: 'SPLAT_SQUISH' },
    { id: 'r_21', text: 'Retry button is officially your bestie.', tag: 'BESTIES', isRare: false, animStyle: 'DRAMATIC_ZOOM' },
    { id: 'r_22', text: 'That spike definitely knew your name.', tag: 'PERSONAL', isRare: false, animStyle: 'BONK_SPIN' },
    { id: 'r_23', text: 'Go drink water. Come back and still fall.', tag: 'HYDRATE', isRare: false, animStyle: 'CONFETTI_SHAME' },
    { id: 'r_24', text: 'Mom said stop losing to pixels.', tag: 'MOM SAYS', isRare: false, animStyle: 'FACEPALM_DROP' },
    { id: 'r_25', text: 'Uninstalling? Come on, beat me first!', tag: 'CHALLENGE', isRare: false, animStyle: 'DRAMATIC_ZOOM' },
  ];

  const rareSecrets = [
    { id: 's_1', text: 'Wait... did you just see the game blink?', tag: 'RARE 1%', isRare: true, animStyle: 'GLITCH_SHATTER' },
    { id: 's_2', text: 'SECRET: If you beat the game, I owe you nothing.', tag: 'RARE SECRET', isRare: true, animStyle: 'DRAMATIC_ZOOM' },
    { id: 's_3', text: 'The developer tripped on this jump too.', tag: 'CONFESSION', isRare: true, animStyle: 'CONFETTI_SHAME' },
    { id: 's_4', text: 'You unlocked the golden sticker of oops!', tag: 'RARE DROP', isRare: true, animStyle: 'CONFETTI_SHAME' },
  ];

  const allCatalog = Object.values(milestoneMessages).concat(randomPool, rareSecrets);

  let lastMessageId = null;

  const TrollSystem = {
    milestoneMessages,
    memeAchievements,
    randomPool,
    rareSecrets,
    allCatalog,

    pickMessage(levelDeaths, totalDeaths) {
      if (totalDeaths >= 2 && Math.random() < 0.06) {
        const rare = rareSecrets[Math.floor(Math.random() * rareSecrets.length)];
        lastMessageId = rare.id;
        return rare;
      }
      if (milestoneMessages[levelDeaths]) {
        const m = milestoneMessages[levelDeaths];
        lastMessageId = m.id;
        return m;
      }
      if (milestoneMessages[totalDeaths]) {
        const m = milestoneMessages[totalDeaths];
        lastMessageId = m.id;
        return m;
      }
      const candidates = randomPool.filter((item) => item.id !== lastMessageId);
      const pool = candidates.length > 0 ? candidates : randomPool;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      lastMessageId = picked.id;
      return picked;
    },

    pickAchievement(levelDeaths, totalDeaths) {
      const levelHit = memeAchievements.find(
        (a) => a.scope === 'level' && a.threshold === levelDeaths
      );
      if (levelHit) return levelHit;
      const totalHit = memeAchievements.find(
        (a) => a.scope === 'total' && a.threshold === totalDeaths
      );
      return totalHit || null;
    },
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TrollSystem;
  }
  root.DTTG = root.DTTG || {};
  root.DTTG.TrollSystem = TrollSystem;
})(typeof window !== 'undefined' ? window : globalThis);
