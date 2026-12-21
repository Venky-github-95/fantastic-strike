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
import com.fantasticstrike.model.DetectedPerson
import com.fantasticstrike.model.TrackingMode
import com.fantasticstrike.vision.MlKitPosePersonDetector
import com.fantasticstrike.vision.MlKitQrMarkerDetector
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Unified CameraX rear-camera manager supporting:
 * - Mode 1: Direct No-QR Person Lock (offline ML Kit Pose Detection)
 * - Mode 2: Strict QR Marker Mode (offline ML Kit Barhopper)
 * - Mode 3: Solo Drone Camera View (preview only — zero CV CPU overhead!)
 *
 * ZERO camera frames, images, or video are ever uploaded or stored.
 */
class CameraManager(
    private val context: Context,
    private val qrDetector: MlKitQrMarkerDetector = MlKitQrMarkerDetector(),
    private val poseDetector: MlKitPosePersonDetector = MlKitPosePersonDetector(),
    private val minAnalysisIntervalMs: Long = 60L,
    private val onMarkerUpdate: (DetectedMarker?) -> Unit,
    private val onPersonUpdate: (DetectedPerson?) -> Unit,
    private val onAnalysisFps: (Int) -> Unit,
    private val onError: (String) -> Unit
) {
    private var cameraProvider: ProcessCameraProvider? = null
    private val analysisExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private var running = AtomicBoolean(false)
    private val analyzing = AtomicBoolean(false)
    private var previewRef: PreviewView? = null
    private var boundPreviewView: PreviewView? = null

    @Volatile
    var cvEnabled: Boolean = true
    @Volatile
    var trackingMode: TrackingMode = TrackingMode.DIRECT_PERSON

    private var lastAnalysisMs = 0L
    private var fpsCount = 0
    private var fpsWindowStart = 0L

    fun start(lifecycleOwner: LifecycleOwner, previewView: PreviewView) {
        previewRef = previewView
        // FIX: Rebind whenever Compose swaps in a NEW PreviewView (e.g. MAIN_MENU -> SOLO DRONES -> MULTI)
        if (running.get() && boundPreviewView === previewView) return
        running.set(true)
        boundPreviewView = previewView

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

                // Continuous center auto-focus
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
        if (!cvEnabled) {
            imageProxy.close()
            return
        }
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
        val vW = pv?.width ?: 0
        val vH = pv?.height ?: 0

        if (trackingMode == TrackingMode.DIRECT_PERSON) {
            poseDetector.detectAsync(
                imageProxy = imageProxy,
                viewWidth = vW,
                viewHeight = vH,
                timestampMs = now,
                onResult = { person -> onPersonUpdate(person) },
                onComplete = {
                    analyzing.set(false)
                    imageProxy.close()
                }
            )
        } else {
            qrDetector.detectAsync(
                imageProxy = imageProxy,
                viewWidth = vW,
                viewHeight = vH,
                timestampMs = now,
                onResult = { marker -> onMarkerUpdate(marker) },
                onComplete = {
                    analyzing.set(false)
                    imageProxy.close()
                }
            )
        }
    }

    fun stop() {
        running.set(false)
        analyzing.set(false)
        boundPreviewView = null
        try {
            cameraProvider?.unbindAll()
        } catch (_: Exception) {
        }
    }

    fun release() {
        stop()
        qrDetector.close()
        poseDetector.close()
        analysisExecutor.shutdownNow()
    }
}
