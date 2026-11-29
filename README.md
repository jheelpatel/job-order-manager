# Job Order Manager (Tauri + React + SQLite)

Cross-platform desktop application for **macOS** and **Windows** to manage job order history, query orders by Party Name / Product Code / Job Number, auto-prefill repeat jobs with previous rates, digitize historical paper orders, and print A4 Job Order sheets modeled on the Mastermind Offset Printing form.

## Tech Stack
- **Desktop Shell**: Tauri v2 (native WebView, compiles to `.dmg` on macOS and `.exe`/`.msi` on Windows)
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4
- **Database**: Embedded SQLite (`rusqlite` with `bundled` feature — zero external DB install required)
- **Printing**: Native A4 `@media print` sheet matching the Mastermind Offset Printing PDF layout

## Features
- **Unique Serial No. / Reusable Job No.**: Each order has a unique `Serial No.`, while repeat orders reuse the same `Job No.`
- **Smart Repeat Pre-fill**: Typing an existing `Job No.`, `Pro. Code`, or `Party Name` automatically finds the most recent older order and pre-fills specs (color, material, GSM, supplier, sizes, processes) plus `Prev. Rate & Date`.
- **Digitize Past Jobs**: Dedicated backfill mode for entering older paper job orders with their original Serial No., Job No., past date, and previous rates.
- **1-Click Backup & Restore**: Download all job orders as a portable `.json` backup file and restore/merge on any Mac or Windows PC (duplicate Serial Numbers are automatically skipped).

## Building Mac & Windows Installers Automatically (GitHub Actions)
You don't need a Windows PC to produce the Windows installer:
1. Push this repository to GitHub.
2. Push a version tag (e.g., `git tag v0.1.0 && git push origin v0.1.0`) or click **Actions → Build Mac & Windows Installers → Run workflow**.
3. Download the generated **Windows `.exe` / `.msi`** and **macOS `.dmg`** installers from your GitHub **Releases** page.

## Local Development

### Browser UI Preview (no Rust required)
```bash
npm install
npm run dev
```

### Native Desktop App with SQLite (requires Rust)
Install Rust once (`curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh` on macOS, or `rustup-init.exe` on Windows), then:
```bash
npm install
npm run tauri dev
```
