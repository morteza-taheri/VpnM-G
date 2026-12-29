package kittoku.osc

import kittoku.osc.extension.capacityAfterLimit
import kittoku.osc.extension.compactIfNeeded
import kittoku.osc.extension.slide
import kittoku.osc.io.incoming.EchoTimer
import kittoku.osc.service.TrafficAccumulator
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

class SstpPerformanceTest {

    @Test
    fun trafficAccumulatorBatchesAndThrottlesPublishes() {
        val acc = TrafficAccumulator(statsIntervalMs = 1_000L)

        // First packet publishes immediately.
        val first = acc.record(inDeltaBytes = 100L, outDeltaBytes = 50L, nowMs = 10_000L)
        assertNotNull(first)
        assertEquals(100L, first!!.snapshot.inBytes)
        assertEquals(50L, first.snapshot.outBytes)
        assertEquals(100L, first.persistInDelta)
        assertEquals(50L, first.persistOutDelta)

        // Packets within the same 1s window accumulate without triggering persistence.
        assertNull(acc.record(inDeltaBytes = 1_200L, outDeltaBytes = 300L, nowMs = 10_200L))
        assertNull(acc.record(inDeltaBytes = 800L, outDeltaBytes = 200L, nowMs = 10_999L))

        // After 1s, a single publish reports the combined delta.
        val second = acc.record(inDeltaBytes = 500L, outDeltaBytes = 100L, nowMs = 11_000L)
        assertNotNull(second)
        assertEquals(2_600L, second!!.snapshot.inBytes)
        assertEquals(650L, second.snapshot.outBytes)
        assertEquals(2_500L, second.snapshot.diffInBytes)
        assertEquals(600L, second.snapshot.diffOutBytes)
        assertEquals(1_000L, second.snapshot.intervalMs)
        assertEquals(2_500L, second.persistInDelta)
        assertEquals(600L, second.persistOutDelta)

        // Pending deltas after last publish are drained on teardown.
        assertNull(acc.record(inDeltaBytes = 400L, outDeltaBytes = 150L, nowMs = 11_100L))
        assertEquals(400L to 150L, acc.drainPendingPersist())
        assertEquals(0L to 0L, acc.drainPendingPersist())
    }

    @Test
    fun trafficAccumulatorDiscardPreventsStalePersistAfterClear() {
        val acc = TrafficAccumulator(statsIntervalMs = 1_000L)
        assertNotNull(acc.record(inDeltaBytes = 500L, outDeltaBytes = 0L, nowMs = 1_000L))
        assertNull(acc.record(inDeltaBytes = 900L, outDeltaBytes = 300L, nowMs = 1_200L))

        acc.discardPendingPersist()
        assertEquals(0L to 0L, acc.drainPendingPersist())

        val flushedOnReset = acc.reset()
        assertEquals(0L to 0L, flushedOnReset)
    }

    @Test
    fun trafficAccumulatorIsThreadSafeUnderConcurrentRxTx() {
        val acc = TrafficAccumulator(statsIntervalMs = 60_000L)
        val threads = 4
        val iterations = 10_000
        val pool = Executors.newFixedThreadPool(threads)
        val latch = CountDownLatch(threads)

        // Seed initial publish.
        val seed = acc.record(inDeltaBytes = 10L, outDeltaBytes = 20L, nowMs = 0L)
        assertNotNull(seed)

        repeat(threads) { idx ->
            pool.execute {
                try {
                    for (i in 0 until iterations) {
                        if (idx % 2 == 0) {
                            acc.record(inDeltaBytes = 100L, outDeltaBytes = 0L, nowMs = 1_000L)
                        } else {
                            acc.record(inDeltaBytes = 0L, outDeltaBytes = 50L, nowMs = 1_000L)
                        }
                    }
                } finally {
                    latch.countDown()
                }
            }
        }
        latch.await()
        pool.shutdown()

        val (pendingIn, pendingOut) = acc.drainPendingPersist()
        val finalPublish = acc.record(inDeltaBytes = 1L, outDeltaBytes = 1L, nowMs = 70_000L)
        assertNotNull(finalPublish)
        assertEquals(10L + 2L * iterations * 100L + 1L, finalPublish!!.snapshot.inBytes)
        assertEquals(20L + 2L * iterations * 50L + 1L, finalPublish.snapshot.outBytes)
        assertEquals(2L * iterations * 100L, pendingIn + finalPublish.persistInDelta - 1L)
        assertEquals(2L * iterations * 50L, pendingOut + finalPublish.persistOutDelta - 1L)
    }

    @Test
    fun compactIfNeededSkipsSlideWhenTailCapacityIsSufficient() {
        val buf = ByteBuffer.allocate(32)
        buf.put(byteArrayOf(1, 2, 3, 4, 5, 6))
        buf.flip()
        buf.get()
        buf.get() // position = 2, limit = 6, remaining = 4, capacityAfterLimit = 26

        buf.compactIfNeeded(minTailCapacity = 16)
        assertEquals(2, buf.position())
        assertEquals(6, buf.limit())
        assertEquals(26, buf.capacityAfterLimit)

        // When required tail exceeds remaining space, it slides down to index 0.
        buf.compactIfNeeded(minTailCapacity = 28)
        assertEquals(0, buf.position())
        assertEquals(4, buf.limit())
        val out = ByteArray(4)
        buf.get(out)
        assertArrayEquals(byteArrayOf(3, 4, 5, 6), out)
    }

    @Test
    fun slideAndCompactResetEmptyBufferToZero() {
        val buf = ByteBuffer.allocate(16)
        buf.position(10)
        buf.limit(10)
        buf.slide()
        assertEquals(0, buf.position())
        assertEquals(0, buf.limit())

        buf.limit(12)
        buf.position(12)
        buf.compactIfNeeded(minTailCapacity = 1)
        assertEquals(0, buf.position())
        assertEquals(0, buf.limit())
    }

    @Test
    fun echoTimerUsesProvidedMonotonicTime() = runBlocking {
        var now = 1_000L
        val echoes = AtomicInteger(0)
        val timer = EchoTimer(
            interval = 20_000L,
            nowProvider = { now },
        ) {
            echoes.incrementAndGet()
        }

        timer.tick(now)
        now = 20_500L
        assertTrue(timer.checkAlive(now))
        assertEquals(0, echoes.get())

        now = 21_500L
        assertTrue(timer.checkAlive(now))
        assertEquals(1, echoes.get())

        // Reply received resets wait state.
        timer.tick(25_000L)
        now = 44_000L
        assertTrue(timer.checkAlive(now))
        assertEquals(1, echoes.get())

        // Missed echo expires after another interval.
        now = 46_000L
        assertTrue(timer.checkAlive(now))
        assertEquals(2, echoes.get())

        now = 67_000L
        assertFalse(timer.checkAlive(now))
    }
}
