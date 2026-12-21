package com.example.game

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

class SaveRepository(context: Context) {
  private val prefs = context.getSharedPreferences("dont_trust_game_save", Context.MODE_PRIVATE)

  fun load(): SaveData {
    val raw = prefs.getString("save_json", null) ?: return SaveData()
    return try {
      val obj = JSONObject(raw)
      val completed = mutableSetOf<Int>()
      obj.optJSONArray("completedLevels")?.let { arr ->
        for (i in 0 until arr.length()) completed.add(arr.optInt(i))
      }
      val bosses = mutableSetOf<Int>()
      obj.optJSONArray("bossesDefeated")?.let { arr ->
        for (i in 0 until arr.length()) bosses.add(arr.optInt(i))
      }
      val seenMsgs = mutableSetOf<String>()
      obj.optJSONArray("seenTrollMessageIds")?.let { arr ->
        for (i in 0 until arr.length()) seenMsgs.add(arr.optString(i))
      }
      val rareMsgs = mutableSetOf<String>()
      obj.optJSONArray("rareMessagesFound")?.let { arr ->
        for (i in 0 until arr.length()) rareMsgs.add(arr.optString(i))
      }
      val deathsMap = mutableMapOf<Int, Int>()
      obj.optJSONObject("deathsPerLevel")?.let { m ->
        m.keys().forEach { k -> k.toIntOrNull()?.let { deathsMap[it] = m.optInt(k) } }
      }
      val bestMap = mutableMapOf<Int, Int>()
      obj.optJSONObject("bestDeathsPerLevel")?.let { m ->
        m.keys().forEach { k -> k.toIntOrNull()?.let { bestMap[it] = m.optInt(k) } }
      }
      val apObj = obj.optJSONObject("adaptiveProfile")
      val adaptive = if (apObj != null) {
        AdaptiveProfile(
          totalJumps = apObj.optInt("totalJumps", 0),
          totalWaitSeconds = apObj.optDouble("totalWaitSeconds", 0.0).toFloat(),
          totalRunSeconds = apObj.optDouble("totalRunSeconds", 0.0).toFloat(),
          rushDeaths = apObj.optInt("rushDeaths", 0),
          hesitationDeaths = apObj.optInt("hesitationDeaths", 0),
          jumpDeaths = apObj.optInt("jumpDeaths", 0),
          adaptationEnabled = apObj.optBoolean("adaptationEnabled", true),
        )
      } else AdaptiveProfile()
      val stObj = obj.optJSONObject("settings")
      val settings = if (stObj != null) {
        SettingsData(
          sfxEnabled = stObj.optBoolean("sfxEnabled", true),
          musicEnabled = stObj.optBoolean("musicEnabled", true),
          hapticsEnabled = stObj.optBoolean("hapticsEnabled", true),
          adaptiveTrollEnabled = stObj.optBoolean("adaptiveTrollEnabled", true),
          largeControls = stObj.optBoolean("largeControls", false),
          unlockAllLevels = stObj.optBoolean("unlockAllLevels", false),
        )
      } else SettingsData()

      SaveData(
        unlockedLevel = obj.optInt("unlockedLevel", 1).coerceIn(1, 100),
        lastPlayedLevel = obj.optInt("lastPlayedLevel", 1).coerceIn(1, 100),
        completedLevels = completed,
        deathsPerLevel = deathsMap,
        bestDeathsPerLevel = bestMap,
        bossesDefeated = bosses,
        seenTrollMessageIds = seenMsgs,
        rareMessagesFound = rareMsgs,
        totalDeaths = obj.optInt("totalDeaths", 0),
        adaptiveProfile = adaptive,
        settings = settings,
      )
    } catch (_: Throwable) {
      SaveData()
    }
  }

  fun save(data: SaveData) {
    val obj = JSONObject().apply {
      put("unlockedLevel", data.unlockedLevel)
      put("lastPlayedLevel", data.lastPlayedLevel)
      put("totalDeaths", data.totalDeaths)
      put("completedLevels", JSONArray(data.completedLevels.toList()))
      put("bossesDefeated", JSONArray(data.bossesDefeated.toList()))
      put("seenTrollMessageIds", JSONArray(data.seenTrollMessageIds.toList()))
      put("rareMessagesFound", JSONArray(data.rareMessagesFound.toList()))
      put("deathsPerLevel", JSONObject().apply {
        data.deathsPerLevel.forEach { (k, v) -> put(k.toString(), v) }
      })
      put("bestDeathsPerLevel", JSONObject().apply {
        data.bestDeathsPerLevel.forEach { (k, v) -> put(k.toString(), v) }
      })
      put("adaptiveProfile", JSONObject().apply {
        put("totalJumps", data.adaptiveProfile.totalJumps)
        put("totalWaitSeconds", data.adaptiveProfile.totalWaitSeconds.toDouble())
        put("totalRunSeconds", data.adaptiveProfile.totalRunSeconds.toDouble())
        put("rushDeaths", data.adaptiveProfile.rushDeaths)
        put("hesitationDeaths", data.adaptiveProfile.hesitationDeaths)
        put("jumpDeaths", data.adaptiveProfile.jumpDeaths)
        put("adaptationEnabled", data.adaptiveProfile.adaptationEnabled)
      })
      put("settings", JSONObject().apply {
        put("sfxEnabled", data.settings.sfxEnabled)
        put("musicEnabled", data.settings.musicEnabled)
        put("hapticsEnabled", data.settings.hapticsEnabled)
        put("adaptiveTrollEnabled", data.settings.adaptiveTrollEnabled)
        put("largeControls", data.settings.largeControls)
        put("unlockAllLevels", data.settings.unlockAllLevels)
      })
    }
    prefs.edit().putString("save_json", obj.toString()).apply()
  }

  fun reset(): SaveData {
    val fresh = SaveData()
    prefs.edit().clear().apply()
    return fresh
  }
}
