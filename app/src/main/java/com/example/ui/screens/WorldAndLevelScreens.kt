package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.game.LevelRegistry
import com.example.game.LevelWorlds
import com.example.game.SaveData
import com.example.ui.components.ArcadeCard
import com.example.ui.theme.CoralTrap
import com.example.ui.theme.CreamText
import com.example.ui.theme.DeepPlum
import com.example.ui.theme.GoldCrown
import com.example.ui.theme.HardShadow
import com.example.ui.theme.MintSafe
import com.example.ui.theme.MutedLilac
import com.example.ui.theme.SurfacePlum
import com.example.ui.theme.VoidPlum

@Composable
fun WorldSelectScreen(
  saveData: SaveData,
  onSelectWorld: (Int) -> Unit,
  onBack: () -> Unit,
) {
  BackHandler(onBack = onBack)
  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(VoidPlum)
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    ScreenTopBar(title = "10 WORLDS", subtitle = "100 LEVELS  •  10 BOSSES", onBack = onBack)

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      items(LevelWorlds.all, key = { it.id }) { world ->
        val unlocked = saveData.settings.unlockAllLevels || saveData.unlockedLevel >= world.startLevel
        val completedCount = (world.startLevel..world.endLevel).count { it in saveData.completedLevels }
        val worldDeaths = (world.startLevel..world.endLevel).sumOf { saveData.deathsPerLevel[it] ?: 0 }
        val bossBeat = world.id in saveData.bossesDefeated

        ArcadeCard(
          containerColor = if (unlocked) world.palette.bgTop else Color(0xFF1A1722),
          borderColor = if (unlocked) world.palette.accent.copy(alpha = 0.7f) else Color(0xFF332D42),
          modifier = Modifier
            .fillMaxWidth()
            .alpha(if (unlocked) 1f else 0.65f)
            .testTag("world_card_${world.id}")
            .clickable(enabled = unlocked) { onSelectWorld(world.id) },
        ) {
          Column(modifier = Modifier.padding(16.dp)) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                Box(
                  modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (unlocked) world.palette.accent else Color(0xFF3A344B)),
                  contentAlignment = Alignment.Center,
                ) {
                  if (unlocked) {
                    Text("${world.id}", style = MaterialTheme.typography.headlineMedium, color = VoidPlum)
                  } else {
                    Icon(Icons.Rounded.Lock, contentDescription = "Locked", tint = MutedLilac, modifier = Modifier.size(20.dp))
                  }
                }
                Spacer(Modifier.width(12.dp))
                Column {
                  Text(
                    text = world.name,
                    style = MaterialTheme.typography.titleMedium,
                    color = CreamText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                  )
                  Text(
                    text = world.subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MutedLilac,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                  )
                }
              }
              if (bossBeat) {
                Icon(Icons.Rounded.Star, contentDescription = "Boss defeated", tint = GoldCrown, modifier = Modifier.size(24.dp))
              }
            }

            Spacer(Modifier.height(12.dp))
            LinearProgressIndicator(
              progress = { completedCount / 10f },
              color = world.palette.accent,
              trackColor = VoidPlum.copy(alpha = 0.7f),
              modifier = Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(4.dp)),
            )
            Spacer(Modifier.height(8.dp))
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
            ) {
              Text("LV ${world.startLevel}-${world.endLevel}  •  $completedCount/10", style = MaterialTheme.typography.labelSmall, color = CreamText.copy(alpha = 0.85f))
              Text("BOSS: ${world.bossName}", style = MaterialTheme.typography.labelSmall, color = world.palette.accent)
            }
            if (worldDeaths > 0) {
              Spacer(Modifier.height(2.dp))
              Text("$worldDeaths deaths in this world", style = MaterialTheme.typography.labelSmall, color = CoralTrap)
            }
          }
        }
      }
    }
  }
}

@Composable
fun LevelSelectScreen(
  worldId: Int,
  saveData: SaveData,
  onSelectLevel: (Int) -> Unit,
  onBack: () -> Unit,
) {
  BackHandler(onBack = onBack)
  val world = LevelWorlds.forId(worldId)
  val levels = (world.startLevel..world.endLevel).map { LevelRegistry.getLevel(it) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(world.palette.bgBottom)
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    ScreenTopBar(
      title = "WORLD ${world.id}",
      subtitle = world.name,
      accent = world.palette.accent,
      onBack = onBack,
    )

    LazyVerticalGrid(
      columns = GridCells.Adaptive(minSize = 152.dp),
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      horizontalArrangement = Arrangement.spacedBy(12.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      items(levels, key = { it.number }) { level ->
        val unlocked = saveData.settings.unlockAllLevels || level.number <= saveData.unlockedLevel
        val completed = level.number in saveData.completedLevels
        val deaths = saveData.deathsPerLevel[level.number] ?: 0
        val isBoss = level.number == world.endLevel

        val cardBg = when {
          isBoss && unlocked -> Color(0xFF3E1922)
          completed -> world.palette.bgTop
          unlocked -> SurfacePlum
          else -> Color(0xFF17141F)
        }
        val border = when {
          isBoss && unlocked -> CoralTrap
          completed -> MintSafe
          unlocked -> world.palette.accent.copy(alpha = 0.7f)
          else -> Color(0xFF322C42)
        }

        Box(
          modifier = Modifier
            .aspectRatio(1.25f)
            .clip(RoundedCornerShape(16.dp))
            .background(cardBg)
            .border(2.dp, border, RoundedCornerShape(16.dp))
            .alpha(if (unlocked) 1f else 0.55f)
            .testTag("level_tile_${level.number}")
            .clickable(enabled = unlocked) { onSelectLevel(level.number) }
            .padding(12.dp),
        ) {
          Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Text(
                text = if (isBoss) "BOSS" else "#${level.number}",
                style = MaterialTheme.typography.headlineMedium,
                color = if (isBoss) GoldCrown else world.palette.accent,
              )
              when {
                !unlocked -> Icon(Icons.Rounded.Lock, contentDescription = "Locked", tint = MutedLilac, modifier = Modifier.size(18.dp))
                completed -> Icon(Icons.Rounded.CheckCircle, contentDescription = "Cleared", tint = MintSafe, modifier = Modifier.size(20.dp))
              }
            }
            Column {
              Text(
                text = level.title.removePrefix("BOSS ${world.id}: "),
                style = MaterialTheme.typography.titleMedium,
                color = CreamText,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
              )
              Text(
                text = if (deaths > 0) "$deaths deaths" else if (isBoss) "Boss Battle" else "Untested",
                style = MaterialTheme.typography.labelSmall,
                color = if (deaths > 0) CoralTrap else MutedLilac,
              )
            }
          }
        }
      }
    }
  }
}

@Composable
fun ScreenTopBar(
  title: String,
  subtitle: String? = null,
  accent: Color = MaterialTheme.colorScheme.primary,
  onBack: () -> Unit,
) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .background(DeepPlum)
      .border(1.dp, HardShadow)
      .padding(horizontal = 8.dp, vertical = 10.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    IconButton(onClick = onBack, modifier = Modifier.testTag("back_button")) {
      Icon(
        imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
        contentDescription = stringResource(R.string.action_back),
        tint = CreamText,
      )
    }
    Spacer(Modifier.width(4.dp))
    Column(modifier = Modifier.weight(1f)) {
      Text(title, style = MaterialTheme.typography.headlineMedium, color = accent, maxLines = 1, overflow = TextOverflow.Ellipsis)
      if (subtitle != null) {
        Text(subtitle, style = MaterialTheme.typography.labelSmall, color = MutedLilac, maxLines = 1, overflow = TextOverflow.Ellipsis)
      }
    }
  }
}
