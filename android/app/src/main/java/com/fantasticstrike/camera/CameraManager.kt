package com.fantasticstrike.camera

import android.content.Context
import android.util.Size
import androidx.camera.core.CameraSelector
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.fantasticstrike.model.DetectedMarker
import com.fantasticstrike.vision.MlKitQrMarkerDetector
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/**
 * CameraX rear-camera Preview + throttled offline ML Kit QR marker analyzer.
 *
 * Privacy guarantee:
 * - Frames are processed strictly in local memory.
 * - ZERO frames, images, or videos are saved to disk or uploaded to any server.
 */
class CameraManager(
    private val context: Context,
    private val mlKitDetector: MlKitQrMarkerDetector = MlKitQrMarkerDetector(),
    private val minAnalysisIntervalMs: Long = 55L, // ~15-18 Hz smooth real-time tracking
    private val onMarkerUpdate: (DetectedMarker?) -> Unit,
    private val onAnalysisFps: (Int) -> Unit,
    private val onError: (String) -> Unit
) {
    private var cameraProvider: ProcessCameraProvider? = null
    private val analysisExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private val running = AtomicBoolean(false)
    private val analyzing = AtomicBoolean(false)
    private var previewRef: PreviewView? = null

    private var lastAnalysisMs = 0L
    private var fpsCount = 0
    private var fpsWindowStart = 0L

    fun start(lifecycleOwner: LifecycleOwner, previewView: PreviewView) {
        previewRef = previewView
        if (running.getAndSet(true)) return

        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            try {
                val provider = future.get()
                cameraProvider = provider
                provider.unbindAll()

                val preview = Preview.Builder()
                    .build()
                    .also { it.surfaceProvider = previewView.surfaceProvider }

                val resolutionSelector = ResolutionSelector.Builder()
                    .setResolutionStrategy(
                        ResolutionStrategy(
                            Size(1280, 720),
                            ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
                        )
                    )
                    .build()

                val analysis = ImageAnalysis.Builder()
                    .setResolutionSelector(resolutionSelector)
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .build()

                analysis.setAnalyzer(analysisExecutor) { imageProxy ->
                    analyzeFrame(imageProxy)
                }

                val camera = provider.bindToLifecycle(
                    lifecycleOwner,
                    CameraSelector.DEFAULT_BACK_CAMERA,
                    preview,
                    analysis
                )

                // Continuous center auto-focus for crisp marker reads
                try {
                    val centerPoint = previewView.meteringPointFactory.createPoint(0.5f, 0.5f)
                    val action = FocusMeteringAction.Builder(centerPoint)
                        .setAutoCancelDuration(3, TimeUnit.SECONDS)
                        .build()
                    camera.cameraControl.startFocusAndMetering(action)
                } catch (_: Exception) {
                }
            } catch (e: Exception) {
                running.set(false)
                onError(e.message ?: "Failed to start rear camera.")
            }
        }, ContextCompat.getMainExecutor(context))
    }

    private fun analyzeFrame(imageProxy: ImageProxy) {
        val now = System.currentTimeMillis()
        if (now - lastAnalysisMs < minAnalysisIntervalMs || analyzing.getAndSet(true)) {
            imageProxy.close()
            return
        }
        lastAnalysisMs = now

        if (fpsWindowStart == 0L) fpsWindowStart = now
        fpsCount += 1
        if (now - fpsWindowStart >= 1000L) {
            onAnalysisFps(fpsCount)
            fpsCount = 0
            fpsWindowStart = now
        }

        val pv = previewRef
        mlKitDetector.detectAsync(
            imageProxy = imageProxy,
            viewWidth = pv?.width ?: 0,
            viewHeight = pv?.height ?: 0,
            timestampMs = now,
            onResult = { detected -> onMarkerUpdate(detected) },
            onComplete = {
                analyzing.set(false)
                imageProxy.close()
            }
        )
    }

    fun stop() {
        running.set(false)
        analyzing.set(false)
        try {
            cameraProvider?.unbindAll()
        } catch (_: Exception) {
        }
    }

    fun release() {
        stop()
        mlKitDetector.close()
        analysisExecutor.shutdownNow()
    }
}
