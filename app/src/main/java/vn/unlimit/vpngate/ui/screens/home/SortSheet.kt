package vn.unlimit.vpngate.ui.screens.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import vn.unlimit.vpngate.R
import vn.unlimit.vpngate.models.VPNGateConnectionList
import vn.unlimit.vpngate.ui.theme.ExtendedTheme

/**
 * Sort bottom sheet with consistent rounded chips, segmented order control,
 * and modern surfaceContainerLow chrome.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SortSheet(
    initialProperty: String?,
    initialType: Int,
    onApply: (String?, Int) -> Unit,
    onDismiss: () -> Unit,
) {
    var property by remember(initialProperty) { mutableStateOf(initialProperty ?: "") }
    var type by remember(initialType) { mutableStateOf(initialType) }
    data class SortOption(val labelRes: Int, val value: String)

    val options = listOf(
        SortOption(R.string.sort_default_order, ""),
        SortOption(R.string.country, VPNGateConnectionList.SortProperty.COUNTRY),
        SortOption(R.string.speed, VPNGateConnectionList.SortProperty.SPEED),
        SortOption(R.string.ping, VPNGateConnectionList.SortProperty.PING),
        SortOption(R.string.score, VPNGateConnectionList.SortProperty.SCORE),
        SortOption(R.string.uptime, VPNGateConnectionList.SortProperty.UPTIME),
        SortOption(R.string.session, VPNGateConnectionList.SortProperty.SESSION),
    )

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
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                stringResource(R.string.sort_property),
                style = MaterialTheme.typography.headlineSmall,
                modifier = Modifier.padding(bottom = 6.dp),
            )
            options.chunked(2).forEach { optionRow ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    optionRow.forEach { option ->
                        FilterChip(
                            selected = property == option.value,
                            onClick = { property = option.value },
                            shape = RoundedCornerShape(12.dp),
                            label = { Text(stringResource(option.labelRes)) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (optionRow.size == 1) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
            HorizontalDivider(
                modifier = Modifier.padding(vertical = 8.dp),
                thickness = 0.65.dp,
                color = ExtendedTheme.cardBorder.copy(alpha = 0.7f),
            )
            Text(
                stringResource(R.string.sort_type),
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.primary,
            )
            Text(
                stringResource(R.string.sort_direction_hint),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(bottom = 4.dp),
            )
            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                SegmentedButton(
                    selected = type == VPNGateConnectionList.ORDER.ASC,
                    onClick = { type = VPNGateConnectionList.ORDER.ASC },
                    enabled = property.isNotEmpty(),
                    shape = SegmentedButtonDefaults.itemShape(0, 2),
                ) {
                    Text(stringResource(R.string.sort_asc))
                }
                SegmentedButton(
                    selected = type == VPNGateConnectionList.ORDER.DESC,
                    onClick = { type = VPNGateConnectionList.ORDER.DESC },
                    enabled = property.isNotEmpty(),
                    shape = SegmentedButtonDefaults.itemShape(1, 2),
                ) {
                    Text(stringResource(R.string.sort_desc))
                }
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 14.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                OutlinedButton(
                    onClick = {
                        property = ""
                        type = VPNGateConnectionList.ORDER.ASC
                    },
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                ) {
                    Text(stringResource(R.string.reset))
                }
                Button(
                    onClick = { onApply(property, type) },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                ) {
                    Text(stringResource(R.string.apply))
                }
            }
        }
    }
}
