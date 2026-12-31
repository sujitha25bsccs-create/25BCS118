import { useMemo, useState } from 'react';
import { Minus, Package, Plus, Trash2 } from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/SearchInput';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import { formatCurrency, formatDate, generateId } from '../utils/formatters';

const CATEGORIES = ['All', 'Feed', 'Medicine', 'Equipment'];

export function Inventory() {
  const { state, dispatch, notify } = useFarm();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    name: '',
    category: 'Feed',
    quantity: 100,
    unit: 'kg',
    reorderLevel: 50,
    unitCost: 1.5,
    supplier: '',
  });

  const filtered = useMemo(() => {
    return state.inventory.filter((item) => {
      const matchCat = category === 'All' || item.category === category;
      const q = search.toLowerCase();
      const matchQ =
        !q || item.name.toLowerCase().includes(q) || item.supplier.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [state.inventory, category, search]);

  const lowStockCount = state.inventory.filter((i) => i.quantity <= i.reorderLevel).length;
  const totalValue = state.inventory.reduce((s, i) => s + i.quantity * i.unitCost, 0);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    dispatch({
      type: 'ADD_INVENTORY_ITEM',
      payload: {
        id: generateId('inv'),
        ...form,
        quantity: Number(form.quantity),
        reorderLevel: Number(form.reorderLevel),
        unitCost: Number(form.unitCost),
        supplier: form.supplier.trim() || 'Local Supplier',
        lastRestocked: new Date().toISOString().slice(0, 10),
      },
    });
    notify(`Added ${form.name} to inventory`);
    setModalOpen(false);
    setForm({
      name: '',
      category: 'Feed',
      quantity: 100,
      unit: 'kg',
      reorderLevel: 50,
      unitCost: 1.5,
      supplier: '',
    });
  };

  const adjust = (item, delta) => {
    dispatch({ type: 'ADJUST_INVENTORY', payload: { id: item.id, delta } });
    notify(
      `${delta > 0 ? 'Restocked' : 'Used'} ${Math.abs(delta)} ${item.unit} of ${item.name}`,
      'info'
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search items or suppliers..."
            className="w-full sm:w-64"
          />
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-navy-800">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  category === cat
                    ? 'bg-aqua-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" /> Add Item
        </Button>
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500 dark:text-slate-400 px-1">
        <span>
          Total SKUs: <strong className="text-slate-800 dark:text-white">{state.inventory.length}</strong>
        </span>
        <span>
          Low Stock:{' '}
          <strong className={lowStockCount ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'}>
            {lowStockCount} items
          </strong>
        </span>
        <span>
          Stock Value:{' '}
          <strong className="text-slate-800 dark:text-white tabular-nums">
            {formatCurrency(totalValue, state.settings.currency)}
          </strong>
        </span>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const isLow = item.quantity <= item.reorderLevel;
          const isCrit = item.quantity <= item.reorderLevel * 0.5;
          const pct = Math.min(100, Math.round((item.quantity / Math.max(item.reorderLevel * 2.5, 1)) * 100));
          const step = item.unit === 'kg' ? 50 : item.unit === 'L' ? 5 : 1;

          return (
            <Card key={item.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-ocean-50 to-mint-100 dark:from-ocean-950 dark:to-mint-900/50 text-ocean-700 dark:text-mint-300 border border-sky-100 dark:border-ocean-800/60 flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.category} · {item.supplier}
                    </p>
                  </div>
                </div>
                <Badge variant={isCrit ? 'critical' : isLow ? 'warning' : 'optimal'}>
                  {isCrit ? 'Critical' : isLow ? 'Low Stock' : 'In Stock'}
                </Badge>
              </div>

              <div className="my-2">
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {item.quantity}{' '}
                    <span className="text-xs font-medium text-slate-500">{item.unit}</span>
                  </span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    Reorder at {item.reorderLevel} {item.unit}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-navy-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isCrit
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
                <span>
                  Unit cost: {formatCurrency(item.unitCost, state.settings.currency)}/{item.unit}
                </span>
                <span>Restocked {formatDate(item.lastRestocked)}</span>
              </div>

              <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => adjust(item, -step)}>
                    <Minus className="w-3.5 h-3.5" /> {step}
                  </Button>
                  <Button variant="soft" size="sm" onClick={() => adjust(item, step)}>
                    <Plus className="w-3.5 h-3.5" /> {step}
                  </Button>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:text-rose-600"
                  onClick={() => setDeleteTarget(item)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Inventory Item">
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Item Name *">
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Sinking Grower Pellets 3mm"
              required
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Category">
              <select
                className={selectClass}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option>Feed</option>
                <option>Medicine</option>
                <option>Equipment</option>
              </select>
            </FormField>
            <FormField label="Unit">
              <select
                className={selectClass}
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              >
                <option value="kg">kg</option>
                <option value="L">L</option>
                <option value="pcs">pcs</option>
                <option value="bags">bags</option>
              </select>
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Initial Qty">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </FormField>
            <FormField label="Reorder Level">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={form.reorderLevel}
                onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
              />
            </FormField>
            <FormField label="Unit Cost">
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputClass}
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
              />
            </FormField>
          </div>
          <FormField label="Supplier">
            <input
              className={inputClass}
              value={form.supplier}
              onChange={(e) => setForm({ ...form, supplier: e.target.value })}
              placeholder="e.g., AquaNutri Co."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Item</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete inventory item?"
        message={`Remove "${deleteTarget?.name}" from stock tracking?`}
        confirmText="Delete"
        onConfirm={() => {
          dispatch({ type: 'DELETE_INVENTORY_ITEM', payload: deleteTarget.id });
          notify(`Removed ${deleteTarget.name}`, 'info');
        }}
      />
    </div>
  );
}
