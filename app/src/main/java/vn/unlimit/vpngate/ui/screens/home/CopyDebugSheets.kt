package vn.unlimit.vpngate.ui.screens.home

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.unlimit.vpngate.R
import vn.unlimit.vpngate.models.VPNGateConnection
import vn.unlimit.vpngate.repository.VpnServerRepository
import vn.unlimit.vpngate.ui.components.FilterBadgeButton
import vn.unlimit.vpngate.ui.components.FlagImage
import vn.unlimit.vpngate.ui.theme.ExtendedTheme
import vn.unlimit.vpngate.ui.theme.MonospaceStyle

/** Modern server actions bottom sheet with leading icons and crisp card grouping. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CopySheet(
    connection: VPNGateConnection,
    onCopyIp: () -> Unit,
    onCopyHostname: () -> Unit,
    onDebugInfo: () -> Unit,
    onDelete: () -> Unit,
    onExportClipboard: () -> Unit,
    onExportFile: () -> Unit,
    onDismiss: () -> Unit,
) {
    val app = LocalContext.current.applicationContext as vn.unlimit.vpngate.App
    val baseUrl = app.dataUtil?.baseUrl ?: "https://www.vpngate.net"
    val title = connection.hostName?.takeIf { it.isNotBlank() } ?: connection.ip.orEmpty()

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 680.dp)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                FlagImage(
                    url = "$baseUrl/images/flags/${connection.countryShort?.uppercase() ?: ""}.png",
                    countryCode = connection.countryShort,
                    modifier = Modifier.size(44.dp),
                    corner = 12.dp,
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(title, style = MaterialTheme.typography.titleLarge)
                    Text(
                        connection.ip.orEmpty(),
                        style = MonospaceStyle.copy(fontSize = 12.5.sp),
                        color = MaterialTheme.colorScheme.primary,
                    )
                    val country = connection.countryLong?.takeIf { it.isNotBlank() }
                    if (country != null) {
                        Text(
                            listOfNotNull(country, connection.countryShort?.takeIf { it.isNotBlank() })
                                .joinToString(" · "),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }

            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.large,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        stringResource(R.string.copy_label),
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.primary,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = onCopyIp,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
                            modifier = Modifier.weight(1f),
                        ) {
                            Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(stringResource(R.string.copy_ip), maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = onCopyHostname,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
                            modifier = Modifier.weight(1f),
                        ) {
                            Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(stringResource(R.string.copy_hostname), maxLines = 1)
                        }
                    }
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onExportFile,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                ) {
                    Icon(Icons.Rounded.Download, null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(stringResource(R.string.server_export_file))
                }
                OutlinedButton(
                    onClick = onExportClipboard,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp),
                ) {
                    Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(17.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(stringResource(R.string.server_export_clipboard))
                }
            }

            TextButton(onClick = onDebugInfo, modifier = Modifier.fillMaxWidth()) {
                Icon(Icons.Rounded.BugReport, null, modifier = Modifier.size(17.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(stringResource(R.string.collector_debug_source))
            }

            OutlinedButton(
                onClick = onDelete,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(46.dp),
                border = BorderStroke(0.75.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.45f)),
                colors = ButtonDefaults.outlinedButtonColors(
                    contentColor = MaterialTheme.colorScheme.error,
                ),
            ) {
                Icon(Icons.Rounded.DeleteOutline, null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(stringResource(R.string.server_delete))
            }
        }
    }
}

/** Collector debug sheet with dump/raw-HTML/raw-API tabs and terminal preview. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DebugSheet(
    hostname: String,
    payload: VpnServerRepository.DebugPayload?,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    var mode by remember { mutableIntStateOf(0) }
    var content by remember { mutableStateOf(payload?.dump ?: "") }
    val copiedMessage = stringResource(R.string.copied)
    val rawUnavailable = stringResource(R.string.collector_debug_raw_unavailable)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
        ) {
            Text(
                hostname.ifEmpty { stringResource(R.string.collector_debug_title) },
                style = MaterialTheme.typography.titleLarge,
            )
            if (payload == null) {
                Text(
                    stringResource(R.string.collector_debug_unavailable),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 12.dp),
                )
            } else {
                Row(
                    modifier = Modifier.padding(top = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterBadgeButton(
                        label = stringResource(R.string.collector_debug_dump),
                        selected = mode == 0,
                        onClick = {
                            mode = 0
                            content = payload.dump
                        },
                    )
                    FilterBadgeButton(
                        label = stringResource(R.string.collector_debug_raw_html),
                        selected = mode == 1,
                        onClick = {
                            val raw = payload.rawHtml
                            if (raw == null) {
                                Toast.makeText(context, rawUnavailable, Toast.LENGTH_SHORT).show()
                            } else {
                                mode = 1
                                content = raw
                            }
                        },
                    )
                    FilterBadgeButton(
                        label = stringResource(R.string.collector_debug_raw_api),
                        selected = mode == 2,
                        onClick = {
                            val raw = payload.rawApi
                            if (raw == null) {
                                Toast.makeText(context, rawUnavailable, Toast.LENGTH_SHORT).show()
                            } else {
                                mode = 2
                                content = raw
                            }
                        },
                    )
                }
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerLowest,
                    border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 10.dp)
                        .heightIn(min = 160.dp, max = 420.dp),
                ) {
                    Column(
                        modifier = Modifier
                            .verticalScroll(rememberScrollState())
                            .padding(12.dp),
                    ) {
                        SelectionContainer {
                            Text(
                                content,
                                style = MonospaceStyle,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.92f),
                            )
                        }
                    }
                }
                Spacer(modifier = Modifier.height(6.dp))
                TextButton(onClick = {
                    clipboard.setText(AnnotatedString(content))
                    Toast.makeText(context, copiedMessage, Toast.LENGTH_SHORT).show()
                }) {
                    Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(stringResource(R.string.copy_label))
                }
            }
        }
    }
}
