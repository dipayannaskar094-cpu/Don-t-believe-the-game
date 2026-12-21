package com.example.game

import kotlin.random.Random

object TrollSystem {
  private val milestoneMessages = mapOf(
    1 to TrollMessage("m_1", "Oops! That wasn't supposed to happen!", "FIRST DEATH", animStyle = DeathAnimStyle.BONK_SPIN),
    2 to TrollMessage("m_2", "Are you sure you know how to play?", "DEATH #2", animStyle = DeathAnimStyle.FACEPALM_DROP),
    3 to TrollMessage("m_3", "Interesting strategy. Terrible result.", "DEATH #3", animStyle = DeathAnimStyle.BONK_SPIN),
    5 to TrollMessage("m_5", "Welcome back, professional loser!", "DEATH #5", animStyle = DeathAnimStyle.CONFETTI_SHAME),
    10 to TrollMessage("m_10", "Maybe the problem isn't the game.", "DEATH #10", animStyle = DeathAnimStyle.DRAMATIC_ZOOM),
    15 to TrollMessage("m_15", "I'm honestly running out of insults.", "DEATH #15", animStyle = DeathAnimStyle.GLITCH_SHATTER),
    20 to TrollMessage("m_20", "You and gravity need couples therapy.", "DEATH #20", animStyle = DeathAnimStyle.SPLAT_SQUISH),
    35 to TrollMessage("m_35", "Plot twist: you're my favorite player.", "DEATH #35", animStyle = DeathAnimStyle.CONFETTI_SHAME),
    50 to TrollMessage("m_50", "50 deaths?! Dedication level: LEGEND.", "DEATH #50", animStyle = DeathAnimStyle.DRAMATIC_ZOOM),
  )

  private val randomPool = listOf(
    TrollMessage("r_1", "That looked painful. Do it again!", "OOF", animStyle = DeathAnimStyle.BONK_SPIN),
    TrollMessage("r_2", "Pro tip: try not hitting the sharp part.", "TIP?", animStyle = DeathAnimStyle.FACEPALM_DROP),
    TrollMessage("r_3", "The floor sends its warmest regards.", "BETRAYED", animStyle = DeathAnimStyle.SPLAT_SQUISH),
    TrollMessage("r_4", "You pressed the wrong button. Probably.", "INPUT?", animStyle = DeathAnimStyle.BONK_SPIN),
    TrollMessage("r_5", "Almost! (Not really.)", "CLOSE", animStyle = DeathAnimStyle.CONFETTI_SHAME),
    TrollMessage("r_6", "I laughed. Respectfully.", "HAHA", animStyle = DeathAnimStyle.BONK_SPIN),
    TrollMessage("r_7", "Trust issues unlocked!", "TRUST -1", animStyle = DeathAnimStyle.GLITCH_SHATTER),
    TrollMessage("r_8", "The door says hi. From over there.", "PSYCHE", animStyle = DeathAnimStyle.CONFETTI_SHAME),
    TrollMessage("r_9", "Bold move jumping straight into chaos.", "BRAVE", animStyle = DeathAnimStyle.BONK_SPIN),
    TrollMessage("r_10", "Retry #something. Who's counting? Me.", "TRACKED", animStyle = DeathAnimStyle.DRAMATIC_ZOOM),
    TrollMessage("r_11", "Your cube just filed a complaint.", "BONK", animStyle = DeathAnimStyle.SPLAT_SQUISH),
    TrollMessage("r_12", "Speedrun category: Fastest Faceplant.", "WR PACE", animStyle = DeathAnimStyle.FACEPALM_DROP),
    TrollMessage("r_13", "Oh look, you discovered the trap!", "DISCOVERY", animStyle = DeathAnimStyle.CONFETTI_SHAME),
    TrollMessage("r_14", "10/10 landing. On your forehead.", "STYLE", animStyle = DeathAnimStyle.BONK_SPIN),
    TrollMessage("r_15", "Don't worry, the game is totally fair.*", "*LIE", animStyle = DeathAnimStyle.GLITCH_SHATTER),
  )

  private val rareSecrets = listOf(
    TrollMessage("s_1", "Wait... did you just see the game blink?", "RARE 1%", isRare = true, animStyle = DeathAnimStyle.GLITCH_SHATTER),
    TrollMessage("s_2", "SECRET: If you beat the game, I owe you nothing.", "RARE SECRET", isRare = true, animStyle = DeathAnimStyle.DRAMATIC_ZOOM),
    TrollMessage("s_3", "The developer tripped on this jump too.", "CONFESSION", isRare = true, animStyle = DeathAnimStyle.CONFETTI_SHAME),
    TrollMessage("s_4", "You unlocked the golden sticker of oops!", "RARE DROP", isRare = true, animStyle = DeathAnimStyle.CONFETTI_SHAME),
  )

  val allCatalog: List<TrollMessage> = milestoneMessages.values.toList() + randomPool + rareSecrets

  private var lastMessageId: String? = null

  fun pickMessage(levelDeaths: Int, totalDeaths: Int): TrollMessage {
    // Small 6% chance of a rare secret message after death 2
    if (totalDeaths >= 2 && Random.nextFloat() < 0.06f) {
      val rare = rareSecrets.random()
      lastMessageId = rare.id
      return rare
    }
    // Exact milestone match on level deaths or total deaths
    milestoneMessages[levelDeaths]?.let {
      lastMessageId = it.id
      return it
    }
    milestoneMessages[totalDeaths]?.let {
      lastMessageId = it.id
      return it
    }
    val candidates = randomPool.filter { it.id != lastMessageId }
    val picked = (if (candidates.isNotEmpty()) candidates else randomPool).random()
    lastMessageId = picked.id
    return picked
  }
}
