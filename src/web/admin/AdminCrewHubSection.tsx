import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ClipboardCheck,
  MessageSquare,
  Pin,
  Plus,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import {
  CREW_CHECKLIST_TEMPLATES,
  CREW_MESSAGE_CHANNEL_LABELS,
  CrewChecklistPriority,
  CrewChecklistStatus,
  CrewMessageChannel,
} from '../../types/cloudModels';

export const AdminCrewHubSection: React.FC = () => {
  const { savedProposals, showSnackbar } = useEstimator();
  const {
    employees,
    crewChecklists,
    crewMessages,
    createCrewChecklist,
    toggleCrewChecklistItem,
    deleteCrewChecklist,
    postCrewMessage,
    toggleCrewMessagePinned,
    deleteCrewMessage,
  } = useCloudPlatform();

  const [chkStatusFilter, setChkStatusFilter] = useState<'all' | CrewChecklistStatus>('all');
  const [chkTitle, setChkTitle] = useState('');
  const [chkProject, setChkProject] = useState('');
  const [chkAssignedTo, setChkAssignedTo] = useState('All Crew');
  const [chkDueDate, setChkDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [chkPriority, setChkPriority] = useState<CrewChecklistPriority>('standard');
  const [chkItemsText, setChkItemsText] = useState('');
  const [chkNotes, setChkNotes] = useState('');
  const [savingChk, setSavingChk] = useState(false);

  const [msgChannel, setMsgChannel] = useState<CrewMessageChannel>('general');
  const [msgProject, setMsgProject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [msgUrgent, setMsgUrgent] = useState(false);
  const [msgPinned, setMsgPinned] = useState(true);
  const [postingMsg, setPostingMsg] = useState(false);
  const [channelFilter, setChannelFilter] = useState<'all' | CrewMessageChannel>('all');

  const projectNames = useMemo(() => {
    const set = new Set<string>();
    savedProposals.forEach((p) => {
      if (p.project?.trim()) set.add(p.project.trim());
    });
    return Array.from(set).slice(0, 25);
  }, [savedProposals]);

  const openChecklists = crewChecklists.filter((c) => c.status !== 'completed').length;
  const completedChecklists = crewChecklists.filter((c) => c.status === 'completed').length;
  const urgentMessages = crewMessages.filter((m) => m.urgent).length;

  const filteredChecklists = useMemo(
    () =>
      chkStatusFilter === 'all'
        ? crewChecklists
        : crewChecklists.filter((c) => c.status === chkStatusFilter),
    [crewChecklists, chkStatusFilter]
  );

  const filteredMessages = useMemo(
    () =>
      channelFilter === 'all'
        ? crewMessages
        : crewMessages.filter((m) => m.channel === channelFilter),
    [crewMessages, channelFilter]
  );

  const applyTemplate = (templateId: string) => {
    const tpl = CREW_CHECKLIST_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setChkTitle(tpl.title);
    setChkItemsText(tpl.items.join('\n'));
  };

  const handleAssignChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = chkItemsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!chkTitle.trim() || lines.length === 0) {
      showSnackbar('Enter a title and at least one task line.');
      return;
    }
    setSavingChk(true);
    try {
      await createCrewChecklist({
        title: chkTitle.trim(),
        projectName: chkProject.trim(),
        assignedTo: chkAssignedTo,
        dueDate: chkDueDate,
        priority: chkPriority,
        itemLabels: lines,
        notes: chkNotes.trim(),
      });
      setChkTitle('');
      setChkProject('');
      setChkItemsText('');
      setChkNotes('');
      setChkPriority('standard');
      showSnackbar('Checklist assigned to Field Crew.');
    } finally {
      setSavingChk(false);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgBody.trim()) return;
    setPostingMsg(true);
    try {
      await postCrewMessage({
        channel: msgChannel,
        projectName: msgProject.trim(),
        body: msgBody.trim(),
        urgent: msgUrgent,
        pinned: msgPinned,
      });
      setMsgBody('');
      setMsgUrgent(false);
      showSnackbar('Crew update published.');
    } finally {
      setPostingMsg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Active Job Checklists</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {openChecklists}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {completedChecklists} completed in archive
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Crew Feed Messages</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {crewMessages.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Synced live with Field App crew
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Urgent Field Flags</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-amber-600 tabular-nums">
            {urgentMessages}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Priority messages requiring office review
          </div>
        </div>
      </div>

      {/* Main 2-Column Split: Checklists Management (Left) + Crew Comms Feed (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Job Checklists Dispatch & Tracking */}
        <div className="xl:col-span-7 space-y-4">
          <form
            onSubmit={(e) => void handleAssignChecklist(e)}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-orange-500" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  Assign Field Job Checklist
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CREW_CHECKLIST_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    + {tpl.title.split(' ')[0]} Template
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Checklist Title *
                </label>
                <input
                  type="text"
                  required
                  value={chkTitle}
                  onChange={(e) => setChkTitle(e.target.value)}
                  placeholder="e.g., Framing Inspection & Site Prep"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Job / Project Name
                </label>
                <input
                  type="text"
                  list="admin-crew-projects"
                  value={chkProject}
                  onChange={(e) => setChkProject(e.target.value)}
                  placeholder="Optional project link"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
                <datalist id="admin-crew-projects">
                  {projectNames.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Assign To</label>
                <select
                  value={chkAssignedTo}
                  onChange={(e) => setChkAssignedTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="All Crew">All Crew</option>
                  {employees
                    .filter((e) => e.active)
                    .map((emp) => (
                      <option key={emp.id} value={emp.name}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={chkDueDate}
                  onChange={(e) => setChkDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                <select
                  value={chkPriority}
                  onChange={(e) => setChkPriority(e.target.value as CrewChecklistPriority)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="standard">Standard</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Checklist Tasks (one per line) *
              </label>
              <textarea
                rows={4}
                required
                value={chkItemsText}
                onChange={(e) => setChkItemsText(e.target.value)}
                placeholder={'Verify material delivery\nInstall dust barrier\nClean job site before departure'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={chkNotes}
                onChange={(e) => setChkNotes(e.target.value)}
                placeholder="Optional office instructions or access notes..."
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
              <button
                type="submit"
                disabled={savingChk}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingChk ? 'Dispatching...' : 'Dispatch Checklist'}
              </button>
            </div>
          </form>

          {/* Existing Checklists List */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">Live Field Checklists</h3>
              <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
                {(['all', 'open', 'in_progress', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setChkStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      chkStatusFilter === st
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {st === 'all'
                      ? 'All'
                      : st === 'in_progress'
                        ? 'In Progress'
                        : st === 'completed'
                          ? 'Done'
                          : 'Open'}
                  </button>
                ))}
              </div>
            </div>

            {filteredChecklists.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No checklists match this filter. Dispatch one above to sync directly to the Field
                App.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredChecklists.map((chk) => {
                  const total = chk.items.length;
                  const done = chk.items.filter((i) => i.done).length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                  return (
                    <div
                      key={chk.id}
                      className="border border-slate-200 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            {chk.priority === 'urgent' && (
                              <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Urgent
                              </span>
                            )}
                            {chk.projectName && (
                              <span className="font-bold text-orange-600">{chk.projectName}</span>
                            )}
                            <span>· Assigned: {chk.assignedTo}</span>
                            {chk.dueDate && (
                              <span className="font-mono tabular-nums">· Due {chk.dueDate}</span>
                            )}
                          </div>
                          <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                            {chk.title}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-bold text-slate-700 tabular-nums">
                            {done}/{total} ({pct}%)
                          </span>
                          <button
                            type="button"
                            onClick={() => void deleteCrewChecklist(chk.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Delete Checklist"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            chk.status === 'completed' ? 'bg-emerald-500' : 'bg-orange-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="divide-y divide-slate-100">
                        {chk.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void toggleCrewChecklistItem(chk.id, item.id)}
                            className="w-full py-2 flex items-start gap-2.5 text-left hover:bg-slate-50 rounded px-1 cursor-pointer"
                          >
                            {item.done ? (
                              <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-xs font-medium ${
                                  item.done ? 'line-through text-slate-400' : 'text-slate-800'
                                }`}
                              >
                                {item.label}
                              </div>
                              {item.done && item.completedBy && (
                                <div className="text-[11px] text-emerald-700">
                                  Completed by {item.completedBy}
                                  {item.completedAt ? ` · ${item.completedAt}` : ''}
                                </div>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>

                      {chk.notes && (
                        <div className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                          <span className="font-bold text-slate-800">Notes: </span>
                          {chk.notes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Office & Crew Communications Feed */}
        <div className="xl:col-span-5 space-y-4">
          <form
            onSubmit={(e) => void handlePostAnnouncement(e)}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-orange-500" />
              <h2 className="text-sm font-extrabold text-slate-900">Office-to-Crew Broadcast</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={msgChannel}
                onChange={(e) => setMsgChannel(e.target.value as CrewMessageChannel)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                {(Object.keys(CREW_MESSAGE_CHANNEL_LABELS) as CrewMessageChannel[]).map((ch) => (
                  <option key={ch} value={ch}>
                    {CREW_MESSAGE_CHANNEL_LABELS[ch]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                list="admin-crew-projects"
                value={msgProject}
                onChange={(e) => setMsgProject(e.target.value)}
                placeholder="Job tag (optional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <textarea
              rows={3}
              required
              value={msgBody}
              onChange={(e) => setMsgBody(e.target.value)}
              placeholder="Post morning dispatch instructions, supply pickup details, or reply to crew updates..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={msgPinned}
                    onChange={(e) => setMsgPinned(e.target.checked)}
                    className="h-3.5 w-3.5 accent-orange-500"
                  />
                  <span>Pin to top</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={msgUrgent}
                    onChange={(e) => setMsgUrgent(e.target.checked)}
                    className="h-3.5 w-3.5 accent-orange-500"
                  />
                  <span>Urgent</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={postingMsg}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                {postingMsg ? 'Posting...' : 'Post to Crew'}
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">Crew Feed</h3>
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value as 'all' | CrewMessageChannel)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
              >
                <option value="all">All Channels</option>
                {(Object.keys(CREW_MESSAGE_CHANNEL_LABELS) as CrewMessageChannel[]).map((ch) => (
                  <option key={ch} value={ch}>
                    {CREW_MESSAGE_CHANNEL_LABELS[ch]}
                  </option>
                ))}
              </select>
            </div>

            {filteredMessages.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No crew messages in this channel yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredMessages.map((msg) => (
                  <div key={msg.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs text-slate-500">
                        <span className="font-bold text-slate-900">{msg.authorName}</span>
                        {' · '}
                        <span className="font-semibold text-orange-600">
                          {CREW_MESSAGE_CHANNEL_LABELS[msg.channel]}
                        </span>
                        {msg.projectName && ` · ${msg.projectName}`}
                        {' · '}
                        <span className="font-mono text-[11px] tabular-nums">
                          {msg.createdAtLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void toggleCrewMessagePinned(msg.id)}
                          className={`p-1 rounded cursor-pointer ${
                            msg.pinned
                              ? 'text-orange-500'
                              : 'text-slate-400 hover:text-slate-700'
                          }`}
                          title={msg.pinned ? 'Unpin' : 'Pin to top'}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCrewMessage(msg.id)}
                          className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Delete message"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {(msg.pinned || msg.urgent) && (
                      <div className="flex items-center gap-3 text-[11px] font-bold">
                        {msg.pinned && (
                          <span className="text-orange-600">Pinned Announcement</span>
                        )}
                        {msg.urgent && <span className="text-amber-700">Urgent Flag</span>}
                      </div>
                    )}
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {msg.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
