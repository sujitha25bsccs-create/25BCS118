# AquaFlow — FishFarm Aqua Management App

A complete, responsive aquaculture and fish farm management application built with **React.js**, **Vite**, and **Tailwind CSS**.

## Features

- **Overview Dashboard**: Live KPIs (Total Biomass, Avg Dissolved Oxygen, Harvest Revenue, Active Alerts), biomass growth area chart, priority alerts panel, water quality snapshot table, and one-click daily feeding completion.
- **Ponds & Tanks Management**: Grid/table view toggle, search and species/status filters, add/edit/delete units with automatic biomass calculation, density metrics, and detailed pond view modal with recent feeding history.
- **Water Quality Monitoring**: Track pH, Dissolved Oxygen (mg/L), Temperature (°C), Ammonia (mg/L), Salinity (ppt), and Nitrite across all ponds with automatic threshold evaluation (`optimal` / `warning` / `critical`), multi-metric line chart, and CSV export.
- **Feeding & Nutrition**: Daily feeding schedule with one-click **Mark Fed** (automatically logs session and deducts from feed inventory), add/reset schedule slots, ad-hoc feeding logs, and a built-in **FCR (Feed Conversion Ratio)** calculator.
- **Harvests & Sales**: Record harvests with buyer, grade, price/kg, and automatic revenue calculation, revenue-by-species bar chart, and CSV export.
- **Inventory Management**: Track Feed, Medicine, and Equipment stock with progress bars, low-stock/critical warnings, quick restock/usage adjustments, and CRUD operations.
- **Alerts & Operational Tasks**: Auto-generated alerts from live water quality readings and low stock levels with acknowledge/restore controls, plus a task tracker with pond assignment, priority levels, and completion toggles.
- **Analytics & Reports**: 6-month revenue vs. cost comparison, species biomass distribution donut chart, pond biomass bar chart, and CSV summary export.
- **Settings & Persistence**: Full `localStorage` persistence, light/dark mode toggle, configurable water quality thresholds, currency selector, JSON backup export/import, and one-click demo data reset.

## Project Structure

```text
fishfarm-aqua/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── index.css
    ├── context/
    │   └── FarmContext.jsx      # Global state, reducer, localStorage & smart alerts
    ├── data/
    │   └── seedData.js          # Realistic initial aquaculture dataset
    ├── utils/
    │   └── formatters.js        # Formatting, water evaluation, FCR & CSV export
    ├── components/
    │   ├── layout/
    │   │   ├── AppShell.jsx
    │   │   ├── Header.jsx
    │   │   └── Sidebar.jsx
    │   └── ui/
    │       ├── Badge.jsx
    │       ├── Button.jsx
    │       ├── Card.jsx
    │       ├── ConfirmDialog.jsx
    │       ├── EmptyState.jsx
    │       ├── FormField.jsx
    │       ├── Modal.jsx
    │       ├── SearchInput.jsx
    │       ├── StatCard.jsx
    │       └── ToastContainer.jsx
    └── pages/
        ├── Dashboard.jsx
        ├── Ponds.jsx
        ├── WaterQuality.jsx
        ├── Feeding.jsx
        ├── Harvests.jsx
        ├── Inventory.jsx
        ├── AlertsTasks.jsx
        ├── Analytics.jsx
        └── Settings.jsx
```

## Getting Started

```bash
cd fishfarm-aqua
npm install
npm run dev
```

To build for production:

```bash
npm run build
npm run preview
```
