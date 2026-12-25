package vn.unlimit.vpngate.ui.screens.home

import android.os.Build
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import vn.unlimit.vpngate.R
import vn.unlimit.vpngate.models.VPNGateConnectionList
import vn.unlimit.vpngate.ui.theme.ExtendedTheme

/**
 * Filter bottom sheet with FlowRow protocol chips, rounded numeric filters,
 * and modern surfaceContainer styling.
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun FilterSheet(
    initial: VPNGateConnectionList.Filter?,
    onApply: (VPNGateConnectionList.Filter?) -> Unit,
    onReset: () -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val mFilter = remember(initial) { initial ?: VPNGateConnectionList.Filter() }
    var showTcp by remember { mutableStateOf(mFilter.isShowTCP) }
    var showUdp by remember { mutableStateOf(mFilter.isShowUDP) }
    var showL2tp by remember {
        mutableStateOf(mFilter.isShowL2TP && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU)
    }
    var showSstp by remember { mutableStateOf(mFilter.isShowSSTP) }
    var showSoftether by remember { mutableStateOf(mFilter.isShowSoftEther) }
    var favouriteOnly by remember { mutableStateOf(mFilter.isFavouriteOnly) }
    var pingText by remember { mutableStateOf(mFilter.ping?.toString() ?: "") }
    var pingOperator by remember { mutableStateOf(mFilter.pingFilterOperator) }
    var speedText by remember { mutableStateOf(mFilter.speed?.toString() ?: "") }
    var speedOperator by remember { mutableStateOf(mFilter.speedFilterOperator) }
    var sessionText by remember { mutableStateOf(mFilter.sessionCount?.toString() ?: "") }
    var sessionOperator by remember { mutableStateOf(mFilter.sessionCountFilterOperator) }

    val operatorLabels = listOf(
        stringResource(R.string.operator_equal),
        stringResource(R.string.operator_greater),
        stringResource(R.string.operator_greater_equal),
        stringResource(R.string.operator_less),
        stringResource(R.string.operator_less_equal),
    )
    val operators = VPNGateConnectionList.NumberFilterOperator.entries

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                stringResource(R.string.filter),
                style = MaterialTheme.typography.headlineSmall,
            )
            Text(
                stringResource(R.string.filter_protocol_match_hint),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                stringResource(R.string.filter_server_protocol),
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.primary,
            )
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                FilterChip(
                    selected = showTcp,
                    onClick = { showTcp = !showTcp },
                    shape = RoundedCornerShape(12.dp),
                    label = { Text(stringResource(R.string.show_tcp_server)) },
                )
                FilterChip(
                    selected = showUdp,
                    onClick = { showUdp = !showUdp },
                    shape = RoundedCornerShape(12.dp),
                    label = { Text(stringResource(R.string.show_udp_server)) },
                )
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                    FilterChip(
                        selected = showL2tp,
                        onClick = { showL2tp = !showL2tp },
                        shape = RoundedCornerShape(12.dp),
                        label = { Text(stringResource(R.string.show_l2tp_server)) },
                    )
                }
                FilterChip(
                    selected = showSstp,
                    onClick = { showSstp = !showSstp },
                    shape = RoundedCornerShape(12.dp),
                    label = { Text(stringResource(R.string.show_sstp_server)) },
                )
                FilterChip(
                    selected = showSoftether,
                    onClick = { showSoftether = !showSoftether },
                    shape = RoundedCornerShape(12.dp),
                    label = { Text(stringResource(R.string.show_softether_server)) },
                )
            }
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        stringResource(R.string.server_filter_favourites),
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.weight(1f),
                    )
                    Switch(
                        checked = favouriteOnly,
                        onCheckedChange = { favouriteOnly = it },
                    )
                }
            }
            HorizontalDivider(thickness = 0.65.dp, color = ExtendedTheme.cardBorder.copy(alpha = 0.7f))
            NumericFilterRow(
                label = stringResource(R.string.filter_ping_label),
                text = pingText,
                onText = { pingText = it },
                operator = pingOperator,
                operators = operators,
                operatorLabels = operatorLabels,
                onOperator = { pingOperator = it },
            )
            NumericFilterRow(
                label = stringResource(R.string.filter_speed_label),
                text = speedText,
                onText = { speedText = it },
                operator = speedOperator,
                operators = operators,
                operatorLabels = operatorLabels,
                onOperator = { speedOperator = it },
            )
            NumericFilterRow(
                label = stringResource(R.string.filter_sessions_label),
                text = sessionText,
                onText = { sessionText = it },
                operator = sessionOperator,
                operators = operators,
                operatorLabels = operatorLabels,
                onOperator = { sessionOperator = it },
            )
            HorizontalDivider(thickness = 0.65.dp, color = ExtendedTheme.cardBorder.copy(alpha = 0.7f))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedButton(
                    onClick = onReset,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(0.75.dp, ExtendedTheme.cardBorder),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                ) {
                    Text(stringResource(R.string.reset))
                }
                Button(
                    onClick = {
                        if (!showTcp && !showUdp && !showL2tp && !showSstp && !showSoftether) {
                            Toast.makeText(
                                context,
                                context.getString(R.string.must_check_at_least_1_protocol),
                                Toast.LENGTH_SHORT,
                            ).show()
                            return@Button
                        }
                        mFilter.isShowTCP = showTcp
                        mFilter.isShowUDP = showUdp
                        mFilter.isShowL2TP = showL2tp
                        mFilter.isShowSSTP = showSstp
                        mFilter.isShowSoftEther = showSoftether
                        mFilter.isReachableOnly = false
                        mFilter.isFavouriteOnly = favouriteOnly
                        mFilter.ping = pingText.toIntOrNull()
                        mFilter.pingFilterOperator = pingOperator
                        mFilter.speed = speedText.toIntOrNull()
                        mFilter.speedFilterOperator = speedOperator
                        mFilter.sessionCount = sessionText.toIntOrNull()
                        mFilter.sessionCountFilterOperator = sessionOperator
                        onApply(mFilter)
                    },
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

@Composable
private fun NumericFilterRow(
    label: String,
    text: String,
    onText: (String) -> Unit,
    operator: VPNGateConnectionList.NumberFilterOperator,
    operators: List<VPNGateConnectionList.NumberFilterOperator>,
    operatorLabels: List<String>,
    onOperator: (VPNGateConnectionList.NumberFilterOperator) -> Unit,
) {
    Column {
        Text(label, style = MaterialTheme.typography.titleSmall)
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.padding(top = 6.dp),
        ) {
            OperatorDropdown(
                value = operatorLabels[operators.indexOf(operator)],
                labels = operatorLabels,
                onSelect = { index -> onOperator(operators[index]) },
                modifier = Modifier.weight(1f),
            )
            OutlinedTextField(
                value = text,
                onValueChange = { input -> onText(input.filter { it.isDigit() }) },
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.weight(1f),
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OperatorDropdown(
    value: String,
    labels: List<String>,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    var expanded by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(
        expanded = expanded,
        onExpandedChange = { expanded = it },
        modifier = modifier,
    ) {
        OutlinedTextField(
            value = value,
            onValueChange = {},
            readOnly = true,
            label = {},
            shape = RoundedCornerShape(12.dp),
            trailingIcon = {
                ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded)
            },
            modifier = Modifier.menuAnchor(),
            singleLine = true,
        )
        DropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
        ) {
            labels.forEachIndexed { index, label ->
                DropdownMenuItem(
                    text = { Text(label) },
                    onClick = {
                        onSelect(index)
                        expanded = false
                    },
                )
            }
        }
    }
}
