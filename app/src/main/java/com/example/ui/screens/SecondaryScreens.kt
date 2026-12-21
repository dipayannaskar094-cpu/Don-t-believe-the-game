package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.example.game.SaveData
import com.example.game.SettingsData
import com.example.game.TrollSystem
import com.example.ui.components.ArcadeButton
import com.example.ui.components.ArcadeCard
import com.example.ui.theme.AmberPop
import com.example.ui.theme.CoralTrap
import com.example.ui.theme.CreamText
import com.example.ui.theme.GoldCrown
import com.example.ui.theme.MintSafe
import com.example.ui.theme.MutedLilac
import com.example.ui.theme.SurfacePlum
import com.example.ui.theme.VoidPlum

@Composable
fun TrollLogScreen(saveData: SaveData, onBack: () -> Unit) {
  BackHandler(onBack = onBack)
  val catalog = TrollSystem.allCatalog
  val unlockedCount = catalog.count { it.id in saveData.seenTrollMessageIds }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(VoidPlum)
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    ScreenTopBar(
      title = "TROLL LOG",
      subtitle = "$unlockedCount / ${catalog.size} messages unlocked  •  ${saveData.rareMessagesFound.size} rare",
      accent = GoldCrown,
      onBack = onBack,
    )
    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      items(catalog, key = { it.id }) { msg ->
        val seen = msg.id in saveData.seenTrollMessageIds
        val border = when {
          seen && msg.isRare -> GoldCrown
          seen -> AmberPop.copy(alpha = 0.6f)
          else -> Color(0xFF312B42)
        }
        ArcadeCard(
          containerColor = if (seen && msg.isRare) Color(0xFF2B2212) else SurfacePlum,
          borderColor = border,
        ) {
          Column(modifier = Modifier.padding(14.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text(
                text = if (seen) msg.tag else "LOCKED",
                style = MaterialTheme.typography.labelMedium,
                color = if (seen && msg.isRare) GoldCrown else if (seen) CoralTrap else MutedLilac,
              )
              if (msg.isRare) {
                Text("RARE", style = MaterialTheme.typography.labelSmall, color = GoldCrown)
              }
            }
            Spacer(Modifier.height(6.dp))
            Text(
              text = if (seen) msg.text else "Keep failing to discover this roast...",
              style = MaterialTheme.typography.bodyLarge,
              color = if (seen) CreamText else MutedLilac,
            )
          }
        }
      }
    }
  }
}

@Composable
fun SettingsScreen(
  saveData: SaveData,
  showResetConfirm: Boolean,
  onUpdate: ((SettingsData) -> SettingsData) -> Unit,
  onRequestReset: (Boolean) -> Unit,
  onConfirmReset: () -> Unit,
  onBack: () -> Unit,
) {
  BackHandler(onBack = onBack)
  val s = saveData.settings

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(VoidPlum)
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    ScreenTopBar(title = "SETTINGS", subtitle = "Tune audio, controls & mischief", onBack = onBack)
    Column(
      modifier = Modifier
        .fillMaxSize()
        .verticalScroll(rememberScrollState())
        .padding(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      SettingToggle("Sound Effects", "Chiptune jumps, traps & bonks", s.sfxEnabled) { v -> onUpdate { it.copy(sfxEnabled = v) } }
      SettingToggle("Background Music", "Mischievous looping synth groove", s.musicEnabled) { v -> onUpdate { it.copy(musicEnabled = v) } }
      SettingToggle("Haptics", "Vibration on traps & fails", s.hapticsEnabled) { v -> onUpdate { it.copy(hapticsEnabled = v) } }
      SettingToggle("Adaptive Troll AI", "Game learns if you rush, wait, or hop", s.adaptiveTrollEnabled) { v -> onUpdate { it.copy(adaptiveTrollEnabled = v) } }
      SettingToggle("Large Touch Pads", "Extra-big buttons for easier jumps", s.largeControls) { v -> onUpdate { it.copy(largeControls = v) } }
      SettingToggle("Unlock All 100 Levels", "Skip progression & test any world/boss", s.unlockAllLevels) { v -> onUpdate { it.copy(unlockAllLevels = v) } }

      Spacer(Modifier.height(8.dp))
      ArcadeCard(containerColor = Color(0xFF1E192B), borderColor = MintSafe.copy(alpha = 0.5f)) {
        Column(modifier = Modifier.padding(16.dp)) {
          Text("ADAPTIVE PROFILE", style = MaterialTheme.typography.labelLarge, color = MintSafe)
          Spacer(Modifier.height(6.dp))
          Text("Dominant Habit: ${saveData.adaptiveProfile.dominantHabit}", style = MaterialTheme.typography.bodyLarge, color = CreamText)
          Text("Total Jumps Tracked: ${saveData.adaptiveProfile.totalJumps}", style = MaterialTheme.typography.bodyMedium, color = MutedLilac)
          Text("Game IQ: ${saveData.adaptiveProfile.gameIqPercent}%", style = MaterialTheme.typography.bodyMedium, color = GoldCrown)
        }
      }

      Spacer(Modifier.height(10.dp))
      ArcadeButton(
        text = "RESET ALL PROGRESS",
        onClick = { onRequestReset(true) },
        containerColor = CoralTrap,
        contentColor = VoidPlum,
        tag = "reset_progress_button",
        modifier = Modifier.fillMaxWidth(),
      )
    }
  }

  if (showResetConfirm) {
    AlertDialog(
      onDismissRequest = { onRequestReset(false) },
      title = { Text("Reset Progress?", style = MaterialTheme.typography.headlineMedium) },
      text = { Text("This clears all unlocked levels, death counts, and your Troll Log.", style = MaterialTheme.typography.bodyLarge) },
      confirmButton = {
        TextButton(onClick = onConfirmReset) {
          Text("RESET", color = CoralTrap)
        }
      },
      dismissButton = {
        TextButton(onClick = { onRequestReset(false) }) {
          Text("CANCEL", color = CreamText)
        }
      },
    )
  }
}

@Composable
private fun SettingToggle(
  title: String,
  subtitle: String,
  checked: Boolean,
  onCheckedChange: (Boolean) -> Unit,
) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(14.dp))
      .background(SurfacePlum)
      .border(1.5.dp, Color(0xFF43385C), RoundedCornerShape(14.dp))
      .padding(horizontal = 16.dp, vertical = 12.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Column(modifier = Modifier.weight(1f)) {
      Text(title, style = MaterialTheme.typography.titleMedium, color = CreamText)
      Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = MutedLilac)
    }
    Switch(
      checked = checked,
      onCheckedChange = onCheckedChange,
      colors = SwitchDefaults.colors(
        checkedThumbColor = VoidPlum,
        checkedTrackColor = AmberPop,
      ),
    )
  }
}

@Composable
fun CreditsScreen(onBack: () -> Unit) {
  BackHandler(onBack = onBack)
  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(VoidPlum)
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    ScreenTopBar(title = "CREDITS", subtitle = "Don't Trust The Game", onBack = onBack)
    Column(
      modifier = Modifier.fillMaxSize().padding(24.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.Center,
    ) {
      ArcadeCard(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
          Text("DON'T TRUST", style = MaterialTheme.typography.displayMedium, color = CreamText)
          Text("THE GAME", style = MaterialTheme.typography.displayMedium, color = AmberPop)
          Spacer(Modifier.height(14.dp))
          Text("A mischievous 2D troll platformer built for Android with Kotlin & Jetpack Compose.", style = MaterialTheme.typography.bodyLarge, color = MutedLilac)
          Spacer(Modifier.height(16.dp))
          Box(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .background(VoidPlum)
              .padding(14.dp)
          ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
              Text("• 10 Worlds, 100 Levels, 10 Bosses", style = MaterialTheme.typography.bodyMedium, color = CreamText)
              Text("• 15 Reusable Trap Mechanics", style = MaterialTheme.typography.bodyMedium, color = CreamText)
              Text("• Death Troll & Adaptive Behavior System", style = MaterialTheme.typography.bodyMedium, color = CreamText)
              Text("• Procedural 8-bit Audio Synthesizer", style = MaterialTheme.typography.bodyMedium, color = CreamText)
              Text("• Auto-Save Local Persistence", style = MaterialTheme.typography.bodyMedium, color = CreamText)
            }
          }
          Spacer(Modifier.height(16.dp))
          Text("No players were harmed in making this game. (Emotionally, maybe.)", style = MaterialTheme.typography.labelSmall, color = GoldCrown)
        }
      }
    }
  }
}
