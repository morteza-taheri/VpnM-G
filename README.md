# VPN Gate Connector (React Web App)

A React, TypeScript, Vite, and Tailwind CSS rewrite of the **VpnM** (`morteza-taheri/VpnM`) Android multi-protocol VPN Gate client.

## Features Ported

- **Auto Mode**: Wi-Fi / Mobile Data protocol priority profiles (`SoftEther UDP`, `OpenVPN UDP`, `MS-SSTP`, `SoftEther TCP`, `OpenVPN TCP`), country filter (`RANDOM` or specific country), OpenVPN profile availability gating, `excludeRussia` filtering, Try Next, Auto-Reconnect, animated connection control, and optional Developer Mode logs.
- **Server Browser (Home)**: Loads the bundled 29-column RFC-4180 `public/Servers.csv` dataset with search, sort, protocol/favourite/numeric operator filters, pinned active server, favourite floating, server quality score calculation, update banner check against `public/version.json`, and action sheets (Copy, Export CSV, Debug JSON, Delete with tombstones).
- **Server Detail & L2TP Guide**: Server metadata, protocol badges, manual protocol connect picker, real `.ovpn` profile export (TCP/UDP), operator message dialog, and manual L2TP/IPsec setup guide with copyable endpoint/`vpn` credentials and reference screenshots.
- **Status & Traffic History**: Connection identity card, live throughput readout, session/today/all-time traffic totals, statistics reset, and recent server connection history (including rapid-drop quarantine tracking).
- **Settings**: Notifications toggles, Custom DNS presets (Google, Cloudflare, Shecan, Quad9) and custom inputs, IP/CIDR split routing with validation, Wi-Fi and Mobile protocol priority ordering, Auto Mode timeouts and attempt limits, SoftEther max TCP connections, server list cap, excluded apps manager, purge/cache reset, update interval/timeout, Emergency Sources CRUD, manual RFC-4180 CSV paste/upload importer (1 MiB / 2,000-row limits), Wi-Fi SSID history toggle, startup screen, language direction toggle (EN / FA RTL), theme (System / Light / Dark — default Dark), and Developer Mode.
- **About**: App logo, version `2.4.32` (build `166`), update check against `public/version.json`, protocol/CSV summary, maintainer credit, and GPL v3 license info.
- **Persistence**: All settings, favourites, tombstones, manual servers, emergency sources, excluded apps, traffic totals, history, and logs persist in `localStorage`.

## Browser Simulation Limitations

Because web browsers cannot create OS-level TUN/VPN interfaces or open raw SoftEther/OpenVPN/SSTP sockets:

- Connection negotiation, Auto Mode failover cycles, and live traffic rates are **simulated** in the browser (`src/context/VpnAppContext.tsx`).
- Remote HTML scraping from VPN Gate mirrors is not performed directly from the browser due to CORS restrictions; the app loads the bundled `public/Servers.csv` snapshot and supports real manual RFC-4180 CSV import/export and real `.ovpn` file downloads.
- Selecting Persian (`fa`) toggles RTL layout direction (`dir="rtl"`), while UI copy remains in English.

## Scripts

```bash
npm install
npm run dev     # Starts Vite dev server on http://0.0.0.0:3000
npm run build   # Type-checks with tsc -b and builds with Vite
npm run lint    # Runs ESLint on src/**/*.{ts,tsx}
```

## License

Licensed under the GNU General Public License v3.0 — see `LICENSE`.
