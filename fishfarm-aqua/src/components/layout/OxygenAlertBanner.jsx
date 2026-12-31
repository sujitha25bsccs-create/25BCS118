import { AlertOctagon, AlertTriangle, ArrowRight, Check, Volume2, VolumeX } from 'lucide-react';
import { useFarm } from '../../context/FarmContext';

export function OxygenAlertBanner({ activePage, onNavigate }) {
  const { state, dispatch, activeOxygenAlerts, notify } = useFarm();

  if (activeOxygenAlerts.length === 0) return null;

  const hasCritical = activeOxygenAlerts.some((a) => a.condition === 'critical');
  const soundEnabled = Boolean(state.settings.alertSound);

  const toggleSound = () => {
    dispatch({
      type: 'UPDATE_SETTINGS',
      payload: { alertSound: !soundEnabled },
    });
    notify(`Alert sound ${soundEnabled ? 'muted' : 'enabled'}`, 'info');
  };

  return (
    <div
      role="alert"
      className={`border-b px-4 sm:px-7 py-2.5 transition-colors ${
        hasCritical
          ? 'bg-gradient-to-r from-rose-600 to-rose-500 text-white border-rose-700'
          : 'bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/80 dark:to-navy-900 text-amber-900 dark:text-amber-100 border-amber-200 dark:border-amber-800/70'
      }`}
    >
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="mt-0.5 sm:mt-0 shrink-0">
            {hasCritical ? (
              <AlertOctagon className="w-5 h-5 animate-pulse" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            )}
          </div>
          <div className="min-w-0 text-xs sm:text-sm">
            <span className="font-extrabold mr-1.5">
              {hasCritical ? 'CRITICAL Oxygen Alert:' : 'Low Oxygen Alert:'}
            </span>
            <span className="font-medium">
              {activeOxygenAlerts.length === 1 ? (
                <>
                  <strong>{activeOxygenAlerts[0].pondName}</strong> is at{' '}
                  <strong className="tabular-nums">
                    {Number(activeOxygenAlerts[0].doValue).toFixed(1)} mg/L
                  </strong>{' '}
                  (below safe limit {activeOxygenAlerts[0].safeLimit} mg/L).
                </>
              ) : (
                <>
                  <strong>{activeOxygenAlerts.length} ponds</strong> are below the configured safe
                  limit ({state.settings.thresholds.doMin} mg/L):{' '}
                  {activeOxygenAlerts.map((a) => `${a.pondCode} (${Number(a.doValue).toFixed(1)})`).join(', ')}.
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            onClick={toggleSound}
            className={`p-1.5 rounded-lg transition-colors ${
              hasCritical
                ? 'hover:bg-white/20 text-white'
                : 'hover:bg-amber-200/70 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-200'
            }`}
            title={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
            aria-label="Toggle alert sound"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {activePage !== 'oxygen' && (
            <button
              onClick={() => onNavigate('oxygen')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                hasCritical
                  ? 'bg-white text-rose-600 hover:bg-rose-50'
                  : 'bg-amber-500 text-white hover:bg-amber-600'
              }`}
            >
              Monitor <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => {
              dispatch({ type: 'ACK_ALL_OXYGEN_ALERTS' });
              notify('Oxygen alerts acknowledged', 'info');
            }}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              hasCritical
                ? 'bg-white/15 border-white/30 text-white hover:bg-white/25'
                : 'bg-white/80 dark:bg-navy-800 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 hover:bg-white'
            }`}
          >
            <Check className="w-3.5 h-3.5" /> Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
}
