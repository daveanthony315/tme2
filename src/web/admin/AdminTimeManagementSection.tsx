import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Play,
  Plus,
  Square,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { todayIsoDate } from '../../domain/codec';
import { EstimatorEngine } from '../../domain/estimatorEngine';

export const AdminTimeManagementSection: React.FC = () => {
  const {
    employees,
    timeEntries,
    addEmployee,
    toggleEmployeeActive,
    deleteEmployee,
    addTimeEntry,
    toggleTimeEntryApproved,
    deleteTimeEntry,
  } = useCloudPlatform();
  const { savedProposals, settings, showSnackbar } = useEstimator();
  const cur = settings.currencySymbol || '$';

  // New Employee Form
  const [empName, setEmpName] = useState('');
  const [empRole, setEmpRole] = useState('Lead Carpenter');
  const [empRate, setEmpRate] = useState('45');
  const [empPhone, setEmpPhone] = useState('');
  const [addingEmp, setAddingEmp] = useState(false);

  // New Time Entry Form
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [customProjectName, setCustomProjectName] = useState('');
  const [workDate, setWorkDate] = useState(todayIsoDate());
  const [hoursText, setHoursText] = useState('8');
  const [billable, setBillable] = useState(true);
  const [shiftNotes, setShiftNotes] = useState('');
  const [addingShift, setAddingShift] = useState(false);

  // Live Job Timer
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  // Filter
  const [empFilter, setEmpFilter] = useState('all');

  useEffect(() => {
    if (!selectedEmpId && employees.length > 0) {
      setSelectedEmpId(employees[0].id);
    }
  }, [employees, selectedEmpId]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const stopTimerAndFill = () => {
    setTimerRunning(false);
    const hrs = Math.max(0.25, Math.round((timerSeconds / 3600) * 4) / 4);
    setHoursText(String(hrs));
    setTimerSeconds(0);
    showSnackbar(`Captured ${hrs} hrs from live timer`);
  };

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim()) return;
    setAddingEmp(true);
    try {
      const created = await addEmployee({
        name: empName.trim(),
        role: empRole.trim() || 'Technician',
        hourlyRate: Math.max(0, parseFloat(empRate) || 0),
        phone: empPhone.trim(),
      });
      setSelectedEmpId(created.id);
      setEmpName('');
      setEmpPhone('');
      showSnackbar(`Added crew member ${created.name}`);
    } finally {
      setAddingEmp(false);
    }
  };

  const handleLogHours = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId) {
      showSnackbar('Add and select an employee first.');
      return;
    }
    const hrs = parseFloat(hoursText) || 0;
    if (hrs <= 0 || hrs > 24) {
      showSnackbar('Enter shift hours between 0.25 and 24.');
      return;
    }
    const matchedEstimate = savedProposals.find((p) => String(p.id) === selectedProjectId);
    const projectName = matchedEstimate
      ? `${matchedEstimate.project} (${matchedEstimate.customer})`
      : customProjectName.trim() || 'General Job Site';

    setAddingShift(true);
    try {
      await addTimeEntry({
        employeeId: selectedEmpId,
        estimateNumericId: matchedEstimate ? matchedEstimate.id : null,
        projectName,
        workDate,
        hours: hrs,
        billable,
        notes: shiftNotes.trim(),
      });
      setShiftNotes('');
      showSnackbar(`Logged ${hrs} hrs on ${projectName}`);
    } finally {
      setAddingShift(false);
    }
  };

  const filteredEntries = useMemo(() => {
    if (empFilter === 'all') return timeEntries;
    return timeEntries.filter((t) => t.employeeId === empFilter);
  }, [timeEntries, empFilter]);

  const totals = useMemo(() => {
    const totalHrs = filteredEntries.reduce((s, t) => s + t.hours, 0);
    const approvedHrs = filteredEntries.filter((t) => t.approved).reduce((s, t) => s + t.hours, 0);
    const totalLabor = filteredEntries.reduce((s, t) => s + t.laborCost, 0);
    return { totalHrs, approvedHrs, totalLabor };
  }, [filteredEntries]);

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Active Crew</div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {employees.filter((e) => e.active).length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Total Logged Hours</div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {totals.totalHrs.toFixed(2)}h
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Approved Hours</div>
          <div className="font-mono text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {totals.approvedHrs.toFixed(2)}h
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Total Labor Cost</div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {EstimatorEngine.formatMoney(totals.totalLabor, cur)}
          </div>
        </div>
      </div>

      {/* Main Grid: Crew Roster + Shift Logger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Crew Roster */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-orange-500" />
            <h3 className="text-sm font-extrabold text-slate-900">Crew & Employee Roster</h3>
          </div>

          <form onSubmit={(e) => void handleAddEmployee(e)} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="Employee name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <input
                type="text"
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value)}
                placeholder="Role / Trade"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                step="0.5"
                min="0"
                value={empRate}
                onChange={(e) => setEmpRate(e.target.value)}
                placeholder="Hourly rate ($)"
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <input
                type="tel"
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={addingEmp}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {addingEmp ? 'Adding...' : 'Add Crew Member'}
            </button>
          </form>

          <div className="divide-y divide-slate-100 border-t border-slate-200 pt-2">
            {employees.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Add your crew members above to start tracking job hours and labor costs.
              </p>
            ) : (
              employees.map((emp) => (
                <div key={emp.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">
                      {emp.name}{' '}
                      {!emp.active && <span className="text-slate-400 font-normal">(Inactive)</span>}
                    </div>
                    <div className="text-slate-500">
                      {emp.role} ·{' '}
                      <span className="font-mono font-semibold text-slate-800">
                        {EstimatorEngine.formatMoney(emp.hourlyRate, cur)}/hr
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void toggleEmployeeActive(emp.id)}
                      className="px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {emp.active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteEmployee(emp.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Shift Logger + Live Timer */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-500" />
              <h3 className="text-sm font-extrabold text-slate-900">Log Employee Job Hours</h3>
            </div>

            {/* Live Stopwatch */}
            <div className="flex items-center gap-2 bg-slate-900 text-white rounded-lg px-3 py-1.5">
              <span className="font-mono text-xs font-bold tabular-nums">
                {formatTimer(timerSeconds)}
              </span>
              {!timerRunning ? (
                <button
                  type="button"
                  onClick={() => setTimerRunning(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-400 hover:text-orange-300 cursor-pointer"
                >
                  <Play className="h-3 w-3" /> Start
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopTimerAndFill}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <Square className="h-3 w-3" /> Stop & Fill
                </button>
              )}
            </div>
          </div>

          <form onSubmit={(e) => void handleLogHours(e)} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Employee *</label>
                <select
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value="">Select crew member...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({EstimatorEngine.formatMoney(e.hourlyRate, cur)}/hr)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Linked Estimate / Project
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="">Custom / General Job Site</option>
                  {savedProposals.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      #{p.id} — {p.project} ({p.customer})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!selectedProjectId && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Custom Job Site / Task Name
                </label>
                <input
                  type="text"
                  value={customProjectName}
                  onChange={(e) => setCustomProjectName(e.target.value)}
                  placeholder="e.g., Syracuse Kitchen Demo & Prep"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Work Date</label>
                <input
                  type="date"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hours *</label>
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="24"
                  value={hoursText}
                  onChange={(e) => setHoursText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold text-xs text-slate-900"
                />
              </div>
              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billable}
                    onChange={(e) => setBillable(e.target.checked)}
                    className="rounded accent-orange-500"
                  />
                  Billable to job
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Shift Notes</label>
              <input
                type="text"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                placeholder="Completed subfloor leveling and underlayment install"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={addingShift || employees.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {addingShift ? 'Saving Shift...' : 'Record Time Entry'}
            </button>
          </form>
        </div>
      </div>

      {/* Timesheet Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-slate-900">Employee Timesheet Ledger</h3>
          <select
            value={empFilter}
            onChange={(e) => setEmpFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Crew Members</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No time entries logged yet. Record crew shifts above to track payroll and job labor.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Project / Notes</th>
                  <th className="py-2.5 px-3 text-right">Hours</th>
                  <th className="py-2.5 px-3 text-right">Labor Cost</th>
                  <th className="py-2.5 px-3">Approval</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-600">{entry.workDate}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{entry.employeeName}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">{entry.projectName}</div>
                      {entry.notes && <div className="text-slate-500">{entry.notes}</div>}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {entry.hours.toFixed(2)}h
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {EstimatorEngine.formatMoney(entry.laborCost, cur)}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => void toggleTimeEntryApproved(entry.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                          entry.approved
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {entry.approved ? 'Approved' : 'Pending'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteTimeEntry(entry.id)}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
