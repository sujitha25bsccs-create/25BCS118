import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { INITIAL_STATE } from '../data/seedData';
import { evaluateWaterReading, generateId } from '../utils/formatters';

const STORAGE_KEY = 'aquaflow_farm_state_v1';

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...INITIAL_STATE,
      ...parsed,
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings || {}),
        thresholds: {
          ...INITIAL_STATE.settings.thresholds,
          ...(parsed.settings?.thresholds || {}),
        },
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

function farmReducer(state, action) {
  switch (action.type) {
    case 'ADD_POND':
      return { ...state, ponds: [action.payload, ...state.ponds] };

    case 'UPDATE_POND':
      return {
        ...state,
        ponds: state.ponds.map((p) => (p.id === action.payload.id ? { ...p, ...action.payload } : p)),
      };

    case 'DELETE_POND':
      return {
        ...state,
        ponds: state.ponds.filter((p) => p.id !== action.payload),
      };

    case 'ADD_WATER_LOG': {
      const log = action.payload;
      const updatedPonds = state.ponds.map((p) => {
        if (p.id !== log.pondId) return p;
        const nextStatus =
          p.status === 'maintenance' || p.status === 'harvest_ready'
            ? p.status
            : evaluateWaterReading(log, state.settings.thresholds).severity === 'optimal'
              ? 'active'
              : 'attention';
        return {
          ...p,
          status: nextStatus,
          waterParams: {
            ph: log.ph,
            dissolvedOxygen: log.dissolvedOxygen,
            temperature: log.temperature,
            ammonia: log.ammonia,
            salinity: log.salinity,
            nitrite: log.nitrite,
          },
          lastUpdated: new Date().toISOString(),
        };
      });
      return {
        ...state,
        waterLogs: [...state.waterLogs, log],
        ponds: updatedPonds,
      };
    }

    case 'COMPLETE_SCHEDULED_FEED': {
      const { scheduleId } = action.payload;
      const item = state.feedingSchedule.find((s) => s.id === scheduleId);
      if (!item || item.status === 'done') return state;

      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const pond = state.ponds.find((p) => p.id === item.pondId);

      const newLog = {
        id: generateId('fl'),
        pondId: item.pondId,
        date: now.toISOString().slice(0, 10),
        time: timeLabel,
        feedType: item.feedType,
        quantityKg: item.quantityKg,
        appetite: 'high',
        recordedBy: pond?.caretaker || state.settings.manager,
      };

      const updatedInventory = state.inventory.map((inv) =>
        inv.id === item.inventoryId || inv.name === item.feedType
          ? { ...inv, quantity: Math.max(0, Number((inv.quantity - item.quantityKg).toFixed(1))) }
          : inv
      );

      return {
        ...state,
        feedingSchedule: state.feedingSchedule.map((s) =>
          s.id === scheduleId ? { ...s, status: 'done', completedAt: timeLabel } : s
        ),
        feedingLogs: [newLog, ...state.feedingLogs],
        inventory: updatedInventory,
      };
    }

    case 'ADD_FEED_LOG': {
      const log = action.payload;
      const updatedInventory = state.inventory.map((inv) =>
        inv.id === log.inventoryId || inv.name === log.feedType
          ? { ...inv, quantity: Math.max(0, Number((inv.quantity - log.quantityKg).toFixed(1))) }
          : inv
      );
      return {
        ...state,
        feedingLogs: [log, ...state.feedingLogs],
        inventory: updatedInventory,
      };
    }

    case 'RESET_DAILY_SCHEDULE':
      return {
        ...state,
        feedingSchedule: state.feedingSchedule.map((s) => ({
          ...s,
          status: 'pending',
          completedAt: null,
        })),
      };

    case 'ADD_SCHEDULE_ITEM':
      return {
        ...state,
        feedingSchedule: [...state.feedingSchedule, action.payload].sort((a, b) =>
          a.time.localeCompare(b.time)
        ),
      };

    case 'DELETE_SCHEDULE_ITEM':
      return {
        ...state,
        feedingSchedule: state.feedingSchedule.filter((s) => s.id !== action.payload),
      };

    case 'ADD_INVENTORY_ITEM':
      return { ...state, inventory: [action.payload, ...state.inventory] };

    case 'UPDATE_INVENTORY_ITEM':
      return {
        ...state,
        inventory: state.inventory.map((item) =>
          item.id === action.payload.id ? { ...item, ...action.payload } : item
        ),
      };

    case 'ADJUST_INVENTORY':
      return {
        ...state,
        inventory: state.inventory.map((item) =>
          item.id === action.payload.id
            ? {
                ...item,
                quantity: Math.max(0, Number((item.quantity + action.payload.delta).toFixed(1))),
                lastRestocked:
                  action.payload.delta > 0
                    ? new Date().toISOString().slice(0, 10)
                    : item.lastRestocked,
              }
            : item
        ),
      };

    case 'DELETE_INVENTORY_ITEM':
      return {
        ...state,
        inventory: state.inventory.filter((item) => item.id !== action.payload),
      };

    case 'ADD_HARVEST':
      return { ...state, harvests: [action.payload, ...state.harvests] };

    case 'UPDATE_HARVEST':
      return {
        ...state,
        harvests: state.harvests.map((h) =>
          h.id === action.payload.id ? { ...h, ...action.payload } : h
        ),
      };

    case 'DELETE_HARVEST':
      return {
        ...state,
        harvests: state.harvests.filter((h) => h.id !== action.payload),
      };

    case 'ADD_TASK':
      return { ...state, tasks: [action.payload, ...state.tasks] };

    case 'TOGGLE_TASK':
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.payload ? { ...t, completed: !t.completed } : t
        ),
      };

    case 'DELETE_TASK':
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.payload),
      };

    case 'RESOLVE_ALERT':
      return {
        ...state,
        resolvedAlerts: [...new Set([...state.resolvedAlerts, action.payload])],
      };

    case 'RESTORE_ALERTS':
      return { ...state, resolvedAlerts: [] };

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: {
          ...state.settings,
          ...action.payload,
          thresholds: {
            ...state.settings.thresholds,
            ...(action.payload.thresholds || {}),
          },
        },
      };

    case 'IMPORT_DATA':
      return action.payload;

    case 'RESET_DEMO':
      return INITIAL_STATE;

    default:
      return state;
  }
}

const FarmContext = createContext(null);

export function FarmProvider({ children }) {
  const [state, dispatch] = useReducer(farmReducer, undefined, loadInitialState);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const notify = (message, type = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Auto-generated smart alerts from live pond water params and inventory
  const alerts = useMemo(() => {
    const list = [];
    const { thresholds } = state.settings;

    state.ponds.forEach((pond) => {
      if (pond.status === 'maintenance') return;
      const evalResult = evaluateWaterReading(pond.waterParams, thresholds);
      evalResult.issues.forEach((issue, idx) => {
        const id = `water-${pond.id}-${idx}`;
        if (state.resolvedAlerts.includes(id)) return;
        list.push({
          id,
          category: 'Water Quality',
          severity: issue.level,
          title: `${pond.name}: ${issue.msg}`,
          detail: `Recorded ${pond.lastUpdated ? new Date(pond.lastUpdated).toLocaleDateString() : 'today'} • Caretaker: ${pond.caretaker}`,
          pondId: pond.id,
          targetPage: 'water-quality',
        });
      });

      if (pond.status === 'harvest_ready') {
        const id = `harvest-${pond.id}`;
        if (!state.resolvedAlerts.includes(id)) {
          list.push({
            id,
            category: 'Harvest',
            severity: 'info',
            title: `${pond.name} is ready for harvest`,
            detail: `${pond.species} • Estimated biomass: ${pond.biomassKg.toLocaleString()} kg`,
            pondId: pond.id,
            targetPage: 'harvests',
          });
        }
      }
    });

    state.inventory.forEach((item) => {
      if (item.quantity <= item.reorderLevel) {
        const id = `stock-${item.id}`;
        if (state.resolvedAlerts.includes(id)) return;
        list.push({
          id,
          category: 'Inventory',
          severity: item.quantity <= item.reorderLevel * 0.5 ? 'critical' : 'warning',
          title: `Low stock: ${item.name}`,
          detail: `${item.quantity} ${item.unit} remaining (reorder level: ${item.reorderLevel} ${item.unit})`,
          targetPage: 'inventory',
        });
      }
    });

    const severityOrder = { critical: 0, warning: 1, info: 2 };
    return list.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
  }, [state.ponds, state.inventory, state.settings, state.resolvedAlerts]);

  const value = {
    state,
    dispatch,
    alerts,
    toasts,
    notify,
    dismissToast,
  };

  return <FarmContext.Provider value={value}>{children}</FarmContext.Provider>;
}

export function useFarm() {
  const ctx = useContext(FarmContext);
  if (!ctx) throw new Error('useFarm must be used inside FarmProvider');
  return ctx;
}
