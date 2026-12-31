import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { INITIAL_STATE } from '../data/seedData';
import { evaluateWaterReading, generateId } from '../utils/formatters';
import { getOxygenCondition } from '../components/ui/OxygenStatusIndicator';
import { playOxygenAlertChime } from '../utils/alertSound';
import { isFirebaseConfigured } from '../lib/firebase';
import { saveFarmState, subscribeToFarmState } from '../services/firestoreService';

const STORAGE_KEY = 'aquaflow_farm_state_v1';

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...INITIAL_STATE,
      ...parsed,
      oxygenAlerts: Array.isArray(parsed.oxygenAlerts) ? parsed.oxygenAlerts : [],
      healthRecords: Array.isArray(parsed.healthRecords)
        ? parsed.healthRecords
        : INITIAL_STATE.healthRecords,
      readNotifications: Array.isArray(parsed.readNotifications) ? parsed.readNotifications : [],
      dismissedNotifications: Array.isArray(parsed.dismissedNotifications)
        ? parsed.dismissedNotifications
        : [],
      fishStockLots: Array.isArray(parsed.fishStockLots)
        ? parsed.fishStockLots
        : INITIAL_STATE.fishStockLots,
      growthSamples: Array.isArray(parsed.growthSamples)
        ? parsed.growthSamples
        : INITIAL_STATE.growthSamples,
      farmCosts: Array.isArray(parsed.farmCosts)
        ? parsed.farmCosts
        : INITIAL_STATE.farmCosts,
      staff: Array.isArray(parsed.staff) ? parsed.staff : INITIAL_STATE.staff,
      populationLogs: Array.isArray(parsed.populationLogs)
        ? parsed.populationLogs
        : INITIAL_STATE.populationLogs,
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings || {}),
        alertSound: parsed.settings?.alertSound ?? true,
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
      const { scheduleId, actualQty, appetite = 'high', note = '' } = action.payload;
      const item = state.feedingSchedule.find((s) => s.id === scheduleId);
      if (!item || item.status === 'done') return state;

      const qtyUsed = actualQty !== undefined ? Number(actualQty) : item.quantityKg;
      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const pond = state.ponds.find((p) => p.id === item.pondId);

      const newLog = {
        id: generateId('fl'),
        pondId: item.pondId,
        date: now.toISOString().slice(0, 10),
        time: timeLabel,
        feedType: item.feedType,
        quantityKg: qtyUsed,
        appetite,
        note: note || `Scheduled slot (${item.time})`,
        recordedBy: pond?.caretaker || state.settings.manager,
      };

      const updatedInventory = state.inventory.map((inv) =>
        inv.id === item.inventoryId || inv.name === item.feedType
          ? { ...inv, quantity: Math.max(0, Number((inv.quantity - qtyUsed).toFixed(1))) }
          : inv
      );

      return {
        ...state,
        feedingSchedule: state.feedingSchedule.map((s) =>
          s.id === scheduleId
            ? { ...s, status: 'done', completedAt: timeLabel, actualQty: qtyUsed }
            : s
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

    case 'UPDATE_SCHEDULE_ITEM':
      return {
        ...state,
        feedingSchedule: state.feedingSchedule
          .map((s) => (s.id === action.payload.id ? { ...s, ...action.payload } : s))
          .sort((a, b) => a.time.localeCompare(b.time)),
      };

    case 'DELETE_SCHEDULE_ITEM':
      return {
        ...state,
        feedingSchedule: state.feedingSchedule.filter((s) => s.id !== action.payload),
      };

    case 'DELETE_FEED_LOG':
      return {
        ...state,
        feedingLogs: state.feedingLogs.filter((l) => l.id !== action.payload),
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

    case 'ADD_FISH_STOCK_LOT':
      return {
        ...state,
        fishStockLots: [action.payload, ...(state.fishStockLots || [])],
      };

    case 'UPDATE_FISH_STOCK_LOT':
      return {
        ...state,
        fishStockLots: (state.fishStockLots || []).map((l) =>
          l.id === action.payload.id ? { ...l, ...action.payload } : l
        ),
      };

    case 'ADJUST_FISH_STOCK_LOT':
      return {
        ...state,
        fishStockLots: (state.fishStockLots || []).map((l) => {
          if (l.id !== action.payload.id) return l;
          const nextQty = Math.max(0, l.availableQty + action.payload.delta);
          return {
            ...l,
            availableQty: nextQty,
            status: nextQty === 0 ? 'out_of_stock' : nextQty <= l.reorderLevel ? 'low_stock' : 'available',
          };
        }),
      };

    case 'DELETE_FISH_STOCK_LOT':
      return {
        ...state,
        fishStockLots: (state.fishStockLots || []).filter((l) => l.id !== action.payload),
      };

    case 'ADD_GROWTH_SAMPLE': {
      const sample = action.payload;
      const updatedPonds = state.ponds.map((p) => {
        if (p.id !== sample.pondId) return p;
        const nextAvgG = Number(sample.avgWeightG) || p.avgWeightG;
        const nextBiomass = Math.round(((p.fishCount || 0) * nextAvgG) / 1000);
        return {
          ...p,
          avgWeightG: nextAvgG,
          biomassKg: nextBiomass,
          lastUpdated: new Date().toISOString(),
        };
      });
      return {
        ...state,
        ponds: updatedPonds,
        growthSamples: [sample, ...(state.growthSamples || [])],
      };
    }

    case 'DELETE_GROWTH_SAMPLE':
      return {
        ...state,
        growthSamples: (state.growthSamples || []).filter((s) => s.id !== action.payload),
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

    case 'ADD_FARM_COST':
      return {
        ...state,
        farmCosts: [action.payload, ...(state.farmCosts || [])],
      };

    case 'UPDATE_FARM_COST':
      return {
        ...state,
        farmCosts: (state.farmCosts || []).map((c) =>
          c.id === action.payload.id ? { ...c, ...action.payload } : c
        ),
      };

    case 'DELETE_FARM_COST':
      return {
        ...state,
        farmCosts: (state.farmCosts || []).filter((c) => c.id !== action.payload),
      };

    case 'ADD_STAFF':
      return {
        ...state,
        staff: [action.payload, ...(state.staff || [])],
      };

    case 'UPDATE_STAFF':
      return {
        ...state,
        staff: (state.staff || []).map((m) =>
          m.id === action.payload.id ? { ...m, ...action.payload } : m
        ),
      };

    case 'DELETE_STAFF':
      return {
        ...state,
        staff: (state.staff || []).filter((m) => m.id !== action.payload),
      };

    case 'RECORD_POPULATION_EVENT': {
      const ev = action.payload;
      const nowIso = new Date().toISOString();
      let updatedPonds = [...state.ponds];
      let updatedHarvests = state.harvests;

      if (ev.type === 'stocking') {
        updatedPonds = updatedPonds.map((p) => {
          if (p.id !== ev.pondId) return p;
          const prevCount = p.fishCount || 0;
          const prevBiomass = p.biomassKg || 0;
          const addedCount = Number(ev.count) || 0;
          const addedWeightG = Number(ev.avgWeightG) || 0;
          const addedBiomass = (addedCount * addedWeightG) / 1000;
          const nextCount = prevCount + addedCount;
          const nextBiomass = Math.round(prevBiomass + addedBiomass);
          const nextAvgG = nextCount > 0 ? Math.round((nextBiomass * 1000) / nextCount) : addedWeightG;
          return {
            ...p,
            species: ev.species || p.species,
            fishCount: nextCount,
            avgWeightG: nextAvgG,
            biomassKg: nextBiomass,
            stockDate: p.stockDate || ev.date,
            status: p.status === 'maintenance' ? 'active' : p.status,
            lastUpdated: nowIso,
          };
        });
      } else if (ev.type === 'growth') {
        updatedPonds = updatedPonds.map((p) => {
          if (p.id !== ev.pondId) return p;
          const mortality = Math.max(0, Number(ev.mortalityCount) || 0);
          const nextCount = Math.max(0, (p.fishCount || 0) - mortality);
          const nextAvgG = Number(ev.avgWeightG) || p.avgWeightG;
          const nextBiomass = Math.round((nextCount * nextAvgG) / 1000);
          const nextSurvival =
            ev.survivalRate !== undefined && ev.survivalRate !== ''
              ? Number(ev.survivalRate)
              : p.survivalRate;
          return {
            ...p,
            fishCount: nextCount,
            avgWeightG: nextAvgG,
            biomassKg: nextBiomass,
            survivalRate: nextSurvival,
            lastUpdated: nowIso,
          };
        });
      } else if (ev.type === 'transfer') {
        const moveCount = Math.max(0, Number(ev.count) || 0);
        const sourcePond = updatedPonds.find((p) => p.id === ev.pondId);
        const actualMove = sourcePond ? Math.min(moveCount, sourcePond.fishCount) : moveCount;
        const moveAvgG = Number(ev.avgWeightG) || sourcePond?.avgWeightG || 0;
        const moveBiomassKg = (actualMove * moveAvgG) / 1000;

        updatedPonds = updatedPonds.map((p) => {
          if (p.id === ev.pondId) {
            const nextCount = Math.max(0, p.fishCount - actualMove);
            const nextBiomass = Math.round((nextCount * p.avgWeightG) / 1000);
            return { ...p, fishCount: nextCount, biomassKg: nextBiomass, lastUpdated: nowIso };
          }
          if (p.id === ev.toPondId) {
            const prevBiomass = p.biomassKg || 0;
            const nextCount = (p.fishCount || 0) + actualMove;
            const nextBiomass = Math.round(prevBiomass + moveBiomassKg);
            const nextAvgG =
              nextCount > 0 ? Math.round((nextBiomass * 1000) / nextCount) : moveAvgG;
            return {
              ...p,
              species: p.fishCount === 0 && sourcePond ? sourcePond.species : p.species,
              fishCount: nextCount,
              avgWeightG: nextAvgG,
              biomassKg: nextBiomass,
              stockDate: p.stockDate || ev.date,
              status: p.status === 'maintenance' ? 'active' : p.status,
              lastUpdated: nowIso,
            };
          }
          return p;
        });
      } else if (ev.type === 'harvest') {
        const hCount = Math.max(0, Number(ev.count) || 0);
        const hWeightKg = Number(ev.weightKg) || 0;
        const hAvgG = Number(ev.avgWeightG) || 0;
        const hPrice = Number(ev.pricePerKg) || 0;
        const hRevenue = Number(ev.revenue) || Math.round(hWeightKg * hPrice);

        updatedPonds = updatedPonds.map((p) => {
          if (p.id !== ev.pondId) return p;
          const nextCount = Math.max(0, p.fishCount - hCount);
          const nextBiomass = Math.max(0, Math.round(p.biomassKg - hWeightKg));
          return {
            ...p,
            fishCount: nextCount,
            biomassKg: nextBiomass,
            status: nextCount === 0 ? 'maintenance' : p.status,
            lastUpdated: nowIso,
          };
        });

        updatedHarvests = [
          {
            id: generateId('hrv'),
            pondId: ev.pondId,
            species: ev.species,
            date: ev.date,
            weightKg: hWeightKg,
            avgWeightG: hAvgG,
            pricePerKg: hPrice,
            revenue: hRevenue,
            buyer: ev.buyer || 'Direct Buyer',
            grade: ev.grade || 'A',
          },
          ...updatedHarvests,
        ];
      }

      return {
        ...state,
        ponds: updatedPonds,
        harvests: updatedHarvests,
        populationLogs: [ev, ...(state.populationLogs || [])],
      };
    }

    case 'DELETE_POPULATION_LOG':
      return {
        ...state,
        populationLogs: (state.populationLogs || []).filter((l) => l.id !== action.payload),
      };

    case 'ADD_HEALTH_RECORD':
      return {
        ...state,
        healthRecords: [action.payload, ...(state.healthRecords || [])],
      };

    case 'UPDATE_HEALTH_RECORD':
      return {
        ...state,
        healthRecords: (state.healthRecords || []).map((r) =>
          r.id === action.payload.id ? { ...r, ...action.payload } : r
        ),
      };

    case 'ADD_TREATMENT_STEP': {
      const { recordId, treatment, deductQty = 0 } = action.payload;
      const updatedInventory =
        treatment.inventoryId && deductQty > 0
          ? state.inventory.map((inv) =>
              inv.id === treatment.inventoryId
                ? { ...inv, quantity: Math.max(0, Number((inv.quantity - deductQty).toFixed(1))) }
                : inv
            )
          : state.inventory;

      return {
        ...state,
        inventory: updatedInventory,
        healthRecords: (state.healthRecords || []).map((r) =>
          r.id === recordId
            ? { ...r, treatments: [treatment, ...(r.treatments || [])] }
            : r
        ),
      };
    }

    case 'DELETE_HEALTH_RECORD':
      return {
        ...state,
        healthRecords: (state.healthRecords || []).filter((r) => r.id !== action.payload),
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

    case 'UPSERT_OXYGEN_ALERT': {
      const { pondId, pondCode, pondName, doValue, safeLimit, condition, source } = action.payload;
      const list = state.oxygenAlerts || [];
      const existingIdx = list.findIndex((a) => a.pondId === pondId && a.status === 'active');
      const nowIso = new Date().toISOString();

      if (existingIdx >= 0) {
        const current = list[existingIdx];
        const updated = {
          ...current,
          doValue,
          safeLimit,
          condition,
          source: source || current.source,
          updatedAt: nowIso,
          acknowledged: current.condition === condition ? current.acknowledged : false,
        };
        const nextList = [...list];
        nextList[existingIdx] = updated;
        return { ...state, oxygenAlerts: nextList };
      }

      const newAlert = {
        id: generateId('ox'),
        pondId,
        pondCode,
        pondName,
        doValue,
        safeLimit,
        condition,
        source: source || 'Live Monitor',
        status: 'active',
        acknowledged: false,
        triggeredAt: nowIso,
        updatedAt: nowIso,
        recoveredAt: null,
      };
      return {
        ...state,
        oxygenAlerts: [newAlert, ...list].slice(0, 50),
      };
    }

    case 'RESOLVE_OXYGEN_ALERT_BY_POND': {
      const { pondId, doValue } = action.payload;
      const nowIso = new Date().toISOString();
      return {
        ...state,
        oxygenAlerts: (state.oxygenAlerts || []).map((a) =>
          a.pondId === pondId && a.status === 'active'
            ? { ...a, status: 'recovered', recoveredAt: nowIso, recoveredDo: doValue }
            : a
        ),
      };
    }

    case 'ACK_OXYGEN_ALERT':
      return {
        ...state,
        oxygenAlerts: (state.oxygenAlerts || []).map((a) =>
          a.id === action.payload ? { ...a, acknowledged: true } : a
        ),
      };

    case 'ACK_ALL_OXYGEN_ALERTS':
      return {
        ...state,
        oxygenAlerts: (state.oxygenAlerts || []).map((a) =>
          a.status === 'active' ? { ...a, acknowledged: true } : a
        ),
      };

    case 'CLEAR_RECOVERED_OXYGEN_ALERTS':
      return {
        ...state,
        oxygenAlerts: (state.oxygenAlerts || []).filter((a) => a.status === 'active'),
      };

    case 'MARK_NOTIF_READ':
      return {
        ...state,
        readNotifications: [...new Set([...(state.readNotifications || []), action.payload])],
      };

    case 'MARK_ALL_NOTIFS_READ':
      return {
        ...state,
        readNotifications: [...new Set([...(state.readNotifications || []), ...action.payload])],
      };

    case 'DISMISS_NOTIF':
      return {
        ...state,
        dismissedNotifications: [
          ...new Set([...(state.dismissedNotifications || []), action.payload]),
        ],
      };

    case 'RESTORE_NOTIFS':
      return {
        ...state,
        dismissedNotifications: [],
        readNotifications: [],
      };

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
  const [cloudSession, setCloudSession] = useState(null); // { uid, farmId, provider }
  const [syncStatus, setSyncStatus] = useState(isFirebaseConfigured ? 'offline' : 'local');
  const skipNextCloudWrite = useRef(false);
  const hydratedFarmRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Real-time Firestore listener when Firebase is configured & user is signed in
  useEffect(() => {
    if (!isFirebaseConfigured || !cloudSession?.farmId || cloudSession.provider !== 'firebase') {
      hydratedFarmRef.current = null;
      setSyncStatus(isFirebaseConfigured ? 'offline' : 'local');
      return;
    }

    const { farmId, uid } = cloudSession;
    setSyncStatus('syncing');
    hydratedFarmRef.current = null;

    const unsubscribe = subscribeToFarmState(
      farmId,
      (remoteState) => {
        if (remoteState) {
          skipNextCloudWrite.current = true;
          dispatch({
            type: 'IMPORT_DATA',
            payload: {
              ...INITIAL_STATE,
              ...remoteState,
              settings: {
                ...INITIAL_STATE.settings,
                ...(remoteState.settings || {}),
                thresholds: {
                  ...INITIAL_STATE.settings.thresholds,
                  ...(remoteState.settings?.thresholds || {}),
                },
              },
            },
          });
          hydratedFarmRef.current = farmId;
          setSyncStatus('synced');
        } else if (hydratedFarmRef.current !== farmId) {
          // Seed initial farm state into Firestore on first login for this farm
          hydratedFarmRef.current = farmId;
          saveFarmState(farmId, state, uid)
            .then(() => setSyncStatus('synced'))
            .catch(() => setSyncStatus('error'));
        }
      },
      () => setSyncStatus('error')
    );

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudSession?.farmId, cloudSession?.uid, cloudSession?.provider]);

  // Debounced Firestore write when local state changes
  useEffect(() => {
    if (
      !isFirebaseConfigured ||
      !cloudSession?.farmId ||
      cloudSession.provider !== 'firebase' ||
      hydratedFarmRef.current !== cloudSession.farmId
    ) {
      return;
    }
    if (skipNextCloudWrite.current) {
      skipNextCloudWrite.current = false;
      return;
    }

    setSyncStatus('syncing');
    const timer = setTimeout(() => {
      saveFarmState(cloudSession.farmId, state, cloudSession.uid)
        .then(() => setSyncStatus('synced'))
        .catch(() => setSyncStatus('error'));
    }, 650);

    return () => clearTimeout(timer);
  }, [state, cloudSession]);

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

  // Automatically sync pond baseline DO readings with persistent oxygenAlerts whenever ponds or thresholds change
  useEffect(() => {
    const { thresholds } = state.settings;
    state.ponds.forEach((pond) => {
      if (pond.status === 'maintenance') return;
      const doVal = pond.waterParams.dissolvedOxygen;
      const condition = getOxygenCondition(doVal, thresholds);
      const existingActive = (state.oxygenAlerts || []).find(
        (a) => a.pondId === pond.id && a.status === 'active'
      );

      if (condition === 'low' || condition === 'critical') {
        if (!existingActive || existingActive.condition !== condition) {
          dispatch({
            type: 'UPSERT_OXYGEN_ALERT',
            payload: {
              pondId: pond.id,
              pondCode: pond.code,
              pondName: pond.name,
              doValue: doVal,
              safeLimit: thresholds.doMin,
              condition,
              source: 'Sensor Reading',
            },
          });
        }
      } else if (existingActive && existingActive.source !== 'Live Stream') {
        dispatch({
          type: 'RESOLVE_OXYGEN_ALERT_BY_POND',
          payload: { pondId: pond.id, doValue: doVal },
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ponds, state.settings.thresholds.doMin, state.settings.thresholds.doCritical]);

  const triggerOxygenAlert = ({ pond, doValue, condition, source = 'Live Stream' }) => {
    dispatch({
      type: 'UPSERT_OXYGEN_ALERT',
      payload: {
        pondId: pond.id,
        pondCode: pond.code,
        pondName: pond.name,
        doValue,
        safeLimit: state.settings.thresholds.doMin,
        condition,
        source,
      },
    });
    notify(
      `${condition === 'critical' ? 'CRITICAL' : 'LOW'} Oxygen Alert: ${pond.code} dropped to ${Number(doValue).toFixed(1)} mg/L (limit: ${state.settings.thresholds.doMin} mg/L)`,
      'error'
    );
    if (state.settings.alertSound) {
      playOxygenAlertChime(condition);
    }
  };

  const resolveOxygenAlertByPond = (pond, doValue) => {
    dispatch({
      type: 'RESOLVE_OXYGEN_ALERT_BY_POND',
      payload: { pondId: pond.id, doValue },
    });
    notify(`${pond.code} oxygen recovered to Normal (${Number(doValue).toFixed(1)} mg/L)`, 'success');
  };

  const activeOxygenAlerts = useMemo(
    () => (state.oxygenAlerts || []).filter((a) => a.status === 'active' && !a.acknowledged),
    [state.oxygenAlerts]
  );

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

  // Unified Automatic Notifications (Pond Alerts + Maintenance Reminders + Health Follow-Ups + Stock + Harvest)
  const notifications = useMemo(() => {
    const items = [];
    const dismissed = state.dismissedNotifications || [];
    const readIds = state.readNotifications || [];
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayMs = new Date(todayStr).getTime();

    const add = (n) => {
      if (dismissed.includes(n.id)) return;
      items.push({ ...n, read: readIds.includes(n.id) });
    };

    // 1. Water Quality & Inventory Alerts
    alerts.forEach((a) => {
      add({
        id: `notif-${a.id}`,
        group: a.category === 'Inventory' ? 'stock' : a.category === 'Harvest' ? 'harvest' : 'alerts',
        category: a.category,
        severity: a.severity,
        title: a.title,
        detail: a.detail,
        targetPage: a.targetPage,
      });
    });

    // 2. Maintenance & Operational Task Reminders
    state.tasks.forEach((task) => {
      if (task.completed) return;
      const dueMs = task.dueDate ? new Date(task.dueDate).getTime() : null;
      const diffDays = dueMs !== null ? Math.round((dueMs - todayMs) / 86400000) : null;
      if (diffDays !== null && diffDays <= 2) {
        const pond = state.ponds.find((p) => p.id === task.pondId);
        const timing =
          diffDays < 0
            ? `Overdue by ${Math.abs(diffDays)}d`
            : diffDays === 0
              ? 'Due today'
              : `Due in ${diffDays}d`;
        add({
          id: `notif-task-${task.id}`,
          group: 'maintenance',
          category: 'Maintenance',
          severity: diffDays < 0 ? 'critical' : diffDays === 0 || task.priority === 'high' ? 'warning' : 'info',
          title: `${timing}: ${task.title}`,
          detail: `${pond ? `${pond.code} · ` : ''}Assigned to ${task.assignee} · Priority: ${task.priority}`,
          targetPage: 'alerts',
        });
      }
    });

    // Ponds currently in maintenance
    state.ponds
      .filter((p) => p.status === 'maintenance')
      .forEach((p) => {
        add({
          id: `notif-maint-pond-${p.id}`,
          group: 'maintenance',
          category: 'Maintenance',
          severity: 'info',
          title: `${p.name} is offline for maintenance`,
          detail: `Caretaker: ${p.caretaker} · Mark active once ready to restock.`,
          targetPage: 'ponds',
        });
      });

    // 3. Fish Health Follow-Up Reminders
    (state.healthRecords || []).forEach((rec) => {
      if (rec.status === 'resolved') return;
      const pond = state.ponds.find((p) => p.id === rec.pondId);
      const fuMs = rec.followUpDate ? new Date(rec.followUpDate).getTime() : null;
      const diffDays = fuMs !== null ? Math.round((fuMs - todayMs) / 86400000) : null;

      if (rec.severity === 'critical' || rec.severity === 'high' || (diffDays !== null && diffDays <= 3)) {
        const timing =
          diffDays === null
            ? 'Active case'
            : diffDays < 0
              ? `Follow-up overdue (${Math.abs(diffDays)}d)`
              : diffDays === 0
                ? 'Follow-up today'
                : `Follow-up in ${diffDays}d`;
        add({
          id: `notif-health-${rec.id}`,
          group: 'health',
          category: 'Fish Health',
          severity: rec.severity === 'critical' || (diffDays !== null && diffDays < 0) ? 'critical' : 'warning',
          title: `${pond?.code || 'Pond'} — ${rec.disease}`,
          detail: `${timing} · ${rec.symptoms?.slice(0, 2).join(', ') || rec.category}`,
          targetPage: 'health',
        });
      }
    });

    // 4. Pending Daily Feeding Reminder
    const pendingFeeds = state.feedingSchedule.filter((s) => s.status === 'pending');
    if (pendingFeeds.length > 0) {
      add({
        id: `notif-feed-pending-${todayStr}`,
        group: 'maintenance',
        category: 'Feeding Reminder',
        severity: 'info',
        title: `${pendingFeeds.length} feeding session${pendingFeeds.length === 1 ? '' : 's'} remaining today`,
        detail: `Next scheduled at ${pendingFeeds[0].time} (${pendingFeeds[0].quantityKg} kg ${pendingFeeds[0].feedType})`,
        targetPage: 'feeding',
      });
    }

    // 5. Upcoming Target Harvest Reminder (within 7 days)
    state.ponds.forEach((p) => {
      if (!p.targetHarvestDate || p.status === 'maintenance' || p.status === 'harvest_ready') return;
      const diffDays = Math.round((new Date(p.targetHarvestDate).getTime() - todayMs) / 86400000);
      if (diffDays >= 0 && diffDays <= 7) {
        add({
          id: `notif-harvest-soon-${p.id}`,
          group: 'harvest',
          category: 'Harvest',
          severity: 'info',
          title: `Upcoming harvest: ${p.name}`,
          detail: `Target date in ${diffDays}d (${p.targetHarvestDate}) · Est. ${p.biomassKg.toLocaleString()} kg`,
          targetPage: 'harvests',
        });
      }
    });

    const severityOrder = { critical: 0, warning: 1, info: 2 };
    return items.sort((a, b) => {
      if (a.read !== b.read) return a.read ? 1 : -1;
      return severityOrder[a.severity] - severityOrder[b.severity];
    });
  }, [
    alerts,
    state.tasks,
    state.ponds,
    state.healthRecords,
    state.feedingSchedule,
    state.readNotifications,
    state.dismissedNotifications,
  ]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Send browser desktop notification if opted in & permitted
  const sendDesktopNotification = (title, body) => {
    try {
      if (
        state.settings.browserNotifications &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(title, { body });
      }
    } catch {
      // Ignore browser notification errors
    }
  };

  // Update triggerOxygenAlert to also dispatch browser notification
  const triggerOxygenAlertWithPush = (args) => {
    triggerOxygenAlert(args);
    sendDesktopNotification(
      `${args.condition === 'critical' ? 'CRITICAL' : 'Low'} Oxygen Alert — ${args.pond.code}`,
      `${args.pond.name} dropped to ${Number(args.doValue).toFixed(1)} mg/L (safe min: ${state.settings.thresholds.doMin} mg/L).`
    );
  };

  // Automatically surface one gentle summary toast on mount if urgent unread items exist
  useEffect(() => {
    const key = 'aquaflow_startup_notif_shown';
    if (sessionStorage.getItem(key)) return;
    const urgent = notifications.filter(
      (n) => !n.read && (n.severity === 'critical' || n.severity === 'warning')
    );
    if (urgent.length > 0) {
      sessionStorage.setItem(key, '1');
      notify(
        `${urgent.length} important pond alert${urgent.length === 1 ? '' : 's'} / reminder${urgent.length === 1 ? '' : 's'} need attention`,
        'info'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = {
    state,
    dispatch,
    alerts,
    notifications,
    unreadNotificationCount,
    activeOxygenAlerts,
    triggerOxygenAlert: triggerOxygenAlertWithPush,
    resolveOxygenAlertByPond,
    sendDesktopNotification,
    syncStatus,
    setCloudSession,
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
