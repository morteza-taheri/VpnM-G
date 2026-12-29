package kittoku.osc.io.incoming

internal class EchoTimer(
    private val interval: Long,
    private val nowProvider: () -> Long = { System.nanoTime() / 1_000_000L },
    private val echoFunction: suspend () -> Unit,
) {
    private var lastTicked = 0L
    private var deadline = 0L

    private var isEchoWaited = false

    private fun isOutOfTime(nowMs: Long): Boolean = nowMs - lastTicked > interval

    private fun isDead(nowMs: Long): Boolean = nowMs > deadline

    internal suspend fun checkAlive(nowMs: Long = nowProvider()): Boolean {
        if (isOutOfTime(nowMs)) {
            if (isEchoWaited) {
                if (isDead(nowMs)) {
                    return false
                }
            } else {
                echoFunction.invoke()
                isEchoWaited = true
                deadline = nowMs + interval
            }
        }

        return true
    }

    internal fun tick(nowMs: Long = nowProvider()) {
        lastTicked = nowMs
        isEchoWaited = false
    }
}
