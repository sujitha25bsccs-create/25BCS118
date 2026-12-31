import { useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  Eye,
  LayoutGrid,
  List,
  Mail,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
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
import { exportToCSV, formatDate, generateId } from '../utils/formatters';

const DEPARTMENTS = ['Operations', 'Water Quality', 'Fish Health', 'Maintenance', 'Harvest'];
const SHIFTS = ['Morning', 'Afternoon', 'Night'];

const STATUS_META = {
  active: { label: 'Active', variant: 'optimal' },
  on_leave: { label: 'On Leave', variant: 'warning' },
  inactive: { label: 'Inactive', variant: 'neutral' },
};

const COMMON_RESPONSIBILITIES = [
  'Daily DO, pH & temp testing',
  'Scheduled fish feeding',
  'Aerator & pump inspection',
  'Water exchange management',
  'Disease & symptom monitoring',
  'Treatment & probiotic dosing',
  'Weight & size growth sampling',
  'Pre-harvest grading & purging',
  'Feed inventory tracking',
  'Sensor calibration & logs',
];

const EMPTY_FORM = {
  employeeId: '',
  name: '',
  role: '',
  department: 'Operations',
  email: '',
  phone: '',
  shift: 'Morning',
  status: 'active',
  joinDate: new Date().toISOString().slice(0, 10),
  assignedPondIds: [],
  responsibilities: [],
  customResponsibility: '',
  notes: '',
};

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function Staff({ onOpenProfile }) {
  const { state, dispatch, notify } = useFarm();
  const staff = state.staff || [];

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedMember, setSelectedMember] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const kpis = useMemo(() => {
    const total = staff.length;
    const active = staff.filter((m) => m.status === 'active').length;
    const onLeave = staff.filter((m) => m.status === 'on_leave').length;
    const totalAssignments = staff.reduce((s, m) => s + (m.assignedPondIds?.length || 0), 0);
    const avgPonds = total > 0 ? (totalAssignments / total).toFixed(1) : '0.0';
    return { total, active, onLeave, avgPonds };
  }, [staff]);

  const filteredStaff = useMemo(() => {
    const q = search.toLowerCase();
    return staff.filter((m) => {
      const matchDept = deptFilter === 'all' || m.department === deptFilter;
      const matchShift = shiftFilter === 'all' || m.shift === shiftFilter;
      const matchStatus = statusFilter === 'all' || m.status === statusFilter;
      const pondNames = (m.assignedPondIds || [])
        .map((id) => state.ponds.find((p) => p.id === id)?.code || '')
        .join(' ')
        .toLowerCase();
      const matchQ =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.employeeId.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        pondNames.includes(q) ||
        (m.responsibilities || []).some((r) => r.toLowerCase().includes(q));
      return matchDept && matchShift && matchStatus && matchQ;
    });
  }, [staff, deptFilter, shiftFilter, statusFilter, search, state.ponds]);

  const openCreate = () => {
    setEditingMember(null);
    const nextNum = String(staff.length + 1).padStart(3, '0');
    setForm({ ...EMPTY_FORM, employeeId: `AQ-${nextNum}` });
    setModalOpen(true);
  };

  const openEdit = (member) => {
    setEditingMember(member);
    setForm({
      employeeId: member.employeeId,
      name: member.name,
      role: member.role,
      department: member.department,
      email: member.email,
      phone: member.phone,
      shift: member.shift,
      status: member.status,
      joinDate: member.joinDate || '',
      assignedPondIds: member.assignedPondIds || [],
      responsibilities: member.responsibilities || [],
      customResponsibility: '',
      notes: member.notes || '',
    });
    setModalOpen(true);
  };

  const togglePond = (pondId) => {
    setForm((prev) => ({
      ...prev,
      assignedPondIds: prev.assignedPondIds.includes(pondId)
        ? prev.assignedPondIds.filter((id) => id !== pondId)
        : [...prev.assignedPondIds, pondId],
    }));
  };

  const toggleResponsibility = (resp) => {
    setForm((prev) => ({
      ...prev,
      responsibilities: prev.responsibilities.includes(resp)
        ? prev.responsibilities.filter((r) => r !== resp)
        : [...prev.responsibilities, resp],
    }));
  };

  const addCustomResponsibility = () => {
    const clean = form.customResponsibility.trim();
    if (!clean) return;
    if (!form.responsibilities.includes(clean)) {
      setForm((prev) => ({
        ...prev,
        responsibilities: [...prev.responsibilities, clean],
        customResponsibility: '',
      }));
    } else {
      setForm((prev) => ({ ...prev, customResponsibility: '' }));
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.role.trim()) {
      notify('Employee name and job role are required', 'error');
      return;
    }

    const payload = {
      employeeId: form.employeeId.trim() || `AQ-${String(staff.length + 1).padStart(3, '0')}`,
      name: form.name.trim(),
      role: form.role.trim(),
      department: form.department,
      email: form.email.trim(),
      phone: form.phone.trim(),
      shift: form.shift,
      status: form.status,
      joinDate: form.joinDate,
      assignedPondIds: form.assignedPondIds,
      responsibilities:
        form.responsibilities.length > 0 ? form.responsibilities : ['General pond operations'],
      notes: form.notes.trim(),
    };

    if (editingMember) {
      dispatch({ type: 'UPDATE_STAFF', payload: { ...editingMember, ...payload } });
      if (selectedMember?.id === editingMember.id) {
        setSelectedMember({ ...editingMember, ...payload });
      }
      notify(`Updated profile for ${payload.name}`);
    } else {
      dispatch({ type: 'ADD_STAFF', payload: { id: generateId('stf'), ...payload } });
      notify(`Added ${payload.name} to farm team`);
    }
    setModalOpen(false);
    setEditingMember(null);
  };

  const handleExport = () => {
    const rows = filteredStaff.map((m) => ({
      EmployeeID: m.employeeId,
      Name: m.name,
      Role: m.role,
      Department: m.department,
      Shift: m.shift,
      Status: STATUS_META[m.status]?.label || m.status,
      Email: m.email,
      Phone: m.phone,
      JoinDate: m.joinDate,
      AssignedPonds: (m.assignedPondIds || [])
        .map((id) => state.ponds.find((p) => p.id === id)?.code || id)
        .join(', '),
      Responsibilities: (m.responsibilities || []).join('; '),
    }));
    exportToCSV('aquaflow-staff-roster.csv', rows);
    notify('Exported staff roster CSV', 'info');
  };

  const linkedTasks = useMemo(() => {
    if (!selectedMember) return [];
    return state.tasks.filter(
      (t) => (t.assignee || '').toLowerCase() === selectedMember.name.toLowerCase()
    );
  }, [selectedMember, state.tasks]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <Users className="w-3.5 h-3.5" /> Farm Workforce Directory
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Staff Management
            </h2>
            <p className="text-sm text-sky-100/90">
              Manage employee profiles, shifts, <strong>assigned ponds</strong>, and operational{' '}
              <strong>responsibilities</strong> across every aquaculture unit.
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
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> Add Employee
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Employees"
          value={kpis.total}
          subtitle={`${DEPARTMENTS.length} departments`}
          icon={Users}
          tone="aqua"
        />
        <StatCard
          title="Active On Duty"
          value={kpis.active}
          trend="Operational"
          trendUp
          subtitle="Assigned to live shifts"
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard
          title="On Leave"
          value={kpis.onLeave}
          subtitle={kpis.onLeave > 0 ? 'Coverage needed' : 'Full attendance'}
          icon={Clock}
          tone={kpis.onLeave > 0 ? 'amber' : 'emerald'}
        />
        <StatCard
          title="Avg Ponds / Staff"
          value={kpis.avgPonds}
          subtitle={`Across ${state.ponds.length} total ponds`}
          icon={Briefcase}
          tone="indigo"
        />
      </div>

      {/* Filter Toolbar */}
      <Card padding="p-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, role, pond, duty..."
              className="w-full sm:w-64"
            />
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="all">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
            >
              <option value="all">All Shifts</option>
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="inline-flex rounded-xl border border-sky-200/80 dark:border-slate-700 p-0.5 bg-ocean-50/60 dark:bg-navy-800 shrink-0 self-start xl:self-auto">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-gradient-to-r from-ocean-600 to-ocean-500 text-white shadow-sm'
                  : 'text-ocean-700 dark:text-slate-400'
              }`}
              title="Card view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-lg transition-colors ${
                viewMode === 'table'
                  ? 'bg-gradient-to-r from-ocean-600 to-ocean-500 text-white shadow-sm'
                  : 'text-ocean-700 dark:text-slate-400'
              }`}
              title="Table view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* Content */}
      {filteredStaff.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No staff members match your filters"
            description="Try adjusting your search query or add a new farm employee."
            action={<Button onClick={openCreate}>Add Employee</Button>}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredStaff.map((m) => {
            const st = STATUS_META[m.status] || STATUS_META.active;
            const assignedPonds = (m.assignedPondIds || [])
              .map((id) => state.ponds.find((p) => p.id === id))
              .filter(Boolean);

            return (
              <Card
                key={m.id}
                padding="p-5"
                className="flex flex-col hover:-translate-y-0.5 hover:shadow-soft transition-all duration-200"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2 mb-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-ocean-600 to-mint-400 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
                      {getInitials(m.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white truncate">
                        {m.name}
                      </h3>
                      <p className="text-xs font-semibold text-ocean-700/80 dark:text-mint-300 truncate">
                        {m.role}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {m.employeeId} · {m.department} · {m.shift} Shift
                      </p>
                    </div>
                  </div>
                  <Badge variant={st.variant} dot>
                    {st.label}
                  </Badge>
                </div>

                {/* Contact Info */}
                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 mb-3.5">
                  <p className="flex items-center gap-2 truncate">
                    <Mail className="w-3.5 h-3.5 text-ocean-400 shrink-0" />
                    <span className="truncate">{m.email || '—'}</span>
                  </p>
                  <p className="flex items-center gap-2 truncate">
                    <Phone className="w-3.5 h-3.5 text-mint-600 shrink-0" />
                    <span>{m.phone || '—'}</span>
                  </p>
                </div>

                {/* Assigned Ponds */}
                <div className="p-3 rounded-2xl bg-ocean-50/55 dark:bg-navy-800/60 border border-sky-100/80 dark:border-slate-700/70 mb-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300 mb-1.5">
                    Assigned Ponds ({assignedPonds.length})
                  </p>
                  {assignedPonds.length === 0 ? (
                    <p className="text-[11px] text-slate-400">No ponds assigned</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {assignedPonds.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => onOpenProfile && onOpenProfile(p.id)}
                          className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-white dark:bg-navy-900 text-ocean-800 dark:text-sky-200 border border-sky-200/80 dark:border-slate-700 hover:bg-ocean-100 dark:hover:bg-ocean-900/50 transition-colors"
                          title={`Open ${p.name}`}
                        >
                          {p.code}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Responsibilities */}
                <div className="flex-1 mb-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Key Responsibilities
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {(m.responsibilities || []).slice(0, 3).map((r) => (
                      <li key={r} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-mint-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{r}</span>
                      </li>
                    ))}
                    {(m.responsibilities || []).length > 3 && (
                      <li className="text-[11px] font-semibold text-ocean-600 dark:text-mint-300 pl-5">
                        +{m.responsibilities.length - 3} more duties
                      </li>
                    )}
                  </ul>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-3 border-t border-sky-100 dark:border-slate-800">
                  <Button variant="soft" size="sm" onClick={() => setSelectedMember(m)}>
                    <Eye className="w-3.5 h-3.5" /> Details
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(m)} title="Edit">
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="hover:text-rose-600"
                      onClick={() => setDeleteTarget(m)}
                      title="Remove"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
                <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                  <th className="py-3 px-4 font-bold">Employee</th>
                  <th className="py-3 px-3 font-bold">Dept / Shift</th>
                  <th className="py-3 px-3 font-bold">Contact</th>
                  <th className="py-3 px-3 font-bold">Assigned Ponds</th>
                  <th className="py-3 px-3 font-bold">Duties</th>
                  <th className="py-3 px-3 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                {filteredStaff.map((m) => {
                  const st = STATUS_META[m.status] || STATUS_META.active;
                  return (
                    <tr key={m.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                      <td className="py-3 px-4">
                        <p className="font-bold text-ocean-950 dark:text-white">{m.name}</p>
                        <p className="text-xs text-slate-400">
                          {m.employeeId} · {m.role}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-semibold">{m.department}</p>
                        <p className="text-xs text-slate-400">{m.shift} shift</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                        <p>{m.email}</p>
                        <p className="text-slate-400">{m.phone}</p>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {(m.assignedPondIds || []).map((id) => {
                            const pond = state.ponds.find((p) => p.id === id);
                            if (!pond) return null;
                            return (
                              <button
                                key={id}
                                onClick={() => onOpenProfile && onOpenProfile(id)}
                                className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-ocean-100 text-ocean-800 dark:bg-ocean-900/50 dark:text-sky-200"
                              >
                                {pond.code}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold tabular-nums">
                        {m.responsibilities?.length || 0} assigned
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant={st.variant} dot>
                          {st.label}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <Button variant="ghost" size="icon" onClick={() => setSelectedMember(m)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openEdit(m)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="hover:text-rose-600"
                          onClick={() => setDeleteTarget(m)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add / Edit Employee Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingMember(null);
        }}
        title={editingMember ? `Edit ${editingMember.name}` : 'Add Farm Employee'}
        subtitle="Enter employee details, assign ponds, and specify operational responsibilities."
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Full Name *" className="sm:col-span-2">
              <input
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Arjun Patel"
                required
              />
            </FormField>
            <FormField label="Employee ID">
              <input
                className={inputClass}
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                placeholder="AQ-007"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <FormField label="Job Role *" className="sm:col-span-2">
              <input
                className={inputClass}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="e.g., Water Quality Technician"
                required
              />
            </FormField>
            <FormField label="Department">
              <select
                className={selectClass}
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Shift">
              <select
                className={selectClass}
                value={form.shift}
                onChange={(e) => setForm({ ...form, shift: e.target.value })}
              >
                {SHIFTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <FormField label="Email">
              <input
                type="email"
                className={inputClass}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@aquaflow.farm"
              />
            </FormField>
            <FormField label="Phone">
              <input
                className={inputClass}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+1 (555) 000-0000"
              />
            </FormField>
            <FormField label="Join Date">
              <input
                type="date"
                className={inputClass}
                value={form.joinDate}
                onChange={(e) => setForm({ ...form, joinDate: e.target.value })}
              />
            </FormField>
            <FormField label="Status">
              <select
                className={selectClass}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </FormField>
          </div>

          {/* Assign Ponds Multi-Select */}
          <div className="pt-2 border-t border-sky-100 dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-ocean-700/80 dark:text-sky-300 mb-2">
              Assigned Ponds &amp; Tanks ({form.assignedPondIds.length})
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {state.ponds.map((p) => {
                const checked = form.assignedPondIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePond(p.id)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs transition-all ${
                      checked
                        ? 'bg-gradient-to-r from-ocean-50 to-mint-50 dark:from-ocean-950/70 dark:to-mint-900/30 border-mint-400 text-ocean-950 dark:text-white'
                        : 'border-sky-100 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-ocean-300'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                        checked
                          ? 'bg-mint-500 border-mint-500 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                    <span className="truncate">
                      <strong>{p.code}</strong> · {p.species}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Responsibilities Picker */}
          <div className="pt-2 border-t border-sky-100 dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-ocean-700/80 dark:text-sky-300 mb-2">
              Responsibilities ({form.responsibilities.length})
            </p>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {COMMON_RESPONSIBILITIES.map((resp) => {
                const active = form.responsibilities.includes(resp);
                return (
                  <button
                    key={resp}
                    type="button"
                    onClick={() => toggleResponsibility(resp)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-gradient-to-r from-ocean-600 to-mint-500 text-white border-transparent shadow-sm'
                        : 'bg-white dark:bg-navy-800 text-slate-600 dark:text-slate-300 border-sky-200 dark:border-slate-700 hover:border-ocean-400'
                    }`}
                  >
                    {resp}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                className={inputClass}
                value={form.customResponsibility}
                onChange={(e) => setForm({ ...form, customResponsibility: e.target.value })}
                placeholder="Add custom responsibility..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomResponsibility();
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={addCustomResponsibility}>
                Add
              </Button>
            </div>
            {form.responsibilities.filter((r) => !COMMON_RESPONSIBILITIES.includes(r)).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {form.responsibilities
                  .filter((r) => !COMMON_RESPONSIBILITIES.includes(r))
                  .map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-mint-100 text-mint-800"
                    >
                      {r}
                      <button type="button" onClick={() => toggleResponsibility(r)}>
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
              </div>
            )}
          </div>

          <FormField label="Notes (certifications, leave schedule, remarks)">
            <textarea
              rows={2}
              className={inputClass}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2 border-t border-sky-100 dark:border-slate-800">
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false);
                setEditingMember(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">{editingMember ? 'Save Changes' : 'Add Employee'}</Button>
          </div>
        </form>
      </Modal>

      {/* Employee Details Modal */}
      <Modal
        isOpen={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.name || ''}
        subtitle={
          selectedMember
            ? `${selectedMember.employeeId} · ${selectedMember.role} · ${selectedMember.department}`
            : ''
        }
        size="lg"
      >
        {selectedMember && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-ocean-50 to-mint-50 dark:from-ocean-950/60 dark:to-mint-900/25 border border-mint-200/70 dark:border-ocean-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-ocean-600 to-mint-400 text-white font-extrabold flex items-center justify-center">
                  {getInitials(selectedMember.name)}
                </div>
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-ocean-950 dark:text-white flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-ocean-500" /> {selectedMember.email || '—'}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-mint-600" /> {selectedMember.phone || '—'}
                  </p>
                  <p className="text-slate-500 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-ocean-400" /> Joined{' '}
                    {formatDate(selectedMember.joinDate)} · {selectedMember.shift} Shift
                  </p>
                </div>
              </div>
              <Button size="sm" onClick={() => openEdit(selectedMember)}>
                <Edit2 className="w-3.5 h-3.5" /> Edit Profile
              </Button>
            </div>

            {/* Assigned Ponds */}
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-ocean-800 dark:text-sky-200 mb-2">
                Assigned Ponds ({selectedMember.assignedPondIds?.length || 0})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(selectedMember.assignedPondIds || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No ponds currently assigned.</p>
                ) : (
                  selectedMember.assignedPondIds.map((id) => {
                    const p = state.ponds.find((x) => x.id === id);
                    if (!p) return null;
                    return (
                      <button
                        key={id}
                        onClick={() => {
                          setSelectedMember(null);
                          onOpenProfile && onOpenProfile(id);
                        }}
                        className="flex items-center justify-between gap-2 p-3 rounded-xl border border-sky-100 dark:border-slate-700 bg-white dark:bg-navy-800/60 hover:border-ocean-400 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-ocean-950 dark:text-white truncate">
                            {p.code} — {p.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{p.species}</p>
                        </div>
                        <Badge variant={p.status} dot>
                          {p.status}
                        </Badge>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Responsibilities */}
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-ocean-800 dark:text-sky-200 mb-2">
                Responsibilities
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(selectedMember.responsibilities || []).map((r) => (
                  <div
                    key={r}
                    className="flex items-center gap-2 text-xs p-2.5 rounded-xl bg-ocean-50/50 dark:bg-navy-800/60 font-medium text-ocean-950 dark:text-slate-100"
                  >
                    <CheckCircle2 className="w-4 h-4 text-mint-500 shrink-0" />
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Linked Tasks */}
            {linkedTasks.length > 0 && (
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-ocean-800 dark:text-sky-200 mb-2">
                  Assigned Operational Tasks ({linkedTasks.length})
                </h4>
                <div className="space-y-1.5">
                  {linkedTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-navy-800/50"
                    >
                      <span className={t.completed ? 'line-through text-slate-400' : 'font-semibold'}>
                        {t.title}
                      </span>
                      <Badge variant={t.completed ? 'optimal' : t.priority === 'high' ? 'critical' : 'warning'}>
                        {t.completed ? 'Done' : t.priority}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedMember.notes && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-800/50 text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-ocean-950 dark:text-white">Notes:</strong>{' '}
                {selectedMember.notes}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove employee?"
        message={`Remove "${deleteTarget?.name}" (${deleteTarget?.employeeId}) from the farm staff roster?`}
        confirmText="Remove"
        onConfirm={() => {
          dispatch({ type: 'DELETE_STAFF', payload: deleteTarget.id });
          if (selectedMember?.id === deleteTarget.id) setSelectedMember(null);
          notify(`Removed ${deleteTarget.name}`, 'info');
        }}
      />
    </div>
  );
}
