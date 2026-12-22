package com.example.ui.screens

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoStories
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.game.AppScreen
import com.example.game.SaveData
import com.example.ui.components.ArcadeButton
import com.example.ui.theme.AmberPop
import com.example.ui.theme.CoralTrap
import com.example.ui.theme.CreamText
import com.example.ui.theme.GoldCrown
import com.example.ui.theme.HardShadow
import com.example.ui.theme.MintSafe
import com.example.ui.theme.MutedLilac
import com.example.ui.theme.SurfacePlum
import com.example.ui.theme.VoidPlum

@Composable
fun MainMenuScreen(
  saveData: SaveData,
  onStartOrContinue: () -> Unit,
  onNavigate: (AppScreen) -> Unit,
) {
  val inf = rememberInfiniteTransition(label = "menuAnim")
  val bobY by inf.animateFloat(
    initialValue = -5f,
    targetValue = 5f,
    animationSpec = infiniteRepeatable(tween(1500, easing = FastOutSlowInEasing), RepeatMode.Reverse),
    label = "bob",
  )
  val wiggle by inf.animateFloat(
    initialValue = -2.2f,
    targetValue = 2.2f,
    animationSpec = infiniteRepeatable(tween(2200, easing = FastOutSlowInEasing), RepeatMode.Reverse),
    label = "wiggle",
  )

  val hasProgress = saveData.completedLevels.isNotEmpty() || saveData.totalDeaths > 0

  Box(modifier = Modifier.fillMaxSize().background(VoidPlum)) {
    Image(
      painter = painterResource(R.drawable.img_menu_backdrop),
      contentDescription = stringResource(R.string.desc_menu_bg),
      contentScale = ContentScale.Crop,
      modifier = Modifier.fillMaxSize(),
    )
    Box(
      modifier = Modifier
        .fillMaxSize()
        .background(
          Brush.horizontalGradient(
            listOf(
              VoidPlum.copy(alpha = 0.78f),
              VoidPlum.copy(alpha = 0.62f),
              VoidPlum.copy(alpha = 0.86f),
            )
          )
        )
    )

    BoxWithConstraints(
      modifier = Modifier
        .fillMaxSize()
        .windowInsetsPadding(WindowInsets.safeDrawing)
        .padding(horizontal = 24.dp, vertical = 14.dp),
      contentAlignment = Alignment.Center,
    ) {
      val isLandscape = maxWidth > maxHeight

      if (isLandscape) {
        // Pro two-column landscape lobby (FFM / CODM style!)
        Row(
          modifier = Modifier.fillMaxSize().widthIn(max = 920.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(28.dp),
        ) {
          // Left hero branding column
          Column(
            modifier = Modifier.weight(1.05f),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
          ) {
            PipEmblem(bobY = bobY, wiggle = wiggle, sizeDp = 76)
            Spacer(Modifier.height(14.dp))
            Text(
              text = stringResource(R.string.game_title_line1),
              style = MaterialTheme.typography.displayLarge,
              color = CreamText,
              textAlign = TextAlign.Center,
            )
            Text(
              text = stringResource(R.string.game_title_line2),
              style = MaterialTheme.typography.displayLarge,
              color = AmberPop,
              textAlign = TextAlign.Center,
              modifier = Modifier.offset(y = (-4).dp),
            )
            Spacer(Modifier.height(6.dp))
            Text(
              text = stringResource(R.string.tagline),
              style = MaterialTheme.typography.bodyLarge,
              color = MutedLilac,
              textAlign = TextAlign.Center,
            )
          }

          // Right action panel column
          Column(
            modifier = Modifier.weight(0.95f).verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
          ) {
            StatsStrip(saveData)
            Spacer(Modifier.height(14.dp))
            ArcadeButton(
              text = if (hasProgress) "${stringResource(R.string.action_continue)}  •  LV ${saveData.lastPlayedLevel}" else stringResource(R.string.action_start),
              onClick = onStartOrContinue,
              containerColor = AmberPop,
              contentColor = VoidPlum,
              icon = Icons.Rounded.PlayArrow,
              tag = "start_game_button",
              modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            ArcadeButton(
              text = stringResource(R.string.action_worlds),
              onClick = { onNavigate(AppScreen.WORLD_SELECT) },
              containerColor = SurfacePlum,
              contentColor = CreamText,
              icon = Icons.Rounded.GridView,
              tag = "worlds_button",
              modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              ArcadeButton(
                text = "LOG (${saveData.seenTrollMessageIds.size})",
                onClick = { onNavigate(AppScreen.TROLL_LOG) },
                containerColor = SurfacePlum,
                contentColor = GoldCrown,
                icon = Icons.Rounded.AutoStories,
                tag = "troll_log_button",
                modifier = Modifier.weight(1f),
              )
              ArcadeButton(
                text = "SETUP",
                onClick = { onNavigate(AppScreen.SETTINGS) },
                containerColor = SurfacePlum,
                contentColor = CreamText,
                icon = Icons.Rounded.Settings,
                tag = "settings_button",
                modifier = Modifier.weight(1f),
              )
            }
            Spacer(Modifier.height(10.dp))
            ArcadeButton(
              text = stringResource(R.string.action_credits),
              onClick = { onNavigate(AppScreen.CREDITS) },
              containerColor = Color(0xFF211B2E),
              contentColor = MutedLilac,
              icon = Icons.Rounded.Info,
              tag = "credits_button",
              modifier = Modifier.fillMaxWidth(),
            )
          }
        }
      } else {
        // Fallback stacked portrait layout (e.g. narrow split-screen windows)
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .widthIn(max = 520.dp),
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.Center,
        ) {
          PipEmblem(bobY = bobY, wiggle = wiggle, sizeDp = 84)
          Spacer(Modifier.height(18.dp))
          Text(
            text = stringResource(R.string.game_title_line1),
            style = MaterialTheme.typography.displayLarge,
            color = CreamText,
            textAlign = TextAlign.Center,
          )
          Text(
            text = stringResource(R.string.game_title_line2),
            style = MaterialTheme.typography.displayLarge,
            color = AmberPop,
            textAlign = TextAlign.Center,
          )
          Spacer(Modifier.height(8.dp))
          Text(stringResource(R.string.tagline), style = MaterialTheme.typography.bodyLarge, color = MutedLilac, textAlign = TextAlign.Center)
          Spacer(Modifier.height(18.dp))
          StatsStrip(saveData)
          Spacer(Modifier.height(20.dp))
          ArcadeButton(
            text = if (hasProgress) "${stringResource(R.string.action_continue)}  •  LV ${saveData.lastPlayedLevel}" else stringResource(R.string.action_start),
            onClick = onStartOrContinue,
            containerColor = AmberPop,
            contentColor = VoidPlum,
            icon = Icons.Rounded.PlayArrow,
            tag = "start_game_button",
            modifier = Modifier.fillMaxWidth(),
          )
          Spacer(Modifier.height(10.dp))
          ArcadeButton(
            text = stringResource(R.string.action_worlds),
            onClick = { onNavigate(AppScreen.WORLD_SELECT) },
            containerColor = SurfacePlum,
            contentColor = CreamText,
            icon = Icons.Rounded.GridView,
            tag = "worlds_button",
            modifier = Modifier.fillMaxWidth(),
          )
        }
      }
    }
  }
}

@Composable
private fun PipEmblem(bobY: Float, wiggle: Float, sizeDp: Int) {
  Box(
    modifier = Modifier
      .offset(y = bobY.dp)
      .rotate(wiggle)
      .size(sizeDp.dp)
      .clip(RoundedCornerShape(20.dp))
      .background(AmberPop)
      .border(3.dp, HardShadow, RoundedCornerShape(20.dp)),
    contentAlignment = Alignment.Center,
  ) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
      Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        EyeDot()
        EyeDot()
      }
      Spacer(Modifier.height(8.dp))
      Box(
        modifier = Modifier
          .size(width = 22.dp, height = 5.dp)
          .clip(RoundedCornerShape(3.dp))
          .background(HardShadow)
      )
    }
  }
}

@Composable
private fun StatsStrip(saveData: SaveData) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(14.dp))
      .background(SurfacePlum.copy(alpha = 0.88f))
      .border(1.5.dp, Color(0xFF4B3F66), RoundedCornerShape(14.dp))
      .padding(vertical = 10.dp, horizontal = 10.dp),
    horizontalArrangement = Arrangement.SpaceEvenly,
  ) {
    MenuStat("LEVEL", "${saveData.completedLevels.size}/100", MintSafe)
    MenuStat("DEATHS", "${saveData.totalDeaths}", CoralTrap)
    MenuStat("BOSSES", "${saveData.bossesDefeated.size}/10", GoldCrown)
  }
}

@Composable
private fun EyeDot() {
  Box(
    modifier = Modifier
      .size(18.dp)
      .clip(RoundedCornerShape(9.dp))
      .background(CreamText)
      .border(2.dp, HardShadow, RoundedCornerShape(9.dp)),
    contentAlignment = Alignment.CenterEnd,
  ) {
    Box(
      modifier = Modifier
        .padding(end = 3.dp)
        .size(7.dp)
        .clip(RoundedCornerShape(4.dp))
        .background(HardShadow)
    )
  }
}

@Composable
private fun MenuStat(label: String, value: String, color: Color) {
  Column(horizontalAlignment = Alignment.CenterHorizontally) {
    Text(value, style = MaterialTheme.typography.headlineMedium, color = color)
    Text(label, style = MaterialTheme.typography.labelSmall, color = MutedLilac)
  }
}
