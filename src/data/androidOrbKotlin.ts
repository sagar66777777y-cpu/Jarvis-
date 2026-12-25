export const FIBONACCI_ORB_KT = `package com.jarvis.assistant.ui.orb

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Runtime voice states controlling orb motion, pulse, and dot displacement.
 */
enum class OrbState {
    IDLE,
    LISTENING,
    THINKING,
    SPEAKING,
}

private data class UnitPoint(
    val x: Float,
    val y: Float,
    val z: Float,
    val phase: Float,
)

private class ProjectedDot(
    var screenX: Float = 0f,
    var screenY: Float = 0f,
    var depth: Float = 0f,
    var radiusPx: Float = 0f,
    var frontWeight: Float = 0f,
)

private val FrontDotColor = Color(0xFFFFFFFF)
private val RimDotColor = Color(0xFF808080)
private const val GOLDEN_ANGLE = 2.3999632f // PI * (3 - sqrt(5))

/**
 * Pure monochrome Jetpack Compose Canvas 3D Fibonacci dot-sphere orb.
 * Zero gradients, zero glow, zero colors, zero per-frame allocations.
 *
 * @param state Current assistant voice state.
 * @param amplitude Normalized audio RMS level in 0f..1f (mic level or playback loudness).
 * @param modifier Layout modifier (defaults to square canvas sizing by caller).
 * @param dotCount Number of points placed across the Fibonacci lattice.
 */
@Composable
fun FibonacciOrb(
    state: OrbState,
    amplitude: Float = 0f,
    modifier: Modifier = Modifier,
    dotCount: Int = 220,
    minDotFraction: Float = 0.0055f,
    maxDotFraction: Float = 0.0175f,
) {
    val safeDotCount = dotCount.coerceIn(48, 600)
    val safeAmplitude = amplitude.coerceIn(0f, 1f)

    // Precompute unit sphere lattice and reusable projection buffer once per dotCount.
    val lattice = remember(safeDotCount) { buildFibonacciLattice(safeDotCount) }
    val buffer = remember(safeDotCount) { Array(safeDotCount) { ProjectedDot() } }

    // Smooth state-driven motion targets using critically damped springs.
    val targetRotationSpeed = when (state) {
        OrbState.IDLE -> 0.22f
        OrbState.LISTENING -> 0.42f
        OrbState.THINKING -> 1.15f
        OrbState.SPEAKING -> 0.58f
    }
    val targetScale = when (state) {
        OrbState.IDLE -> 0.90f
        OrbState.LISTENING -> 0.95f
        OrbState.THINKING -> 0.88f
        OrbState.SPEAKING -> 0.98f
    }
    val targetWaveStrength = when (state) {
        OrbState.IDLE -> 0.015f
        OrbState.LISTENING -> 0.045f
        OrbState.THINKING -> 0.095f
        OrbState.SPEAKING -> 0.065f
    }

    val rotationSpeed by animateFloatAsState(
        targetValue = targetRotationSpeed,
        animationSpec = spring(stiffness = Spring.StiffnessVeryLow),
        label = "orbRotationSpeed",
    )
    val baseScale by animateFloatAsState(
        targetValue = targetScale,
        animationSpec = spring(dampingRatio = 0.82f, stiffness = Spring.StiffnessLow),
        label = "orbBaseScale",
    )
    val waveStrength by animateFloatAsState(
        targetValue = targetWaveStrength,
        animationSpec = spring(stiffness = Spring.StiffnessLow),
        label = "orbWaveStrength",
    )
    val smoothAmplitude by animateFloatAsState(
        targetValue = safeAmplitude,
        animationSpec = spring(dampingRatio = 0.65f, stiffness = Spring.StiffnessMediumLow),
        label = "orbSmoothAmplitude",
    )

    // Frame clock driving continuous rotation and harmonic breathing.
    var yawRad by remember { mutableFloatStateOf(0f) }
    var elapsedSec by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(Unit) {
        var lastNanos = 0L
        while (true) {
            withFrameNanos { nowNanos ->
                val dt = if (lastNanos == 0L) 0f else ((nowNanos - lastNanos) / 1_000_000_000f).coerceAtMost(0.05f)
                lastNanos = nowNanos
                elapsedSec += dt
                yawRad = (yawRad + rotationSpeed * dt) % (2f * PI.toFloat())
            }
        }
    }

    Canvas(modifier = modifier) {
        val centerX = size.width * 0.5f
        val centerY = size.height * 0.5f
        val canvasMin = min(size.width, size.height)
        val sphereRadius = canvasMin * 0.42f * baseScale

        val breathe = when (state) {
            OrbState.IDLE -> 1f + sin(elapsedSec * 1.4f) * 0.025f
            OrbState.LISTENING -> 1f + sin(elapsedSec * 3.1f) * 0.03f + smoothAmplitude * 0.14f
            OrbState.THINKING -> 1f + sin(elapsedSec * 4.8f) * 0.035f
            OrbState.SPEAKING -> 1f + sin(elapsedSec * 3.6f) * 0.025f + smoothAmplitude * 0.18f
        }

        val pitchRad = when (state) {
            OrbState.THINKING -> 0.34f + sin(elapsedSec * 1.6f) * 0.22f
            OrbState.SPEAKING -> 0.20f + sin(elapsedSec * 1.1f) * 0.09f
            OrbState.LISTENING -> 0.16f + sin(elapsedSec * 0.9f) * 0.06f
            OrbState.IDLE -> 0.24f + sin(elapsedSec * 0.5f) * 0.05f
        }

        val cosY = cos(yawRad)
        val sinY = sin(yawRad)
        val cosP = cos(pitchRad)
        val sinP = sin(pitchRad)

        val minDotPx = canvasMin * minDotFraction
        val maxDotPx = canvasMin * maxDotFraction
        val fov = 2.65f

        for (i in 0 until safeDotCount) {
            val p = lattice[i]
            val dot = buffer[i]

            // Radial harmonic displacement shaped by the active state + live audio amplitude.
            val wave = when (state) {
                OrbState.IDLE ->
                    sin(p.phase * 10f + elapsedSec * 1.2f) * waveStrength
                OrbState.LISTENING ->
                    sin(p.y * 6f - elapsedSec * 5.2f) * (waveStrength + smoothAmplitude * 0.12f)
                OrbState.THINKING ->
                    sin(p.phase * 18f - elapsedSec * 6.5f) * cos(p.x * 4f + elapsedSec * 2.4f) * waveStrength
                OrbState.SPEAKING ->
                    (sin(p.y * 8f + elapsedSec * 7.2f) * 0.5f + cos(p.z * 6f - elapsedSec * 5.1f) * 0.5f) *
                        (waveStrength + smoothAmplitude * 0.19f)
            }

            val radial = breathe + wave
            val px = p.x * radial
            val py = p.y * radial
            val pz = p.z * radial

            // Rotate around Y (yaw) then X (pitch).
            val x1 = px * cosY + pz * sinY
            val z1 = -px * sinY + pz * cosY
            val y2 = py * cosP - z1 * sinP
            val z2 = py * sinP + z1 * cosP

            val perspective = fov / (fov - z2 * 0.65f)
            val depth01 = ((z2 + 1.2f) / 2.4f).coerceIn(0f, 1f)

            dot.screenX = centerX + x1 * sphereRadius * perspective
            dot.screenY = centerY + y2 * sphereRadius * perspective
            dot.depth = z2
            dot.frontWeight = depth01
            dot.radiusPx = minDotPx + (maxDotPx - minDotPx) * depth01.pow(1.4f)
        }

        // Painter's algorithm sort: draw farthest dots first so foreground dots occlude cleanly.
        buffer.sortBy { it.depth }

        for (i in 0 until safeDotCount) {
            val dot = buffer[i]
            val fill = lerp(RimDotColor, FrontDotColor, (dot.frontWeight * 1.15f - 0.15f).coerceIn(0f, 1f))
            val alpha = (0.28f + 0.72f * dot.frontWeight).coerceIn(0f, 1f)

            drawCircle(
                color = fill,
                radius = dot.radiusPx,
                center = Offset(dot.screenX, dot.screenY),
                alpha = alpha,
            )
        }
    }
}

private fun buildFibonacciLattice(count: Int): Array<UnitPoint> {
    val step = if (count <= 1) 1f else (count - 1).toFloat()
    return Array(count) { i ->
        val t = i / step
        val y = 1f - t * 2f
        val ring = sqrt((1f - y * y).coerceAtLeast(0f))
        val theta = GOLDEN_ANGLE * i
        UnitPoint(
            x = cos(theta) * ring,
            y = y,
            z = sin(theta) * ring,
            phase = t,
        )
    }
}

@Preview(showBackground = true, backgroundColor = 0xFF000000)
@Composable
private fun FibonacciOrbIdlePreview() {
    FibonacciOrb(state = OrbState.IDLE, modifier = Modifier.size(240.dp))
}

@Preview(showBackground = true, backgroundColor = 0xFF000000)
@Composable
private fun FibonacciOrbSpeakingPreview() {
    FibonacciOrb(state = OrbState.SPEAKING, amplitude = 0.65f, modifier = Modifier.size(240.dp))
}
`;
