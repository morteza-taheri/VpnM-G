package kittoku.osc.service

import java.util.concurrent.atomic.AtomicLong

/**
 * Lock-free traffic counter used on the SSTP RX/TX data-plane threads.
 *
 * The hot path only performs atomic additions and a volatile timestamp check;
 * snapshot creation and disk persistence run at most once per [statsIntervalMs]
 * under a lightweight publish lock (or explicitly on teardown via
 * [drainPendingPersist]).
 */
internal class TrafficAccumulator(
    private val statsIntervalMs: Long = 1000L,
) {
    private val totalInBytes = AtomicLong(0L)
    private val totalOutBytes = AtomicLong(0L)
    private val pendingPersistInBytes = AtomicLong(0L)
    private val pendingPersistOutBytes = AtomicLong(0L)

    @Volatile
    private var lastPublishedAtMs: Long = 0L

    @Volatile
    private var hasPublishedSnapshot: Boolean = false

    private val publishLock = Any()
    private var lastPublishedInBytes: Long = 0L
    private var lastPublishedOutBytes: Long = 0L

    internal data class PublishResult(
        val snapshot: SstpTrafficSnapshot,
        val persistInDelta: Long,
        val persistOutDelta: Long,
    )

    internal fun record(
        inDeltaBytes: Long,
        outDeltaBytes: Long,
        nowMs: Long,
    ): PublishResult? {
        if (inDeltaBytes <= 0L && outDeltaBytes <= 0L) return null

        if (inDeltaBytes > 0L) {
            totalInBytes.addAndGet(inDeltaBytes)
            pendingPersistInBytes.addAndGet(inDeltaBytes)
        }
        if (outDeltaBytes > 0L) {
            totalOutBytes.addAndGet(outDeltaBytes)
            pendingPersistOutBytes.addAndGet(outDeltaBytes)
        }

        val last = lastPublishedAtMs
        if (hasPublishedSnapshot && nowMs - last < statsIntervalMs) {
            return null
        }

        return synchronized(publishLock) {
            val recheckedLast = lastPublishedAtMs
            if (hasPublishedSnapshot && nowMs - recheckedLast < statsIntervalMs) {
                return@synchronized null
            }

            val baselineMs = if (!hasPublishedSnapshot) nowMs else recheckedLast
            val interval = (nowMs - baselineMs).coerceAtLeast(1L)
            val currentIn = totalInBytes.get()
            val currentOut = totalOutBytes.get()
            val snapshot = SstpTrafficSnapshot(
                inBytes = currentIn,
                outBytes = currentOut,
                diffInBytes = (currentIn - lastPublishedInBytes).coerceAtLeast(0L),
                diffOutBytes = (currentOut - lastPublishedOutBytes).coerceAtLeast(0L),
                intervalMs = interval,
                timestampMs = nowMs,
            )

            lastPublishedInBytes = currentIn
            lastPublishedOutBytes = currentOut
            lastPublishedAtMs = nowMs
            hasPublishedSnapshot = true

            PublishResult(
                snapshot = snapshot,
                persistInDelta = pendingPersistInBytes.getAndSet(0L),
                persistOutDelta = pendingPersistOutBytes.getAndSet(0L),
            )
        }
    }

    internal fun drainPendingPersist(): Pair<Long, Long> {
        val inDelta = pendingPersistInBytes.getAndSet(0L)
        val outDelta = pendingPersistOutBytes.getAndSet(0L)
        return inDelta to outDelta
    }

    internal fun discardPendingPersist() {
        pendingPersistInBytes.set(0L)
        pendingPersistOutBytes.set(0L)
    }

    internal fun reset(): Pair<Long, Long> {
        return synchronized(publishLock) {
            val flushed = drainPendingPersist()
            totalInBytes.set(0L)
            totalOutBytes.set(0L)
            lastPublishedInBytes = 0L
            lastPublishedOutBytes = 0L
            lastPublishedAtMs = 0L
            hasPublishedSnapshot = false
            flushed
        }
    }
}
