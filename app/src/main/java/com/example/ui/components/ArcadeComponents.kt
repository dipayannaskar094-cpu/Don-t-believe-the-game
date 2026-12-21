package com.example.ui.components

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.ui.theme.HardShadow
import com.example.ui.theme.VoidPlum

@Composable
fun ArcadeButton(
  text: String,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  containerColor: Color = MaterialTheme.colorScheme.primary,
  contentColor: Color = VoidPlum,
  icon: ImageVector? = null,
  tag: String = text.lowercase().replace(" ", "_"),
) {
  val interactionSource = remember { MutableInteractionSource() }
  val pressed by interactionSource.collectIsPressedAsState()
  val shadowOffset by animateDpAsState(if (pressed) 1.dp else 4.dp, label = "btnShadow")
  val pressOffset by animateDpAsState(if (pressed) 3.dp else 0.dp, label = "btnPress")
  val shape = RoundedCornerShape(14.dp)

  Box(modifier = modifier.heightIn(min = 52.dp)) {
    // Hard comic arcade shadow
    Box(
      modifier = Modifier
        .matchParentSize()
        .offset(x = 0.dp, y = shadowOffset)
        .clip(shape)
        .background(HardShadow)
    )
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .offset(y = pressOffset)
        .clip(shape)
        .background(containerColor)
        .border(2.5.dp, HardShadow, shape)
        .testTag(tag)
        .clickable(
          interactionSource = interactionSource,
          indication = null,
          onClick = onClick,
        )
        .padding(horizontal = 18.dp, vertical = 14.dp),
      horizontalArrangement = Arrangement.Center,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      if (icon != null) {
        Icon(
          imageVector = icon,
          contentDescription = null,
          tint = contentColor,
          modifier = Modifier.size(20.dp),
        )
        Spacer(Modifier.width(8.dp))
      }
      Text(
        text = text,
        color = contentColor,
        style = MaterialTheme.typography.labelLarge,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

@Composable
fun ArcadeCard(
  modifier: Modifier = Modifier,
  containerColor: Color = MaterialTheme.colorScheme.surface,
  borderColor: Color = MaterialTheme.colorScheme.outline,
  content: @Composable () -> Unit,
) {
  val shape = RoundedCornerShape(16.dp)
  Box(modifier = modifier) {
    Box(
      modifier = Modifier
        .matchParentSize()
        .offset(x = 0.dp, y = 4.dp)
        .clip(shape)
        .background(HardShadow)
    )
    Box(
      modifier = Modifier
        .fillMaxWidth()
        .clip(shape)
        .background(containerColor)
        .border(2.dp, borderColor, shape)
    ) {
      content()
    }
  }
}
