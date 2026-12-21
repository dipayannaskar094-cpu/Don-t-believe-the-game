package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.Crossfade
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.game.AppScreen
import com.example.game.GameViewModel
import com.example.ui.screens.CreditsScreen
import com.example.ui.screens.GameplayScreen
import com.example.ui.screens.LevelSelectScreen
import com.example.ui.screens.MainMenuScreen
import com.example.ui.screens.SettingsScreen
import com.example.ui.screens.TrollLogScreen
import com.example.ui.screens.WorldSelectScreen
import com.example.ui.theme.DontTrustGameTheme

class MainActivity : ComponentActivity() {
  private val viewModel: GameViewModel by viewModels()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    val insetsController = WindowCompat.getInsetsController(window, window.decorView)
    insetsController.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    setContent {
      DontTrustGameTheme {
        val uiState by viewModel.uiState.collectAsStateWithLifecycle()

        LaunchedEffect(uiState.screen) {
          if (uiState.screen == AppScreen.GAMEPLAY) {
            insetsController.hide(WindowInsetsCompat.Type.systemBars())
          } else {
            insetsController.show(WindowInsetsCompat.Type.systemBars())
          }
        }

        Crossfade(targetState = uiState.screen, label = "screenNav") { screen ->
          when (screen) {
            AppScreen.MENU -> MainMenuScreen(
              saveData = uiState.saveData,
              onStartOrContinue = { viewModel.continueGame() },
              onNavigate = { viewModel.navigateTo(it) },
            )
            AppScreen.WORLD_SELECT -> WorldSelectScreen(
              saveData = uiState.saveData,
              onSelectWorld = { viewModel.openWorldLevels(it) },
              onBack = { viewModel.navigateTo(AppScreen.MENU) },
            )
            AppScreen.LEVEL_SELECT -> LevelSelectScreen(
              worldId = uiState.selectedWorldId,
              saveData = uiState.saveData,
              onSelectLevel = { viewModel.startLevel(it) },
              onBack = { viewModel.navigateTo(AppScreen.WORLD_SELECT) },
            )
            AppScreen.GAMEPLAY -> GameplayScreen(
              uiState = uiState,
              viewModel = viewModel,
              onExitToMenu = { viewModel.navigateTo(AppScreen.MENU) },
              onOpenLevels = { viewModel.navigateTo(AppScreen.LEVEL_SELECT) },
            )
            AppScreen.TROLL_LOG -> TrollLogScreen(
              saveData = uiState.saveData,
              onBack = { viewModel.navigateTo(AppScreen.MENU) },
            )
            AppScreen.SETTINGS -> SettingsScreen(
              saveData = uiState.saveData,
              showResetConfirm = uiState.showResetConfirm,
              onUpdate = { viewModel.updateSettings(it) },
              onRequestReset = { viewModel.requestResetConfirm(it) },
              onConfirmReset = { viewModel.confirmResetProgress() },
              onBack = { viewModel.navigateTo(AppScreen.MENU) },
            )
            AppScreen.CREDITS -> CreditsScreen(
              onBack = { viewModel.navigateTo(AppScreen.MENU) },
            )
          }
        }
      }
    }
  }
}
