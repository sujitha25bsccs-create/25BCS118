import {
  ArrowRight,
  Calendar,
  Droplets,
  Edit2,
  Maximize2,
  Thermometer,
  Trash2,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  evaluateWaterReading,
  formatDate,
  formatNumber,
  formatWeight,
  getDaysSince,
} from '../../utils/formatters';

export const STATUS_LABELS = {
  active: 'Active',
  attention: 'Needs Attention',
  harvest_ready: 'Harvest Ready',
  maintenance: 'Maintenance',
};

export function PondCard({ pond, thresholds, onView, onEdit, onDelete }) {
  const waterEval = evaluateWaterReading(pond.waterParams, thresholds);
  const daysOfCulture = getDaysSince(pond.stockDate);

  return (
    <Card
      padding="p-5"
      className="flex flex-col group hover:-translate-y-0.5 hover:shadow-soft transition-all duration-200"
    >
      {/* Profile Header */}
      <div className="flex items-start justify-between gap-2 mb-3.5">
        <button
          onClick={() => onView(pond)}
          className="flex items-center gap-3 min-w-0 text-left"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-ocean-500 to-mint-400 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
            {pond.code}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white truncate group-hover:text-ocean-600 dark:group-hover:text-mint-300 transition-colors">
              {pond.name}
            </h3>
            <p className="text-xs font-semibold text-ocean-700/80 dark:text-mint-300 truncate">
              {pond.species}
            </p>
          </div>
        </button>
        <Badge variant={pond.status} dot>
          {STATUS_LABELS[pond.status]}
        </Badge>
      </div>

      {/* Explicit Profile Fields: Size & Stocking Date */}
      <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-ocean-50/55 dark:bg-navy-800/60 border border-sky-100/80 dark:border-slate-700/60 text-xs mb-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300 flex items-center gap-1">
            <Maximize2 className="w-3 h-3" /> Size
          </p>
          <p className="font-extrabold text-ocean-950 dark:text-white tabular-nums mt-0.5 truncate">
            {formatNumber(pond.areaSqm)} m²
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {formatNumber(pond.volumeM3)} m³ · {pond.type}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300 flex items-center gap-1">
            <Calendar className="w-3 h-3" /> Stocked
          </p>
          <p className="font-extrabold text-ocean-950 dark:text-white mt-0.5 truncate">
            {formatDate(pond.stockDate)}
          </p>
          <p className="text-[11px] text-mint-700 dark:text-mint-400 font-semibold">
            {daysOfCulture !== null ? `Day ${daysOfCulture} in culture` : 'Unstocked'}
          </p>
        </div>
      </div>

      {/* Stock summary */}
      <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-sky-100 dark:border-slate-800 text-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Population</p>
          <p className="text-sm font-extrabold text-ocean-950 dark:text-white tabular-nums mt-0.5">
            {formatNumber(pond.fishCount)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Biomass</p>
          <p className="text-sm font-extrabold text-ocean-950 dark:text-white tabular-nums mt-0.5">
            {formatWeight(pond.biomassKg)}
          </p>
        </div>
      </div>

      {/* Water strip */}
      <div className="flex items-center justify-between gap-2 text-xs mt-3 px-2.5 py-2 rounded-xl bg-white dark:bg-navy-800/40 border border-sky-100/70 dark:border-slate-800">
        <span className="inline-flex items-center gap-1 tabular-nums font-semibold text-ocean-900 dark:text-slate-200">
          <Droplets className="w-3.5 h-3.5 text-ocean-500" />
          DO {pond.waterParams.dissolvedOxygen} · pH {pond.waterParams.ph}
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums text-slate-600 dark:text-slate-300">
          <Thermometer className="w-3.5 h-3.5 text-mint-600" />
          {pond.waterParams.temperature}°C
        </span>
        <Badge variant={waterEval.severity}>{waterEval.severity}</Badge>
      </div>

      {/* Footer actions */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-sky-100 dark:border-slate-800">
        <Button variant="soft" size="sm" onClick={() => onView(pond)}>
          View Profile <ArrowRight className="w-3.5 h-3.5" />
        </Button>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => onEdit(pond)} title="Edit pond">
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(pond)}
            className="hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            title="Delete pond"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
