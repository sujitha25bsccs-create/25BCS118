import { useMemo, useState } from 'react';
import {
  Download,
  Edit2,
  Eye,
  Fish,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { SPECIES_OPTIONS } from '../data/seedData';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/ui/SearchInput';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { selectClass } from '../components/ui/FormField';
import { PondCard, STATUS_LABELS } from '../components/ponds/PondCard';
import { PondFormModal } from '../components/ponds/PondFormModal';
import { PondDetailsDrawer } from '../components/ponds/PondDetailsDrawer';
import {
  exportToCSV,
  formatDate,
  formatNumber,
  formatWeight,
  generateId,
} from '../utils/formatters';

export function Ponds({ onOpenProfile }) {
  const { state, dispatch, notify } = useFarm();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [speciesFilter, setSpeciesFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [viewMode, setViewMode] = useState('grid');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPond, setEditingPond] = useState(null);
  const [selectedPondId, setSelectedPondId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const selectedPond = useMemo(
    () => state.ponds.find((p) => p.id === selectedPondId) || null,
    [state.ponds, selectedPondId]
  );

  const kpis = useMemo(() => {
    const total = state.ponds.length;
    const active = state.ponds.filter((p) => p.status === 'active').length;
    const harvestReady = state.ponds.filter((p) => p.status === 'harvest_ready').length;
    const attention = state.ponds.filter((p) => p.status === 'attention').length;
    const biomass = state.ponds.reduce((s, p) => s + p.biomassKg, 0);
    const population = state.ponds.reduce((s, p) => s + p.fishCount, 0);
    return { total, active, harvestReady, attention, biomass, population };
  }, [state.ponds]);

  const filteredPonds = useMemo(() => {
    const q = search.toLowerCase();
    const list = state.ponds.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.species.toLowerCase().includes(q) ||
        p.caretaker.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesSpecies = speciesFilter === 'all' || p.species === speciesFilter;
      return matchesSearch && matchesStatus && matchesSpecies;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'biomass_desc':
          return b.biomassKg - a.biomassKg;
        case 'pop_desc':
          return b.fishCount - a.fishCount;
        case 'do_asc':
          return a.waterParams.dissolvedOxygen - b.waterParams.dissolvedOxygen;
        case 'survival_desc':
          return b.survivalRate - a.survivalRate;
        case 'name':
        default:
          return a.code.localeCompare(b.code);
      }
    });
  }, [state.ponds, search, statusFilter, speciesFilter, sortBy]);

  const openCreate = () => {
    setEditingPond(null);
    setModalOpen(true);
  };

  const openEdit = (pond) => {
    setEditingPond(pond);
    setModalOpen(true);
  };

  const handleSave = (payload) => {
    if (editingPond) {
      dispatch({
        type: 'UPDATE_POND',
        payload: {
          ...editingPond,
          ...payload,
          lastUpdated: new Date().toISOString(),
        },
      });
      notify(`Updated ${payload.name}`);
    } else {
      const newPond = {
        id: generateId('pond'),
        ...payload,
        lastUpdated: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_POND', payload: newPond });
      notify(`Added ${payload.name}`);
    }
    setModalOpen(false);
    setEditingPond(null);
  };

  const handleExport = () => {
    const rows = filteredPonds.map((p) => ({
      Code: p.code,
      Name: p.name,
      Species: p.species,
      Type: p.type,
      Status: STATUS_LABELS[p.status],
      Volume_m3: p.volumeM3,
      Area_sqm: p.areaSqm,
      FishCount: p.fishCount,
      AvgWeight_g: p.avgWeightG,
      Biomass_kg: p.biomassKg,
      SurvivalRate_pct: p.survivalRate,
      DO_mgL: p.waterParams.dissolvedOxygen,
      pH: p.waterParams.ph,
      Temp_C: p.waterParams.temperature,
      Caretaker: p.caretaker,
      TargetHarvest: p.targetHarvestDate,
    }));
    exportToCSV('aquaflow-ponds.csv', rows);
    notify('Exported ponds CSV', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Ponds"
          value={kpis.total}
          trend={`${kpis.active} active`}
          trendUp
          subtitle={
            kpis.attention > 0 ? `${kpis.attention} need attention` : 'All healthy'
          }
          icon={Layers}
          tone="aqua"
        />
        <StatCard
          title="Total Population"
          value={formatNumber(kpis.population)}
          subtitle="Live fish & shrimp"
          icon={Fish}
          tone="indigo"
        />
        <StatCard
          title="Total Biomass"
          value={formatWeight(kpis.biomass)}
          subtitle="Across all stocked units"
          icon={Scale}
          tone="emerald"
        />
        <StatCard
          title="Harvest Ready"
          value={kpis.harvestReady}
          trend={kpis.harvestReady > 0 ? 'Ready now' : 'Growing'}
          trendUp={kpis.harvestReady > 0}
          subtitle="Scheduled for dispatch"
          icon={Scale}
          tone="amber"
        />
      </div>

      {/* Toolbar */}
      <Card padding="p-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search code, name, species, caretaker..."
              className="w-full sm:w-64"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${selectClass} w-auto`}
            >
              <option value="all">All Statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className={`${selectClass} w-auto`}
            >
              <option value="all">All Species</option>
              {SPECIES_OPTIONS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={`${selectClass} w-auto`}
            >
              <option value="name">Sort: Code (A–Z)</option>
              <option value="biomass_desc">Sort: Biomass (High–Low)</option>
              <option value="pop_desc">Sort: Population (High–Low)</option>
              <option value="do_asc">Sort: Oxygen (Low–High)</option>
              <option value="survival_desc">Sort: Survival (High–Low)</option>
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div className="inline-flex rounded-xl border border-sky-200/80 dark:border-slate-700 p-0.5 bg-ocean-50/60 dark:bg-navy-800">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-gradient-to-r from-ocean-600 to-ocean-500 text-white shadow-sm'
                    : 'text-ocean-700 dark:text-slate-400 hover:text-ocean-900'
                }`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'table'
                    ? 'bg-gradient-to-r from-ocean-600 to-ocean-500 text-white shadow-sm'
                    : 'text-ocean-700 dark:text-slate-400 hover:text-ocean-900'
                }`}
                title="Table view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            <Button variant="secondary" onClick={handleExport}>
              <Download className="w-4 h-4" /> Export CSV
            </Button>
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" /> Add Pond
            </Button>
          </div>
        </div>
      </Card>

      {/* Results */}
      {filteredPonds.length === 0 ? (
        <Card>
          <EmptyState
            icon={Fish}
            title="No ponds match your filter"
            description="Try adjusting your search or filters, or create a new pond or RAS tank."
            action={<Button onClick={openCreate}>Add Pond</Button>}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPonds.map((pond) => (
            <PondCard
              key={pond.id}
              pond={pond}
              thresholds={state.settings.thresholds}
              onView={(p) => (onOpenProfile ? onOpenProfile(p.id) : setSelectedPondId(p.id))}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
                <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                  <th className="py-3.5 px-5 font-bold">Pond Name</th>
                  <th className="py-3.5 px-3 font-bold">Size</th>
                  <th className="py-3.5 px-3 font-bold">Fish Species</th>
                  <th className="py-3.5 px-3 font-bold">Stocking Date</th>
                  <th className="py-3.5 px-3 font-bold">Population</th>
                  <th className="py-3.5 px-3 font-bold">Biomass</th>
                  <th className="py-3.5 px-3 font-bold">Status</th>
                  <th className="py-3.5 px-5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                {filteredPonds.map((pond) => (
                  <tr
                    key={pond.id}
                    className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <button
                        onClick={() => (onOpenProfile ? onOpenProfile(pond.id) : setSelectedPondId(pond.id))}
                        className="text-left flex items-center gap-3"
                      >
                        <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-ocean-500 to-mint-400 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                          {pond.code}
                        </span>
                        <div>
                          <p className="font-bold text-ocean-950 dark:text-slate-100 hover:text-ocean-600 transition-colors">
                            {pond.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {pond.type} · {pond.caretaker}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                      <p className="font-semibold">{formatNumber(pond.areaSqm)} m²</p>
                      <p className="text-[11px] text-slate-400">{formatNumber(pond.volumeM3)} m³</p>
                    </td>
                    <td className="py-3.5 px-3 font-medium">{pond.species}</td>
                    <td className="py-3.5 px-3 whitespace-nowrap">{formatDate(pond.stockDate)}</td>
                    <td className="py-3.5 px-3 tabular-nums">{formatNumber(pond.fishCount)}</td>
                    <td className="py-3.5 px-3 tabular-nums font-bold">
                      {formatWeight(pond.biomassKg)}
                    </td>
                    <td className="py-3.5 px-3">
                      <Badge variant={pond.status} dot>
                        {STATUS_LABELS[pond.status]}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => (onOpenProfile ? onOpenProfile(pond.id) : setSelectedPondId(pond.id))}
                        title="View profile"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(pond)}
                        title="Edit pond"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-rose-600"
                        onClick={() => setDeleteTarget(pond)}
                        title="Delete pond"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add / Edit Pond Modal */}
      <PondFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingPond(null);
        }}
        onSave={handleSave}
        editingPond={editingPond}
        existingCodes={state.ponds.map((p) => p.code)}
      />

      {/* Rich Pond Details Slide-Over Drawer */}
      <PondDetailsDrawer
        pond={selectedPond}
        state={state}
        onClose={() => setSelectedPondId(null)}
        onEdit={(p) => openEdit(p)}
        onDelete={(p) => setDeleteTarget(p)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete pond?"
        message={`This will permanently remove "${deleteTarget?.name}" (${deleteTarget?.code}) from your active pond list. Historical harvest records are preserved.`}
        confirmText="Delete Pond"
        onConfirm={() => {
          dispatch({ type: 'DELETE_POND', payload: deleteTarget.id });
          if (selectedPondId === deleteTarget.id) setSelectedPondId(null);
          notify(`Deleted ${deleteTarget.name}`, 'info');
        }}
      />
    </div>
  );
}
