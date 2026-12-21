package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val GameColorScheme = darkColorScheme(
  primary = AmberPop,
  onPrimary = VoidPlum,
  primaryContainer = Color(0xFF4A2C10),
  onPrimaryContainer = AmberGlow,
  secondary = MintSafe,
  onSecondary = VoidPlum,
  secondaryContainer = Color(0xFF103D31),
  onSecondaryContainer = MintSafe,
  tertiary = CoralTrap,
  onTertiary = VoidPlum,
  background = VoidPlum,
  onBackground = CreamText,
  surface = DeepPlum,
  onSurface = CreamText,
  surfaceVariant = SurfacePlum,
  onSurfaceVariant = MutedLilac,
  surfaceContainerHigh = SurfacePlumElevated,
  outline = Color(0xFF4B3F66),
  error = CoralTrap,
  onError = VoidPlum,
)

private val GameShapes = Shapes(
  small = RoundedCornerShape(8.dp),
  medium = RoundedCornerShape(12.dp),
  large = RoundedCornerShape(16.dp),
  extraLarge = RoundedCornerShape(22.dp),
)

@Composable
fun DontTrustGameTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = GameColorScheme,
    typography = AppTypography,
    shapes = GameShapes,
    content = content,
  )
}
