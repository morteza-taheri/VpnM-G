package kittoku.osc.io

import kittoku.osc.ControlMessage
import kittoku.osc.Result
import kittoku.osc.SharedBridge
import kittoku.osc.Where
import kittoku.osc.unit.ppp.PPP_HDLC_HEADER
import kittoku.osc.unit.ppp.PPP_PROTOCOL_IP
import kittoku.osc.unit.ppp.PPP_PROTOCOL_IPv6
import kittoku.osc.unit.sstp.SSTP_PACKET_TYPE_DATA
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.nio.ByteBuffer


private const val PREFIX_SIZE = 8

private const val IPv4_VERSION_HEADER: Int = (0x4).shl(4 + 3 * Byte.SIZE_BITS)
private const val IPv6_VERSION_HEADER: Int = (0x6).shl(4 + 3 * Byte.SIZE_BITS)
private const val IP_VERSION_MASK: Int = (0xF).shl(4 + 3 * Byte.SIZE_BITS)

private const val OUTGOING_BATCH_BYTES = 64 * 1024
private const val OUTGOING_BUFFER_POOL_SIZE = 64

internal class OutgoingManager(private val bridge: SharedBridge) {
    private var jobMain: Job? = null
    private var jobRetrieve: Job? = null

    private val mainBuffer = ByteBuffer.allocate(
        maxOf(bridge.sslTerminal!!.getApplicationBufferSize(), OUTGOING_BATCH_BYTES),
    )
    private val freeChannel = Channel<ByteBuffer>(OUTGOING_BUFFER_POOL_SIZE)
    private val readyChannel = Channel<ByteBuffer>(OUTGOING_BUFFER_POOL_SIZE)

    init {
        repeat(OUTGOING_BUFFER_POOL_SIZE) {
            freeChannel.trySend(ByteBuffer.allocate(bridge.PPP_MTU))
        }
    }

    internal fun launchJobMain() {
        jobMain = bridge.service.scope.launch(bridge.handler) {
            launchJobRetrieve()

            val minCapacity = PREFIX_SIZE + bridge.PPP_MTU

            while (isActive) {
                mainBuffer.clear()
                var batchOutBytes = 0L

                val first = readyChannel.receive()
                val firstLoaded = try {
                    load(first)
                } finally {
                    freeChannel.trySend(first)
                }
                if (firstLoaded < 0) continue
                batchOutBytes += firstLoaded

                while (isActive && mainBuffer.remaining() >= minCapacity) {
                    val next = readyChannel.tryReceive().getOrNull() ?: break
                    val nextLoaded = try {
                        load(next)
                    } finally {
                        freeChannel.trySend(next)
                    }
                    if (nextLoaded > 0) {
                        batchOutBytes += nextLoaded
                    }
                }

                if (batchOutBytes > 0L) {
                    bridge.service.recordTraffic(outDeltaBytes = batchOutBytes)
                }
                mainBuffer.flip()
                bridge.sslTerminal!!.send(mainBuffer)
            }
        }
    }

    private fun launchJobRetrieve() {
        jobRetrieve = bridge.service.scope.launch(bridge.handler) {
            while (isActive) {
                val buffer = freeChannel.receive()
                val readSize = bridge.ipTerminal!!.readPacket(buffer)
                if (readSize < 0) {
                    freeChannel.trySend(buffer)
                    break
                }
                if (readSize == 0) {
                    freeChannel.trySend(buffer)
                    continue
                }
                readyChannel.send(buffer)
            }
        }
    }

    private suspend fun load(packet: ByteBuffer): Int { // payload size if loaded, or -1 if skipped
        val payloadSize = packet.remaining()
        if (payloadSize < 4) return -1
        val header = packet.getInt(0)
        val protocol = when (header and IP_VERSION_MASK) {
            IPv4_VERSION_HEADER -> {
                if (!bridge.PPP_IPv4_ENABLED) return -1

                PPP_PROTOCOL_IP
            }

            IPv6_VERSION_HEADER -> {
                if (!bridge.PPP_IPv6_ENABLED) return -1

                PPP_PROTOCOL_IPv6
            }

            else -> {
                bridge.controlMailbox.send(ControlMessage(Where.OUTGOING, Result.ERR_UNKNOWN_TYPE))

                return -1
            }
        }

        mainBuffer.putShort(SSTP_PACKET_TYPE_DATA)
        mainBuffer.putShort((payloadSize + PREFIX_SIZE).toShort())
        mainBuffer.putShort(PPP_HDLC_HEADER)
        mainBuffer.putShort(protocol)
        mainBuffer.put(packet)

        return payloadSize
    }

    internal fun cancel() {
        jobMain?.cancel()
        jobRetrieve?.cancel()
        readyChannel.close()
        freeChannel.close()
    }
}
