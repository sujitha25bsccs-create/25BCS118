import { useRef, useState } from 'react';
import { BellRing, Download, RotateCcw, Save, Upload } from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';

export function Settings() {
  const { state, dispatch, notify, triggerOxygenAlert } = useFarm();
  const [form, setForm] = useState(state.settings);
  const [resetOpen, setResetOpen] = useState(false);
  const fileRef = useRef(null);

  const handleSave = (e) => {
    e.preventDefault();
    dispatch({
      type: 'UPDATE_SETTINGS',
      payload: {
        ...form,
        thresholds: {
          doMin: Number(form.thresholds.doMin),
          doCritical: Number(form.thresholds.doCritical),
          phMin: Number(form.thresholds.phMin),
          phMax: Number(form.thresholds.phMax),
          tempMin: Number(form.thresholds.tempMin),
          tempMax: Number(form.thresholds.tempMax),
          ammoniaMax: Number(form.thresholds.ammoniaMax),
          ammoniaCritical: Number(form.thresholds.ammoniaCritical),
        },
      },
    });
    notify('Settings saved');
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquaflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded JSON backup', 'info');
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.ponds || !parsed.settings) {
          throw new Error('Invalid backup structure');
        }
        dispatch({ type: 'IMPORT_DATA', payload: parsed });
        setForm(parsed.settings);
        notify('Backup imported successfully');
      } catch {
        notify('Invalid backup JSON file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">Farm Profile</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Displayed in your navigation sidebar, exports, and reports.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Farm Name">
              <input
                className={inputClass}
                value={form.farmName}
                onChange={(e) => setForm({ ...form, farmName: e.target.value })}
              />
            </FormField>
            <FormField label="Location / Zone">
              <input
                className={inputClass}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </FormField>
            <FormField label="Farm Manager">
              <input
                className={inputClass}
                value={form.manager}
                onChange={(e) => setForm({ ...form, manager: e.target.value })}
              />
            </FormField>
            <FormField label="Currency">
              <select
                className={selectClass}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="INR">INR (₹)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </FormField>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Water Quality Alert Thresholds
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Values outside these bounds automatically generate warnings or critical alerts.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <FormField label="Min DO (mg/L)">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.thresholds.doMin}
                onChange={(e) =>
                  setForm({ ...form, thresholds: { ...form.thresholds, doMin: e.target.value } })
                }
              />
            </FormField>
            <FormField label="Critical DO">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.thresholds.doCritical}
                onChange={(e) =>
                  setForm({
                    ...form,
                    thresholds: { ...form.thresholds, doCritical: e.target.value },
                  })
                }
              />
            </FormField>
            <FormField label="Min pH">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.thresholds.phMin}
                onChange={(e) =>
                  setForm({ ...form, thresholds: { ...form.thresholds, phMin: e.target.value } })
                }
              />
            </FormField>
            <FormField label="Max pH">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.thresholds.phMax}
                onChange={(e) =>
                  setForm({ ...form, thresholds: { ...form.thresholds, phMax: e.target.value } })
                }
              />
            </FormField>
            <FormField label="Min Temp (°C)">
              <input
                type="number"
                step="0.5"
                className={inputClass}
                value={form.thresholds.tempMin}
                onChange={(e) =>
                  setForm({ ...form, thresholds: { ...form.thresholds, tempMin: e.target.value } })
                }
              />
            </FormField>
            <FormField label="Max Temp (°C)">
              <input
                type="number"
                step="0.5"
                className={inputClass}
                value={form.thresholds.tempMax}
                onChange={(e) =>
                  setForm({ ...form, thresholds: { ...form.thresholds, tempMax: e.target.value } })
                }
              />
            </FormField>
            <FormField label="Max NH₃ (mg/L)">
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.thresholds.ammoniaMax}
                onChange={(e) =>
                  setForm({
                    ...form,
                    thresholds: { ...form.thresholds, ammoniaMax: e.target.value },
                  })
                }
              />
            </FormField>
            <FormField label="Critical NH₃">
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.thresholds.ammoniaCritical}
                onChange={(e) =>
                  setForm({
                    ...form,
                    thresholds: { ...form.thresholds, ammoniaCritical: e.target.value },
                  })
                }
              />
            </FormField>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-5 pt-4 border-t border-sky-100 dark:border-slate-800">
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-ocean-900 dark:text-slate-200">
              <input
                type="checkbox"
                checked={Boolean(form.alertSound)}
                onChange={(e) => setForm({ ...form, alertSound: e.target.checked })}
                className="w-4 h-4 rounded border-sky-300 text-ocean-600 focus:ring-ocean-500"
              />
              Play audio chime when oxygen drops below safe limit
            </label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  const target = state.ponds.find((p) => p.status !== 'maintenance') || state.ponds[0];
                  if (!target) return;
                  triggerOxygenAlert({
                    pond: target,
                    doValue: Math.max(2.5, Number(form.thresholds.doCritical) - 0.3),
                    condition: 'critical',
                    source: 'Test Alert',
                  });
                }}
              >
                <BellRing className="w-4 h-4" /> Test Low DO Alert
              </Button>
              <Button type="submit">
                <Save className="w-4 h-4" /> Save Settings
              </Button>
            </div>
          </div>
        </Card>
      </form>

      <Card>
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
          Data Backup & Demo Reset
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          All farm records are stored locally in your browser via <code>localStorage</code>.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleExportJSON}>
            <Download className="w-4 h-4" /> Export JSON Backup
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload className="w-4 h-4" /> Import JSON Backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportJSON}
          />
          <Button variant="danger" onClick={() => setResetOpen(true)}>
            <RotateCcw className="w-4 h-4" /> Reset Demo Data
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        isOpen={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset all demo data?"
        message="This will clear any ponds, water readings, harvests, or inventory edits you made and restore the original sample dataset."
        confirmText="Reset Data"
        onConfirm={() => {
          dispatch({ type: 'RESET_DEMO' });
          notify('Restored original demo dataset', 'info');
        }}
      />
    </div>
  );
}
