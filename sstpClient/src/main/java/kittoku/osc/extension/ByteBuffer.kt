package kittoku.osc.extension

import java.nio.ByteBuffer


internal fun ByteBuffer.move(diff: Int) {
    position(position() + diff)
}

internal fun ByteBuffer.padZeroByte(size: Int) {
    repeat(size) { put(0) }
}

internal fun ByteBuffer.probeByte(diff: Int): Byte {
    return this.get(this.position() + diff)
}

internal fun ByteBuffer.probeShort(diff: Int): Short {
    return this.getShort(this.position() + diff)
}

internal val ByteBuffer.capacityAfterLimit: Int
    get() = this.capacity() - this.limit()

internal fun ByteBuffer.slide() {
    val pos = this.position()
    val remaining = this.remaining()
    if (remaining == 0) {
        this.position(0)
        this.limit(0)
        return
    }
    if (pos == 0) {
        this.limit(remaining)
        return
    }

    this.array().also {
        it.copyInto(it, 0, pos, this.limit())
    }

    this.position(0)
    this.limit(remaining)
}

internal fun ByteBuffer.compactIfNeeded(minTailCapacity: Int) {
    if (!this.hasRemaining()) {
        this.position(0)
        this.limit(0)
    } else if (this.position() > 0 && this.capacityAfterLimit < minTailCapacity) {
        this.slide()
    }
}
