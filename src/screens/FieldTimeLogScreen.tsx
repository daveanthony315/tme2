import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Plus, Calendar } from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrDropdownField,
  ThdrNumberField,
  ThdrPrimaryButton,
  ThdrSubCard,
  ThdrTextField,
} from '../components/CommonComponents';

export const FieldTimeLogScreen: React.FC = () => {
  const {
    employees,
    timeEntries,
    addTimeEntry,
    user,
    isFieldUser,
    activeTenant,
  } = useCloudPlatform();
  const { savedProposals, palette, showSnackbar } = useEstimator();

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.active),
    [employees]
  );

  const [employeeId, setEmployeeId] = useState<string>(
    activeEmployees[0]?.id ?? '__self__'
  );
  const [selectedEstimateId, setSelectedEstimateId] = useState<string>('');
  const [customProject, setCustomProject] = useState<string>('');
  const [workDate, setWorkDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [hours, setHours] = useState<number>(8);
  const [billable, setBillable] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const effectiveEmployeeId = useMemo(() => {
    if (activeEmployees.length === 0) return '__self__';
    if (activeEmployees.some((e) => e.id === employeeId)) return employeeId;
    return activeEmployees[0].id;
  }, [activeEmployees, employeeId]);

  const myEntries = useMemo(() => {
    if (!user) return timeEntries;
    if (isFieldUser) {
      return timeEntries.filter((t) => t.ownerId === user.uid);
    }
    return timeEntries;
  }, [timeEntries, user, isFieldUser]);

  const totalHoursLogged = useMemo(
    () => myEntries.reduce((sum, entry) => sum + (entry.hours || 0), 0),
    [myEntries]
  );

  const approvedHours = useMemo(
    () =>
      myEntries
        .filter((t) => t.approved)
        .reduce((sum, entry) => sum + (entry.hours || 0), 0),
    [myEntries]
  );

  const handleLogShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hours <= 0 || hours > 24) {
      showSnackbar('Enter shift hours between 0.25 and 24.');
      return;
    }

    const linkedDoc = selectedEstimateId
      ? savedProposals.find((p) => String(p.id) === selectedEstimateId)
      : null;

    const projectName = linkedDoc
      ? `${linkedDoc.project || 'Project'}${linkedDoc.customer ? ` — ${linkedDoc.customer}` : ''}`
      : customProject.trim() || 'General Job Site';

    setSubmitting(true);
    try {
      await addTimeEntry({
        employeeId: effectiveEmployeeId,
        estimateNumericId: linkedDoc ? linkedDoc.id : null,
        projectName,
        workDate,
        hours,
        billable,
        notes,
      });
      setNotes('');
      setCustomProject('');
      setSelectedEstimateId('');
      showSnackbar(`Logged ${hours} hr${hours === 1 ? '' : 's'} for ${projectName}`);
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : 'Unable to save time entry right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 py-4 sm:px-5 pb-24 md:pb-8">
      {/* Header Summary */}
      <ThdrCard accentBorder>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: palette.accent }}
            >
              Field Time Log · {activeTenant.companyName}
            </div>
            <h1 className="mt-0.5 text-xl sm:text-2xl font-extrabold text-white">
              Shift &amp; Job-Site Hours
            </h1>
            <p className="mt-1 text-xs text-sky-100/80">
              Record daily hours against active projects. Submitted shifts sync directly to your
              contractor admin&apos;s payroll &amp; job-cost queue.
            </p>
          </div>
          <div className="flex items-center gap-4 text-right">
            <div>
              <div className="text-2xl font-extrabold font-mono-num text-white">
                {totalHoursLogged.toFixed(2)}
              </div>
              <div className="text-[11px] font-bold text-sky-100/75">Total Hours</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold font-mono-num text-emerald-300">
                {approvedHours.toFixed(2)}
              </div>
              <div className="text-[11px] font-bold text-sky-100/75">Approved</div>
            </div>
          </div>
        </div>
      </ThdrCard>

      {/* Log Shift Form */}
      <ThdrCard>
        <form onSubmit={(e) => void handleLogShift(e)} className="space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Clock className="h-4 w-4 text-orange-400" />
            <span>Log Field Shift</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeEmployees.length > 0 ? (
              <ThdrDropdownField
                label="Crew Member"
                value={effectiveEmployeeId}
                onChange={setEmployeeId}
                options={activeEmployees.map((emp) => ({
                  value: emp.id,
                  label: emp.role ? `${emp.name} · ${emp.role}` : emp.name,
                }))}
              />
            ) : (
              <div className="rounded-xl border border-sky-200/25 bg-[#0B1C32]/40 px-3 py-2.5 text-xs">
                <div className="font-bold text-sky-100/80">Crew Member</div>
                <div className="mt-1 font-extrabold text-white">
                  {user?.displayName || user?.email || 'Field Crew Member'}
                </div>
              </div>
            )}

            <ThdrDropdownField
              label="Linked Project / Estimate"
              value={selectedEstimateId}
              onChange={setSelectedEstimateId}
              options={[
                { value: '', label: 'Custom / General Job Site' },
                ...savedProposals.map((doc) => ({
                  value: String(doc.id),
                  label: `${doc.project || 'Untitled'}${doc.customer ? ` (${doc.customer})` : ''}`,
                })),
              ]}
            />
          </div>

          {!selectedEstimateId && (
            <ThdrTextField
              label="Job Site / Project Name"
              value={customProject}
              onChange={setCustomProject}
              placeholder="e.g., 412 Oak St — Kitchen Drywall & Framing"
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <ThdrTextField
              label="Work Date"
              type="date"
              value={workDate}
              onChange={setWorkDate}
            />
            <ThdrNumberField
              label="Hours Worked"
              value={hours}
              onChange={setHours}
              step="0.25"
              min={0.25}
              placeholder="8"
            />
            <label className="flex items-center gap-2.5 min-h-[42px] rounded-xl border border-sky-200/25 bg-[#0B1C32]/40 px-3 py-2 text-xs font-bold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={billable}
                onChange={(e) => setBillable(e.target.checked)}
                className="h-4 w-4 accent-orange-500 rounded"
              />
              <span>Billable Job-Site Time</span>
            </label>
          </div>

          <ThdrTextField
            label="Work Completed / Field Notes"
            value={notes}
            onChange={setNotes}
            multiline
            rows={2}
            placeholder="Rooms completed, material deliveries received, inspection status..."
          />

          <div className="flex justify-end">
            <ThdrPrimaryButton type="submit" orangeAccent disabled={submitting}>
              <Plus className="h-4 w-4" />
              <span>{submitting ? 'Saving Shift...' : 'Submit Time Entry'}</span>
            </ThdrPrimaryButton>
          </div>
        </form>
      </ThdrCard>

      {/* Logged Shifts History */}
      <ThdrCard>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Calendar className="h-4 w-4 text-sky-300" />
            <span>
              {isFieldUser ? 'Your Logged Shifts' : 'Recent Team Shifts'} ({myEntries.length})
            </span>
          </div>
        </div>

        {myEntries.length === 0 ? (
          <ThdrSubCard className="text-center py-8 text-xs text-sky-100/75">
            No shifts logged yet. Submit your daily job-site hours above.
          </ThdrSubCard>
        ) : (
          <div className="space-y-2.5">
            {myEntries.map((entry) => (
              <ThdrSubCard
                key={entry.id}
                className="flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-white truncate">
                    {entry.projectName}
                  </div>
                  <div className="mt-0.5 text-xs text-sky-100/80 tabular-nums">
                    {entry.workDate} · {entry.employeeName} ·{' '}
                    {entry.billable ? 'Billable' : 'Non-billable'}
                  </div>
                  {entry.notes && (
                    <div className="mt-1 text-xs text-sky-100/70 leading-relaxed">
                      {entry.notes}
                    </div>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <div className="text-base font-extrabold font-mono-num text-white">
                    {entry.hours.toFixed(2)} hrs
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] font-bold inline-flex items-center gap-1 ${
                      entry.approved ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {entry.approved ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Approved
                      </>
                    ) : (
                      'Pending Review'
                    )}
                  </div>
                </div>
              </ThdrSubCard>
            ))}
          </div>
        )}
      </ThdrCard>
    </div>
  );
};
