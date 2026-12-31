import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardPlus,
  Download,
  Eye,
  HeartPulse,
  Pill,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  X,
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
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/SearchInput';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import {
  exportToCSV,
  formatDate,
  formatNumber,
  generateId,
} from '../utils/formatters';

const DISEASE_CATEGORIES = ['Bacterial', 'Parasitic', 'Fungal', 'Viral', 'Environmental', 'Nutritional'];

const COMMON_SYMPTOMS = [
  'Lethargy',
  'Reduced feeding',
  'White spots on skin',
  'Frayed fins',
  'Reddish discoloration',
  'Rapid gill movement',
  'Surface flashing',
  'Erratic swimming',
  'Swollen abdomen',
  'Cloudy eyes',
];

const STATUS_BADGE = {
  active: { label: 'Active', variant: 'critical' },
  monitoring: { label: 'Monitoring', variant: 'warning' },
  resolved: { label: 'Resolved', variant: 'optimal' },
};

const SEVERITY_BADGE = {
  critical: { label: 'Critical', variant: 'critical' },
  high: { label: 'High', variant: 'warning' },
  medium: { label: 'Medium', variant: 'active' },
  low: { label: 'Low', variant: 'neutral' },
};

const PIE_COLORS = {
  active: '#f43f5e',
  monitoring: '#f59e0b',
  resolved: '#22c567',
};

export function FishHealth() {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const records = state.healthRecords || [];
  const medicineItems = state.inventory.filter((i) => i.category === 'Medicine');

  const [statusFilter, setStatusFilter] = useState('all');
  const [pondFilter, setPondFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Modals / Drawer
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedRecordId) || null,
    [records, selectedRecordId]
  );

  // New Case Form
  const [caseForm, setCaseForm] = useState({
    pondId: state.ponds[0]?.id || '',
    disease: '',
    category: 'Bacterial',
    severity: 'medium',
    status: 'active',
    symptoms: [],
    customSymptom: '',
    affectedEstimate: 50,
    dateObserved: new Date().toISOString().slice(0, 10),
    followUpDate: '',
    recordedBy: state.settings.manager,
    notes: '',
    initialMedication: '',
    initialDosage: '',
    initialMethod: 'Water application',
  });

  // New Treatment Entry Form
  const [txForm, setTxForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    inventoryId: '',
    medication: '',
    dosage: '',
    deductQty: 0,
    method: 'Water application',
    outcome: '',
    administeredBy: state.settings.manager,
  });

  const kpis = useMemo(() => {
    const active = records.filter((r) => r.status === 'active').length;
    const critical = records.filter(
      (r) => (r.severity === 'critical' || r.severity === 'high') && r.status !== 'resolved'
    ).length;
    const monitoring = records.filter((r) => r.status === 'monitoring').length;
    const resolved = records.filter((r) => r.status === 'resolved').length;
    const totalTreatments = records.reduce((s, r) => s + (r.treatments?.length || 0), 0);
    return { active, critical, monitoring, resolved, totalTreatments };
  }, [records]);

  const byCategoryChart = useMemo(() => {
    const map = {};
    records.forEach((r) => {
      map[r.category] = (map[r.category] || 0) + 1;
    });
    return Object.entries(map).map(([category, count]) => ({ category, count }));
  }, [records]);

  const statusChart = useMemo(() => {
    return ['active', 'monitoring', 'resolved']
      .map((key) => ({
        name: STATUS_BADGE[key].label,
        key,
        value: records.filter((r) => r.status === key).length,
      }))
      .filter((d) => d.value > 0);
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.toLowerCase();
    return [...records]
      .filter((r) => statusFilter === 'all' || r.status === statusFilter)
      .filter((r) => pondFilter === 'all' || r.pondId === pondFilter)
      .filter((r) => severityFilter === 'all' || r.severity === severityFilter)
      .filter((r) => {
        if (!q) return true;
        const pond = state.ponds.find((p) => p.id === r.pondId);
        return (
          r.disease.toLowerCase().includes(q) ||
          r.species.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          (r.symptoms || []).some((s) => s.toLowerCase().includes(q)) ||
          (r.notes || '').toLowerCase().includes(q) ||
          (pond?.name || '').toLowerCase().includes(q) ||
          (pond?.code || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.dateObserved.localeCompare(a.dateObserved));
  }, [records, statusFilter, pondFilter, severityFilter, search, state.ponds]);

  const toggleSymptom = (sym) => {
    setCaseForm((prev) => ({
      ...prev,
      symptoms: prev.symptoms.includes(sym)
        ? prev.symptoms.filter((s) => s !== sym)
        : [...prev.symptoms, sym],
    }));
  };

  const addCustomSymptom = () => {
    const clean = caseForm.customSymptom.trim();
    if (!clean) return;
    if (!caseForm.symptoms.includes(clean)) {
      setCaseForm((prev) => ({
        ...prev,
        symptoms: [...prev.symptoms, clean],
        customSymptom: '',
      }));
    } else {
      setCaseForm((prev) => ({ ...prev, customSymptom: '' }));
    }
  };

  const handleCreateCase = (e) => {
    e.preventDefault();
    if (!caseForm.disease.trim()) {
      notify('Enter a disease or condition name', 'error');
      return;
    }
    const pond = state.ponds.find((p) => p.id === caseForm.pondId);
    const treatments = caseForm.initialMedication.trim()
      ? [
          {
            id: generateId('tr'),
            date: caseForm.dateObserved,
            medication: caseForm.initialMedication.trim(),
            inventoryId: null,
            dosage: caseForm.initialDosage.trim() || 'As directed',
            method: caseForm.initialMethod,
            outcome: 'Initial treatment started',
            administeredBy: caseForm.recordedBy.trim() || state.settings.manager,
          },
        ]
      : [];

    const newRecord = {
      id: generateId('hlth'),
      pondId: caseForm.pondId,
      species: pond?.species || 'Mixed Stock',
      disease: caseForm.disease.trim(),
      category: caseForm.category,
      severity: caseForm.severity,
      status: caseForm.status,
      symptoms:
        caseForm.symptoms.length > 0 ? caseForm.symptoms : ['Under observation'],
      affectedEstimate: Number(caseForm.affectedEstimate) || 0,
      dateObserved: caseForm.dateObserved,
      followUpDate: caseForm.followUpDate,
      recordedBy: caseForm.recordedBy.trim() || state.settings.manager,
      notes: caseForm.notes.trim(),
      treatments,
    };

    dispatch({ type: 'ADD_HEALTH_RECORD', payload: newRecord });
    notify(`Logged health case: ${newRecord.disease}`);
    setCaseModalOpen(false);
    setCaseForm({
      pondId: state.ponds[0]?.id || '',
      disease: '',
      category: 'Bacterial',
      severity: 'medium',
      status: 'active',
      symptoms: [],
      customSymptom: '',
      affectedEstimate: 50,
      dateObserved: new Date().toISOString().slice(0, 10),
      followUpDate: '',
      recordedBy: state.settings.manager,
      notes: '',
      initialMedication: '',
      initialDosage: '',
      initialMethod: 'Water application',
    });
  };

  const handleUpdateStatus = (recordId, nextStatus) => {
    dispatch({
      type: 'UPDATE_HEALTH_RECORD',
      payload: { id: recordId, status: nextStatus },
    });
    notify(`Case marked as ${STATUS_BADGE[nextStatus].label}`, nextStatus === 'resolved' ? 'success' : 'info');
  };

  const handleAddTreatment = (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    const invItem = medicineItems.find((i) => i.id === txForm.inventoryId);
    const medName = txForm.medication.trim() || invItem?.name;
    if (!medName) {
      notify('Enter a medication or select one from inventory', 'error');
      return;
    }

    const treatment = {
      id: generateId('tr'),
      date: txForm.date,
      inventoryId: txForm.inventoryId || null,
      medication: medName,
      dosage: txForm.dosage.trim() || 'Standard dose',
      method: txForm.method,
      outcome: txForm.outcome.trim() || 'Administered as scheduled',
      administeredBy: txForm.administeredBy.trim() || state.settings.manager,
    };

    dispatch({
      type: 'ADD_TREATMENT_STEP',
      payload: {
        recordId: selectedRecord.id,
        treatment,
        deductQty: Number(txForm.deductQty) || 0,
      },
    });
    notify(
      Number(txForm.deductQty) > 0 && invItem
        ? `Treatment recorded & deducted ${txForm.deductQty} ${invItem.unit} from inventory`
        : 'Treatment step added to history'
    );
    setTxForm((prev) => ({
      ...prev,
      medication: '',
      dosage: '',
      deductQty: 0,
      outcome: '',
    }));
  };

  const handleExport = () => {
    const rows = filteredRecords.map((r) => ({
      DateObserved: r.dateObserved,
      Pond: state.ponds.find((p) => p.id === r.pondId)?.name || r.pondId,
      Species: r.species,
      Disease: r.disease,
      Category: r.category,
      Severity: r.severity,
      Status: r.status,
      Symptoms: (r.symptoms || []).join('; '),
      AffectedEstimate: r.affectedEstimate,
      TreatmentsLogged: r.treatments?.length || 0,
      FollowUpDate: r.followUpDate || '',
      RecordedBy: r.recordedBy,
    }));
    exportToCSV('fish-health-records.csv', rows);
    notify('Exported fish health CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <HeartPulse className="w-3.5 h-3.5" /> Aquatic Biosecurity
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Fish Health Management
            </h2>
            <p className="text-sm text-sky-100/90">
              Document <strong>diseases</strong>, observed <strong>symptoms</strong>, and complete{' '}
              <strong>treatment histories</strong> with optional medicine inventory tracking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={() => setCaseModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> Log Health Case
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Active Cases"
          value={kpis.active}
          trend={kpis.critical > 0 ? `${kpis.critical} high/crit.` : 'Contained'}
          trendUp={kpis.critical === 0}
          subtitle="Requiring active care"
          icon={AlertTriangle}
          tone={kpis.active > 0 ? 'rose' : 'emerald'}
        />
        <StatCard
          title="Under Monitoring"
          value={kpis.monitoring}
          subtitle="Follow-up scheduled"
          icon={Activity}
          tone="amber"
        />
        <StatCard
          title="Resolved Cases"
          value={kpis.resolved}
          trend="Recovered"
          trendUp
          subtitle="Cleared stock health"
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard
          title="Treatments Logged"
          value={kpis.totalTreatments}
          subtitle={`${records.length} total case records`}
          icon={Pill}
          tone="aqua"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Cases by Disease Category
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Distribution of bacterial, parasitic, fungal, viral &amp; environmental events
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategoryChart} margin={{ top: 5, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Cases" fill="#027bbd" radius={[10, 10, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Case Status Breakdown
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Active vs. monitoring vs. resolved
          </p>
          <div className="h-56 flex items-center justify-center">
            {statusChart.length === 0 ? (
              <p className="text-xs text-slate-400">No cases logged yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={4}
                  >
                    {statusChart.map((d) => (
                      <Cell key={d.key} fill={PIE_COLORS[d.key]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-xs font-semibold">
            {statusChart.map((d) => (
              <span key={d.key} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[d.key] }} />
                {d.name}: {d.value}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Filters Toolbar */}
      <Card padding="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-2xl border border-sky-200/80 dark:border-slate-700 p-1 bg-ocean-50/70 dark:bg-navy-800">
            {[
              { id: 'all', label: 'All Cases' },
              { id: 'active', label: 'Active' },
              { id: 'monitoring', label: 'Monitoring' },
              { id: 'resolved', label: 'Resolved' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setStatusFilter(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === t.id
                    ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                    : 'text-slate-500 hover:text-ocean-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search disease, symptom, pond..."
              className="w-full sm:w-56"
            />
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={pondFilter}
              onChange={(e) => setPondFilter(e.target.value)}
            >
              <option value="all">All Ponds</option>
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Health Case Cards */}
      {filteredRecords.length === 0 ? (
        <Card>
          <EmptyState
            icon={Stethoscope}
            title="No health records match your filter"
            description="Log a disease observation, symptom checklist, or treatment plan to keep your stock protected."
            action={<Button onClick={() => setCaseModalOpen(true)}>Log Health Case</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredRecords.map((record) => {
            const pond = state.ponds.find((p) => p.id === record.pondId);
            const st = STATUS_BADGE[record.status] || STATUS_BADGE.active;
            const sev = SEVERITY_BADGE[record.severity] || SEVERITY_BADGE.medium;

            return (
              <Card
                key={record.id}
                padding="p-5"
                className="flex flex-col hover:shadow-soft transition-all"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-ocean-500 to-mint-400 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {pond?.code || '—'}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white truncate">
                        {record.disease}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {record.species} · {record.category} · Observed {formatDate(record.dateObserved)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge variant={st.variant} dot>
                      {st.label}
                    </Badge>
                    <Badge variant={sev.variant}>{sev.label}</Badge>
                  </div>
                </div>

                {/* Symptoms */}
                <div className="mb-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300 mb-1.5">
                    Observed Symptoms
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(record.symptoms || []).map((sym) => (
                      <span
                        key={sym}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-ocean-50 text-ocean-800 dark:bg-navy-800 dark:text-sky-200 border border-sky-100 dark:border-slate-700"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>

                {record.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3 line-clamp-2">
                    {record.notes}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-sky-100 dark:border-slate-800 text-center text-xs">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Affected</p>
                    <p className="font-extrabold tabular-nums">
                      ~{formatNumber(record.affectedEstimate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Treatments</p>
                    <p className="font-extrabold tabular-nums text-ocean-700 dark:text-mint-300">
                      {record.treatments?.length || 0} logged
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Follow-Up</p>
                    <p className="font-bold truncate">
                      {record.followUpDate ? formatDate(record.followUpDate) : '—'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-4">
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={() => setSelectedRecordId(record.id)}
                  >
                    <Eye className="w-3.5 h-3.5" /> View &amp; Treatments
                  </Button>
                  <div className="flex items-center gap-1">
                    {record.status !== 'resolved' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleUpdateStatus(record.id, 'resolved')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-mint-600" /> Mark Resolved
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="hover:text-rose-600"
                      onClick={() => setDeleteTarget(record)}
                      title="Delete case"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Log New Disease / Health Case Modal */}
      <Modal
        isOpen={caseModalOpen}
        onClose={() => setCaseModalOpen(false)}
        title="Log Fish Health Case"
        subtitle="Record disease details, select symptoms, and optionally enter an initial treatment."
        size="lg"
      >
        <form onSubmit={handleCreateCase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Affected Pond / Tank">
              <select
                className={selectClass}
                value={caseForm.pondId}
                onChange={(e) => setCaseForm({ ...caseForm, pondId: e.target.value })}
              >
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name} ({p.species})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Disease / Condition *">
              <input
                className={inputClass}
                value={caseForm.disease}
                onChange={(e) => setCaseForm({ ...caseForm, disease: e.target.value })}
                placeholder="e.g., Bacterial Fin Rot, Ich, Gill Flukes"
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FormField label="Category">
              <select
                className={selectClass}
                value={caseForm.category}
                onChange={(e) => setCaseForm({ ...caseForm, category: e.target.value })}
              >
                {DISEASE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Severity">
              <select
                className={selectClass}
                value={caseForm.severity}
                onChange={(e) => setCaseForm({ ...caseForm, severity: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </FormField>
            <FormField label="Status">
              <select
                className={selectClass}
                value={caseForm.status}
                onChange={(e) => setCaseForm({ ...caseForm, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="monitoring">Monitoring</option>
                <option value="resolved">Resolved</option>
              </select>
            </FormField>
            <FormField label="Est. Affected">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={caseForm.affectedEstimate}
                onChange={(e) => setCaseForm({ ...caseForm, affectedEstimate: e.target.value })}
              />
            </FormField>
          </div>

          {/* Interactive Symptom Picker */}
          <div>
            <p className="text-xs font-bold text-ocean-900/80 dark:text-sky-100/85 mb-2">
              Symptoms Observed (click to select)
            </p>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {COMMON_SYMPTOMS.map((sym) => {
                const active = caseForm.symptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-gradient-to-r from-ocean-600 to-mint-500 text-white border-transparent shadow-sm'
                        : 'bg-white dark:bg-navy-800 text-slate-600 dark:text-slate-300 border-sky-200 dark:border-slate-700 hover:border-ocean-400'
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                className={inputClass}
                value={caseForm.customSymptom}
                onChange={(e) => setCaseForm({ ...caseForm, customSymptom: e.target.value })}
                placeholder="Add custom symptom..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSymptom();
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={addCustomSymptom}>
                Add
              </Button>
            </div>
            {caseForm.symptoms.filter((s) => !COMMON_SYMPTOMS.includes(s)).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {caseForm.symptoms
                  .filter((s) => !COMMON_SYMPTOMS.includes(s))
                  .map((sym) => (
                    <span
                      key={sym}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-mint-100 text-mint-800"
                    >
                      {sym}
                      <button type="button" onClick={() => toggleSymptom(sym)}>
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Date Observed">
              <input
                type="date"
                className={inputClass}
                value={caseForm.dateObserved}
                onChange={(e) => setCaseForm({ ...caseForm, dateObserved: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Follow-Up Date">
              <input
                type="date"
                className={inputClass}
                value={caseForm.followUpDate}
                onChange={(e) => setCaseForm({ ...caseForm, followUpDate: e.target.value })}
              />
            </FormField>
            <FormField label="Recorded By">
              <input
                className={inputClass}
                value={caseForm.recordedBy}
                onChange={(e) => setCaseForm({ ...caseForm, recordedBy: e.target.value })}
              />
            </FormField>
          </div>

          <div className="pt-2 border-t border-sky-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Initial Treatment (optional)">
              <input
                className={inputClass}
                value={caseForm.initialMedication}
                onChange={(e) => setCaseForm({ ...caseForm, initialMedication: e.target.value })}
                placeholder="e.g., Probiotic Water Blend"
              />
            </FormField>
            <FormField label="Dosage">
              <input
                className={inputClass}
                value={caseForm.initialDosage}
                onChange={(e) => setCaseForm({ ...caseForm, initialDosage: e.target.value })}
                placeholder="e.g., 2 L / pond"
              />
            </FormField>
            <FormField label="Method">
              <select
                className={selectClass}
                value={caseForm.initialMethod}
                onChange={(e) => setCaseForm({ ...caseForm, initialMethod: e.target.value })}
              >
                <option>Water application</option>
                <option>Bath immersion</option>
                <option>Medicated feed</option>
                <option>Environmental management</option>
              </select>
            </FormField>
          </div>

          <FormField label="Clinical Notes">
            <textarea
              rows={2}
              className={inputClass}
              value={caseForm.notes}
              onChange={(e) => setCaseForm({ ...caseForm, notes: e.target.value })}
              placeholder="Water quality correlation, quarantine actions, vet guidance..."
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCaseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Health Case</Button>
          </div>
        </form>
      </Modal>

      {/* Case Details & Treatment History Modal */}
      <Modal
        isOpen={Boolean(selectedRecord)}
        onClose={() => setSelectedRecordId(null)}
        title={selectedRecord?.disease || ''}
        subtitle={
          selectedRecord
            ? `${state.ponds.find((p) => p.id === selectedRecord.pondId)?.name || 'Pond'} · ${selectedRecord.species} · ${selectedRecord.category}`
            : ''
        }
        size="xl"
      >
        {selectedRecord && (
          <div className="space-y-5">
            {/* Status Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-ocean-50/60 dark:bg-navy-800/70 border border-sky-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Badge variant={STATUS_BADGE[selectedRecord.status].variant} dot>
                  {STATUS_BADGE[selectedRecord.status].label}
                </Badge>
                <Badge variant={SEVERITY_BADGE[selectedRecord.severity].variant}>
                  Severity: {SEVERITY_BADGE[selectedRecord.severity].label}
                </Badge>
              </div>
              <div className="flex items-center gap-1.5">
                {['active', 'monitoring', 'resolved'].map((stKey) => (
                  <Button
                    key={stKey}
                    size="sm"
                    variant={selectedRecord.status === stKey ? 'primary' : 'secondary'}
                    onClick={() => handleUpdateStatus(selectedRecord.id, stKey)}
                  >
                    {STATUS_BADGE[stKey].label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Symptoms & Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-sky-100 dark:border-slate-800">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ocean-700 dark:text-sky-300 mb-2">
                  Observed Symptoms
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedRecord.symptoms || []).map((sym) => (
                    <span
                      key={sym}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold bg-ocean-50 text-ocean-800 dark:bg-navy-800 dark:text-sky-200 border border-sky-100"
                    >
                      {sym}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-sky-100 dark:border-slate-800 text-xs space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ocean-700 dark:text-sky-300">
                  Case Summary
                </p>
                <p>
                  <strong>Observed:</strong> {formatDate(selectedRecord.dateObserved)} ·{' '}
                  <strong>Follow-up:</strong>{' '}
                  {selectedRecord.followUpDate ? formatDate(selectedRecord.followUpDate) : 'None'}
                </p>
                <p>
                  <strong>Estimated Affected:</strong> ~{formatNumber(selectedRecord.affectedEstimate)}{' '}
                  fish · <strong>Logged by:</strong> {selectedRecord.recordedBy}
                </p>
                {selectedRecord.notes && (
                  <p className="text-slate-600 dark:text-slate-300 pt-1">{selectedRecord.notes}</p>
                )}
              </div>
            </div>

            {/* Add Treatment Step Form */}
            <form
              onSubmit={handleAddTreatment}
              className="p-4 rounded-2xl bg-gradient-to-br from-ocean-50/70 to-mint-50/70 dark:from-ocean-950/50 dark:to-mint-900/20 border border-mint-200/80 dark:border-ocean-800 space-y-3"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-ocean-900 dark:text-mint-200 flex items-center gap-1.5">
                <ClipboardPlus className="w-4 h-4" /> Log New Treatment Step
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Date">
                  <input
                    type="date"
                    className={inputClass}
                    value={txForm.date}
                    onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                    required
                  />
                </FormField>
                <FormField label="Medicine Stock (optional)">
                  <select
                    className={selectClass}
                    value={txForm.inventoryId}
                    onChange={(e) => {
                      const item = medicineItems.find((i) => i.id === e.target.value);
                      setTxForm({
                        ...txForm,
                        inventoryId: e.target.value,
                        medication: item ? item.name : txForm.medication,
                      });
                    }}
                  >
                    <option value="">— Custom / Non-stock —</option>
                    {medicineItems.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.quantity} {i.unit} left)
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Qty Used (deduct stock)">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    className={inputClass}
                    value={txForm.deductQty}
                    onChange={(e) => setTxForm({ ...txForm, deductQty: e.target.value })}
                  />
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Treatment / Medication *">
                  <input
                    className={inputClass}
                    value={txForm.medication}
                    onChange={(e) => setTxForm({ ...txForm, medication: e.target.value })}
                    placeholder="e.g., Salt Bath (0.3%)"
                    required
                  />
                </FormField>
                <FormField label="Dosage">
                  <input
                    className={inputClass}
                    value={txForm.dosage}
                    onChange={(e) => setTxForm({ ...txForm, dosage: e.target.value })}
                    placeholder="e.g., 2 L / pond"
                  />
                </FormField>
                <FormField label="Method">
                  <select
                    className={selectClass}
                    value={txForm.method}
                    onChange={(e) => setTxForm({ ...txForm, method: e.target.value })}
                  >
                    <option>Water application</option>
                    <option>Bath immersion</option>
                    <option>Medicated feed</option>
                    <option>Environmental management</option>
                  </select>
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <FormField label="Outcome / Response Note" className="sm:col-span-2">
                  <input
                    className={inputClass}
                    value={txForm.outcome}
                    onChange={(e) => setTxForm({ ...txForm, outcome: e.target.value })}
                    placeholder="e.g., Improved appetite and reduced lethargy"
                  />
                </FormField>
                <Button type="submit" className="w-full">
                  <Plus className="w-4 h-4" /> Add Treatment
                </Button>
              </div>
            </form>

            {/* Treatment History Timeline */}
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-ocean-800 dark:text-sky-200 mb-3 flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-mint-600" /> Treatment History (
                {selectedRecord.treatments?.length || 0})
              </h4>
              {(selectedRecord.treatments || []).length === 0 ? (
                <p className="text-xs text-slate-400">No treatments logged for this case yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {selectedRecord.treatments.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded-2xl border border-sky-100 dark:border-slate-800 bg-white dark:bg-navy-800/50 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <p className="font-extrabold text-ocean-950 dark:text-white">
                          {tx.medication}
                        </p>
                        <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                          {formatDate(tx.date)} · {tx.administeredBy}
                        </span>
                      </div>
                      <p className="text-ocean-700 dark:text-mint-300 font-semibold">
                        {tx.dosage} · {tx.method}
                      </p>
                      {tx.outcome && (
                        <p className="text-slate-600 dark:text-slate-300 mt-1">{tx.outcome}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete health record?"
        message={`Remove the "${deleteTarget?.disease}" case and its treatment history?`}
        confirmText="Delete Case"
        onConfirm={() => {
          dispatch({ type: 'DELETE_HEALTH_RECORD', payload: deleteTarget.id });
          if (selectedRecordId === deleteTarget.id) setSelectedRecordId(null);
          notify('Deleted health record', 'info');
        }}
      />
    </div>
  );
}
