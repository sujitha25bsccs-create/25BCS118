import { useMemo, useState } from 'react';
import {
  DollarSign,
  Download,
  Edit2,
  Fish,
  Layers,
  Minus,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFarm } from '../context/FarmContext';
import { SPECIES_OPTIONS } from '../data/seedData';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/SearchInput';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import {
  exportToCSV,
  formatCurrency,
  formatNumber,
  formatWeight,
  generateId,
} from '../utils/formatters';

const STAGES = ['Fry', 'Fingerling', 'Post-Larvae (PL12)', 'Juvenile', 'Grow-Out', 'Adult'];
const PIE_COLORS = ['#027bbd', '#22c567', '#35b7f1', '#86efb2', '#036299', '#16a352'];

const DEFAULT_PRICE_MAP = {
  'Nile Tilapia': 4.3,
  'Vannamei Shrimp': 12.2,
  'Asian Sea Bass': 9.5,
  'Channel Catfish': 4.8,
  'Rainbow Trout': 8.6,
  'Atlantic Salmon': 13.5,
};

const EMPTY_LOT = {
  species: SPECIES_OPTIONS[0],
  stage: 'Fingerling',
  availableQty: 5000,
  reorderLevel: 2000,
  avgWeightG: 15,
  marketPricePerKg: 4.5,
  unitPrice: 0.15,
  origin: '',
  batchCode: '',
};

export function FishInventory({ onOpenProfile }) {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const lots = state.fishStockLots || [];

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState(null);
  const [form, setForm] = useState(EMPTY_LOT);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Market price lookup from lots or fallback map
  const priceBySpecies = useMemo(() => {
    const map = { ...DEFAULT_PRICE_MAP };
    lots.forEach((l) => {
      if (l.marketPricePerKg > 0) map[l.species] = l.marketPricePerKg;
    });
    return map;
  }, [lots]);

  // Roll up live stock by fish species across active ponds + reserve hatchery stock
  const speciesRollup = useMemo(() => {
    const map = {};

    const ensure = (species) => {
      if (!map[species]) {
        map[species] = {
          species,
          pondCount: 0,
          liveHeadcount: 0,
          liveBiomassKg: 0,
          reserveStock: 0,
          harvestReadyPonds: 0,
          ponds: [],
          marketPricePerKg: priceBySpecies[species] || 5.0,
        };
      }
      return map[species];
    };

    state.ponds.forEach((p) => {
      if (p.status === 'maintenance' && p.fishCount === 0) return;
      const entry = ensure(p.species);
      entry.pondCount += 1;
      entry.liveHeadcount += p.fishCount || 0;
      entry.liveBiomassKg += p.biomassKg || 0;
      if (p.status === 'harvest_ready') entry.harvestReadyPonds += 1;
      entry.ponds.push(p);
    });

    lots.forEach((l) => {
      const entry = ensure(l.species);
      entry.reserveStock += l.availableQty || 0;
    });

    return Object.values(map)
      .map((item) => ({
        ...item,
        totalAvailable: item.liveHeadcount + item.reserveStock,
        avgWeightG:
          item.liveHeadcount > 0
            ? Math.round((item.liveBiomassKg * 1000) / item.liveHeadcount)
            : 0,
        estMarketValue: Math.round(item.liveBiomassKg * item.marketPricePerKg),
      }))
      .sort((a, b) => b.totalAvailable - a.totalAvailable);
  }, [state.ponds, lots, priceBySpecies]);

  const kpis = useMemo(() => {
    const trackedSpecies = speciesRollup.length;
    const livePondStock = speciesRollup.reduce((s, x) => s + x.liveHeadcount, 0);
    const reserveStock = lots.reduce((s, l) => s + l.availableQty, 0);
    const totalBiomass = speciesRollup.reduce((s, x) => s + x.liveBiomassKg, 0);
    const estValue = speciesRollup.reduce((s, x) => s + x.estMarketValue, 0);
    const lowStockLots = lots.filter((l) => l.availableQty <= l.reorderLevel).length;
    return { trackedSpecies, livePondStock, reserveStock, totalBiomass, estValue, lowStockLots };
  }, [speciesRollup, lots]);

  const filteredLots = useMemo(() => {
    const q = search.toLowerCase();
    return lots.filter((l) => {
      const computedStatus =
        l.availableQty === 0
          ? 'out_of_stock'
          : l.availableQty <= l.reorderLevel
            ? 'low_stock'
            : 'available';
      const matchStatus = statusFilter === 'all' || computedStatus === statusFilter;
      const matchStage = stageFilter === 'all' || l.stage === stageFilter;
      const matchQ =
        !q ||
        l.species.toLowerCase().includes(q) ||
        (l.batchCode || '').toLowerCase().includes(q) ||
        (l.origin || '').toLowerCase().includes(q) ||
        l.stage.toLowerCase().includes(q);
      return matchStatus && matchStage && matchQ;
    });
  }, [lots, search, statusFilter, stageFilter]);

  const openCreate = () => {
    setEditingLot(null);
    setForm(EMPTY_LOT);
    setModalOpen(true);
  };

  const openEdit = (lot) => {
    setEditingLot(lot);
    setForm({
      species: lot.species,
      stage: lot.stage,
      availableQty: lot.availableQty,
      reorderLevel: lot.reorderLevel,
      avgWeightG: lot.avgWeightG,
      marketPricePerKg: lot.marketPricePerKg,
      unitPrice: lot.unitPrice,
      origin: lot.origin || '',
      batchCode: lot.batchCode || '',
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const qty = Math.max(0, Number(form.availableQty) || 0);
    const reorder = Math.max(0, Number(form.reorderLevel) || 0);
    const status = qty === 0 ? 'out_of_stock' : qty <= reorder ? 'low_stock' : 'available';

    if (editingLot) {
      dispatch({
        type: 'UPDATE_FISH_STOCK_LOT',
        payload: {
          ...editingLot,
          ...form,
          availableQty: qty,
          reorderLevel: reorder,
          avgWeightG: Number(form.avgWeightG) || 0,
          marketPricePerKg: Number(form.marketPricePerKg) || 0,
          unitPrice: Number(form.unitPrice) || 0,
          status,
        },
      });
      notify(`Updated ${form.species} stock lot`);
    } else {
      dispatch({
        type: 'ADD_FISH_STOCK_LOT',
        payload: {
          id: generateId('fsl'),
          ...form,
          availableQty: qty,
          reorderLevel: reorder,
          avgWeightG: Number(form.avgWeightG) || 0,
          marketPricePerKg: Number(form.marketPricePerKg) || 0,
          unitPrice: Number(form.unitPrice) || 0,
          batchCode: form.batchCode.trim() || `LOT-${Date.now().toString(36).slice(-4).toUpperCase()}`,
          origin: form.origin.trim() || 'In-House Hatchery',
          status,
        },
      });
      notify(`Added ${form.species} (${formatNumber(qty)} pcs) stock lot`);
    }
    setModalOpen(false);
    setEditingLot(null);
  };

  const adjustLot = (lot, delta) => {
    dispatch({ type: 'ADJUST_FISH_STOCK_LOT', payload: { id: lot.id, delta } });
    notify(
      `${delta > 0 ? 'Added' : 'Removed'} ${formatNumber(Math.abs(delta))} ${lot.species} (${lot.batchCode})`,
      'info'
    );
  };

  const handleExportCSV = () => {
    const rows = speciesRollup.map((s) => ({
      Species: s.species,
      ActivePonds: s.pondCount,
      LivePondStock: s.liveHeadcount,
      LiveBiomass_kg: s.liveBiomassKg,
      AvgWeight_g: s.avgWeightG,
      HatcheryReserveStock: s.reserveStock,
      TotalAvailableStock: s.totalAvailable,
      MarketPricePerKg: s.marketPricePerKg,
      EstMarketValue: s.estMarketValue,
    }));
    exportToCSV('fish-species-inventory.csv', rows);
    notify('Exported fish inventory CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  const biomassPieData = speciesRollup
    .filter((s) => s.liveBiomassKg > 0)
    .map((s) => ({ name: s.species, value: s.liveBiomassKg }));

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <Fish className="w-3.5 h-3.5" /> Species &amp; Stock Catalog
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Fish Inventory Management
            </h2>
            <p className="text-sm text-sky-100/90">
              Track <strong>{kpis.trackedSpecies} fish species</strong> across active ponds and
              hatchery reserve lots —{' '}
              <strong className="text-mint-200">
                {formatNumber(kpis.livePondStock + kpis.reserveStock)} total available stock
              </strong>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> Add Stock Lot
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Tracked Species"
          value={kpis.trackedSpecies}
          subtitle={`${kpis.lowStockLots} low-stock lots`}
          icon={Layers}
          tone="aqua"
        />
        <StatCard
          title="Live Pond Stock"
          value={formatNumber(kpis.livePondStock)}
          subtitle={`+${formatNumber(kpis.reserveStock)} hatchery reserve`}
          icon={Fish}
          tone="indigo"
        />
        <StatCard
          title="Total Biomass"
          value={formatWeight(kpis.totalBiomass)}
          subtitle="Standing grow-out stock"
          icon={Scale}
          tone="emerald"
        />
        <StatCard
          title="Est. Market Value"
          value={formatCurrency(kpis.estValue, state.settings.currency)}
          trend="Live estimate"
          trendUp
          subtitle="Based on species price/kg"
          icon={DollarSign}
          tone="emerald"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Available Stock by Fish Species
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Combined live pond population vs. hatchery/fingerling reserve stock
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={speciesRollup} margin={{ top: 5, right: 16, left: -4, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e3a4d' : '#dff2fe'}
                  vertical={false}
                />
                <XAxis dataKey="species" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatNumber(v)} />
                <Bar dataKey="liveHeadcount" name="Live Pond Stock" stackId="a" fill="#027bbd" />
                <Bar
                  dataKey="reserveStock"
                  name="Hatchery Reserve"
                  stackId="a"
                  fill="#22c567"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Live Biomass Share
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Distribution by weight (kg)
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={biomassPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={4}
                >
                  {biomassPieData.map((d, idx) => (
                    <Cell key={d.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatWeight(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[11px] font-semibold">
            {biomassPieData.map((d, idx) => (
              <span key={d.name} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                />
                {d.name}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Species Stock Summary Table (Auto-rolled up from Ponds + Reserve) */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800">
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
            Fish Species Summary &amp; Live Availability
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any pond code pill to inspect that pond's individual profile
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                <th className="py-3 px-5 font-bold">Species</th>
                <th className="py-3 px-3 font-bold">Ponds</th>
                <th className="py-3 px-3 font-bold">Live Stock</th>
                <th className="py-3 px-3 font-bold">Reserve Stock</th>
                <th className="py-3 px-3 font-bold">Biomass</th>
                <th className="py-3 px-3 font-bold">Avg Wt</th>
                <th className="py-3 px-3 font-bold">Est. Value</th>
                <th className="py-3 px-5 font-bold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
              {speciesRollup.map((sp) => (
                <tr key={sp.species} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                  <td className="py-3.5 px-5 font-extrabold text-ocean-950 dark:text-white">
                    {sp.species}
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="flex flex-wrap gap-1">
                      {sp.ponds.length === 0 ? (
                        <span className="text-xs text-slate-400">Reserve only</span>
                      ) : (
                        sp.ponds.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => onOpenProfile && onOpenProfile(p.id)}
                            className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-ocean-100 text-ocean-800 hover:bg-ocean-200 dark:bg-ocean-900/50 dark:text-sky-200 transition-colors"
                          >
                            {p.code}
                          </button>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 tabular-nums font-semibold">
                    {formatNumber(sp.liveHeadcount)}
                  </td>
                  <td className="py-3.5 px-3 tabular-nums font-semibold text-mint-700 dark:text-mint-300">
                    {formatNumber(sp.reserveStock)}
                  </td>
                  <td className="py-3.5 px-3 tabular-nums font-bold">
                    {formatWeight(sp.liveBiomassKg)}
                  </td>
                  <td className="py-3.5 px-3 tabular-nums">
                    {sp.avgWeightG > 0 ? `${sp.avgWeightG} g` : '—'}
                  </td>
                  <td className="py-3.5 px-3 tabular-nums font-bold text-ocean-800 dark:text-mint-300">
                    {formatCurrency(sp.estMarketValue, state.settings.currency)}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <Badge
                      variant={
                        sp.harvestReadyPonds > 0
                          ? 'harvest_ready'
                          : sp.totalAvailable > 0
                            ? 'optimal'
                            : 'critical'
                      }
                      dot
                    >
                      {sp.harvestReadyPonds > 0
                        ? 'Harvest Ready'
                        : sp.totalAvailable > 0
                          ? 'In Stock'
                          : 'Out of Stock'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reserve / Hatchery Stock Lots Section */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Available Hatchery &amp; Reserve Stock Lots ({filteredLots.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fry, fingerlings, and juveniles available for pond stocking or direct sale
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search species, batch, origin..."
              className="w-full sm:w-56"
            />
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="all">All Stages</option>
              {STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Availability</option>
              <option value="available">Available</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredLots.map((lot) => {
            const isOut = lot.availableQty === 0;
            const isLow = !isOut && lot.availableQty <= lot.reorderLevel;
            const pct = Math.min(
              100,
              Math.round((lot.availableQty / Math.max(lot.reorderLevel * 2.5, 1)) * 100)
            );
            const step = lot.availableQty >= 5000 ? 1000 : 250;

            return (
              <Card key={lot.id} padding="p-5" className="flex flex-col">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-ocean-500 to-mint-400 text-white flex items-center justify-center shrink-0">
                      <Fish className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-extrabold text-ocean-950 dark:text-white truncate">
                        {lot.species}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {lot.stage} · {lot.batchCode}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={isOut ? 'critical' : isLow ? 'warning' : 'optimal'}
                    dot
                  >
                    {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'Available'}
                  </Badge>
                </div>

                <div className="my-2">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-2xl font-extrabold text-ocean-950 dark:text-white tabular-nums">
                      {formatNumber(lot.availableQty)}{' '}
                      <span className="text-xs font-medium text-slate-500">pcs</span>
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      Min {formatNumber(lot.reorderLevel)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-ocean-50 dark:bg-navy-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOut
                          ? 'bg-rose-500'
                          : isLow
                            ? 'bg-amber-400'
                            : 'bg-gradient-to-r from-ocean-500 to-mint-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mt-2">
                  <span>Avg: {lot.avgWeightG} g · {lot.origin}</span>
                  <span className="font-bold text-ocean-800 dark:text-mint-300 tabular-nums">
                    {formatCurrency(lot.marketPricePerKg, state.settings.currency)}/kg
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-sky-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => adjustLot(lot, -step)}>
                      <Minus className="w-3.5 h-3.5" /> {step}
                    </Button>
                    <Button variant="soft" size="sm" onClick={() => adjustLot(lot, step)}>
                      <Plus className="w-3.5 h-3.5" /> {step}
                    </Button>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(lot)} title="Edit lot">
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="hover:text-rose-600"
                      onClick={() => setDeleteTarget(lot)}
                      title="Delete lot"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Stock Lot Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingLot(null);
        }}
        title={editingLot ? `Edit ${editingLot.species} Lot` : 'Add Fish Species Stock Lot'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Fish Species">
              <select
                className={selectClass}
                value={form.species}
                onChange={(e) => setForm({ ...form, species: e.target.value })}
              >
                {SPECIES_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Growth Stage">
              <select
                className={selectClass}
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <FormField label="Available Qty (pcs)">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={form.availableQty}
                onChange={(e) => setForm({ ...form, availableQty: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Min Reserve Level">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={form.reorderLevel}
                onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
              />
            </FormField>
            <FormField label="Avg Weight (g)">
              <input
                type="number"
                min="0.1"
                step="0.5"
                className={inputClass}
                value={form.avgWeightG}
                onChange={(e) => setForm({ ...form, avgWeightG: e.target.value })}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label={`Market Price / kg`}>
              <input
                type="number"
                min="0"
                step="0.1"
                className={inputClass}
                value={form.marketPricePerKg}
                onChange={(e) => setForm({ ...form, marketPricePerKg: e.target.value })}
              />
            </FormField>
            <FormField label="Unit Price / Fish">
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputClass}
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
              />
            </FormField>
            <FormField label="Batch Code">
              <input
                className={inputClass}
                value={form.batchCode}
                onChange={(e) => setForm({ ...form, batchCode: e.target.value })}
                placeholder="e.g., TIL-26-F"
              />
            </FormField>
          </div>

          <FormField label="Hatchery / Origin">
            <input
              className={inputClass}
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value })}
              placeholder="e.g., BioFry Hatchery"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false);
                setEditingLot(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">{editingLot ? 'Save Changes' : 'Add Stock Lot'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete stock lot?"
        message={`Remove the ${deleteTarget?.species} (${deleteTarget?.batchCode}) reserve stock lot?`}
        confirmText="Delete"
        onConfirm={() => {
          dispatch({ type: 'DELETE_FISH_STOCK_LOT', payload: deleteTarget.id });
          notify(`Deleted ${deleteTarget.species} lot`, 'info');
        }}
      />
    </div>
  );
}
