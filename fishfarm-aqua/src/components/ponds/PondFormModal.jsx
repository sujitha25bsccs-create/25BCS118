import { useEffect, useState } from 'react';
import { SPECIES_OPTIONS } from '../../data/seedData';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FormField, inputClass, selectClass } from '../ui/FormField';
import { formatWeight } from '../../utils/formatters';
import { STATUS_LABELS } from './PondCard';

const DEFAULT_FORM = {
  name: '',
  code: '',
  species: SPECIES_OPTIONS[0],
  type: 'Earthen Pond',
  volumeM3: 1000,
  areaSqm: 700,
  fishCount: 5000,
  avgWeightG: 200,
  survivalRate: 95,
  stockDate: new Date().toISOString().slice(0, 10),
  targetHarvestDate: '',
  caretaker: 'Arjun Patel',
  status: 'active',
  notes: '',
  ph: 7.3,
  dissolvedOxygen: 6.8,
  temperature: 27.0,
  ammonia: 0.02,
  salinity: 0.8,
  nitrite: 0.01,
};

export function PondFormModal({
  isOpen,
  onClose,
  onSave,
  editingPond,
  existingCodes = [],
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (editingPond) {
      setForm({
        name: editingPond.name,
        code: editingPond.code,
        species: editingPond.species,
        type: editingPond.type,
        volumeM3: editingPond.volumeM3,
        areaSqm: editingPond.areaSqm,
        fishCount: editingPond.fishCount,
        avgWeightG: editingPond.avgWeightG,
        survivalRate: editingPond.survivalRate,
        stockDate: editingPond.stockDate || '',
        targetHarvestDate: editingPond.targetHarvestDate || '',
        caretaker: editingPond.caretaker || '',
        status: editingPond.status,
        notes: editingPond.notes || '',
        ph: editingPond.waterParams?.ph ?? 7.3,
        dissolvedOxygen: editingPond.waterParams?.dissolvedOxygen ?? 6.8,
        temperature: editingPond.waterParams?.temperature ?? 27.0,
        ammonia: editingPond.waterParams?.ammonia ?? 0.02,
        salinity: editingPond.waterParams?.salinity ?? 0.8,
        nitrite: editingPond.waterParams?.nitrite ?? 0.01,
      });
    } else {
      setForm({
        ...DEFAULT_FORM,
        stockDate: new Date().toISOString().slice(0, 10),
      });
    }
  }, [isOpen, editingPond]);

  const fishCount = Math.max(0, Number(form.fishCount) || 0);
  const avgWeightG = Math.max(0, Number(form.avgWeightG) || 0);
  const volumeM3 = Math.max(0, Number(form.volumeM3) || 0);
  const estBiomassKg = Math.round((fishCount * avgWeightG) / 1000);
  const estDensity = volumeM3 > 0 ? (estBiomassKg / volumeM3).toFixed(2) : '0.00';
  const estFishPerM3 = volumeM3 > 0 ? (fishCount / volumeM3).toFixed(1) : '0.0';

  const validate = () => {
    const next = {};
    const code = form.code.trim().toUpperCase();
    if (!form.name.trim()) next.name = 'Pond name is required.';
    if (!code) next.code = 'Code is required.';
    else if (
      existingCodes.some(
        (c) => c.toUpperCase() === code && c.toUpperCase() !== editingPond?.code?.toUpperCase()
      )
    ) {
      next.code = `Code "${code}" is already used.`;
    }
    if (Number(form.survivalRate) < 0 || Number(form.survivalRate) > 100) {
      next.survivalRate = 'Must be between 0 and 100.';
    }
    if (
      form.stockDate &&
      form.targetHarvestDate &&
      form.targetHarvestDate < form.stockDate
    ) {
      next.targetHarvestDate = 'Harvest date must be after stock date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      species: form.species,
      type: form.type,
      volumeM3,
      areaSqm: Math.max(0, Number(form.areaSqm) || 0),
      fishCount,
      avgWeightG,
      biomassKg: estBiomassKg,
      survivalRate: Number(form.survivalRate) || 0,
      stockDate: form.stockDate,
      targetHarvestDate: form.targetHarvestDate,
      caretaker: form.caretaker.trim() || 'Unassigned',
      status: form.status,
      notes: form.notes.trim(),
      waterParams: {
        ph: Number(form.ph) || 7.2,
        dissolvedOxygen: Number(form.dissolvedOxygen) || 6.5,
        temperature: Number(form.temperature) || 27.0,
        ammonia: Number(form.ammonia) || 0,
        salinity: Number(form.salinity) || 0,
        nitrite: Number(form.nitrite) || 0,
      },
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingPond ? `Edit ${editingPond.name}` : 'Add New Pond / Tank'}
      subtitle="Biomass and stocking density update live as you enter pond metrics."
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Live Calculated Preview Strip */}
        <div className="grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-ocean-50 via-white to-mint-50 dark:from-ocean-950/60 dark:via-navy-800 dark:to-mint-900/30 border border-mint-200/70 dark:border-ocean-800 text-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300">
              Estimated Biomass
            </p>
            <p className="text-base font-extrabold text-ocean-950 dark:text-white tabular-nums mt-0.5">
              {formatWeight(estBiomassKg)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300">
              Biomass Density
            </p>
            <p className="text-base font-extrabold text-ocean-950 dark:text-white tabular-nums mt-0.5">
              {estDensity} kg/m³
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300">
              Stocking Rate
            </p>
            <p className="text-base font-extrabold text-mint-700 dark:text-mint-300 tabular-nums mt-0.5">
              {estFishPerM3} fish/m³
            </p>
          </div>
        </div>

        {/* Basic Info */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Pond / Tank Name *" error={errors.name} className="sm:col-span-2">
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Pond A3 — South Lagoon"
            />
          </FormField>
          <FormField label="Unique Code *" error={errors.code}>
            <input
              className={`${inputClass} uppercase`}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="A3"
              maxLength={6}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Species">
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
          <FormField label="Unit Type">
            <select
              className={selectClass}
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option>Earthen Pond</option>
              <option>HDPE Lined Pond</option>
              <option>Recirculating Tank</option>
              <option>Sea Cage</option>
            </select>
          </FormField>
          <FormField label="Status">
            <select
              className={selectClass}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Dimensions & Stock */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <FormField label="Volume (m³)">
            <input
              type="number"
              min="0"
              className={inputClass}
              value={form.volumeM3}
              onChange={(e) => setForm({ ...form, volumeM3: e.target.value })}
            />
          </FormField>
          <FormField label="Surface Area (m²)">
            <input
              type="number"
              min="0"
              className={inputClass}
              value={form.areaSqm}
              onChange={(e) => setForm({ ...form, areaSqm: e.target.value })}
            />
          </FormField>
          <FormField label="Fish Population">
            <input
              type="number"
              min="0"
              className={inputClass}
              value={form.fishCount}
              onChange={(e) => setForm({ ...form, fishCount: e.target.value })}
            />
          </FormField>
          <FormField label="Avg Weight (g)">
            <input
              type="number"
              min="0"
              className={inputClass}
              value={form.avgWeightG}
              onChange={(e) => setForm({ ...form, avgWeightG: e.target.value })}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <FormField label="Survival Rate (%)" error={errors.survivalRate}>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              className={inputClass}
              value={form.survivalRate}
              onChange={(e) => setForm({ ...form, survivalRate: e.target.value })}
            />
          </FormField>
          <FormField label="Stock Date">
            <input
              type="date"
              className={inputClass}
              value={form.stockDate}
              onChange={(e) => setForm({ ...form, stockDate: e.target.value })}
            />
          </FormField>
          <FormField label="Target Harvest" error={errors.targetHarvestDate}>
            <input
              type="date"
              className={inputClass}
              value={form.targetHarvestDate}
              onChange={(e) => setForm({ ...form, targetHarvestDate: e.target.value })}
            />
          </FormField>
          <FormField label="Assigned Caretaker">
            <input
              className={inputClass}
              value={form.caretaker}
              onChange={(e) => setForm({ ...form, caretaker: e.target.value })}
              placeholder="e.g., Arjun Patel"
            />
          </FormField>
        </div>

        {/* Water Quality Params */}
        <div className="pt-2 border-t border-sky-100 dark:border-slate-800">
          <p className="text-xs font-bold uppercase tracking-wider text-ocean-700/80 dark:text-sky-300 mb-3">
            Water Quality Baseline
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <FormField label="pH">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.ph}
                onChange={(e) => setForm({ ...form, ph: e.target.value })}
              />
            </FormField>
            <FormField label="DO (mg/L)">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.dissolvedOxygen}
                onChange={(e) => setForm({ ...form, dissolvedOxygen: e.target.value })}
              />
            </FormField>
            <FormField label="Temp (°C)">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: e.target.value })}
              />
            </FormField>
            <FormField label="NH₃ (mg/L)">
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.ammonia}
                onChange={(e) => setForm({ ...form, ammonia: e.target.value })}
              />
            </FormField>
            <FormField label="Salinity (ppt)">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.salinity}
                onChange={(e) => setForm({ ...form, salinity: e.target.value })}
              />
            </FormField>
            <FormField label="Nitrite">
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.nitrite}
                onChange={(e) => setForm({ ...form, nitrite: e.target.value })}
              />
            </FormField>
          </div>
        </div>

        <FormField label="Management Notes">
          <textarea
            rows={2}
            className={inputClass}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional notes about aeration setup, recent treatments, or stocking batch..."
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-3 border-t border-sky-100 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{editingPond ? 'Save Changes' : 'Create Pond'}</Button>
        </div>
      </form>
    </Modal>
  );
}
