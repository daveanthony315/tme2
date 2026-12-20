import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  MessageSquare,
  Pin,
  Plus,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
} from '../components/CommonComponents';
import {
  CREW_CHECKLIST_TEMPLATES,
  CREW_MESSAGE_CHANNEL_LABELS,
  CrewChecklistPriority,
  CrewChecklistStatus,
  CrewMessageChannel,
} from '../types/cloudModels';

type CrewHubTab = 'checklists' | 'messages';

export const CrewHubScreen: React.FC = () => {
  const { palette, savedProposals, showSnackbar } = useEstimator();
  const {
    user,
    isContractorAdmin,
    employees,
    crewChecklists,
    crewMessages,
    createCrewChecklist,
    toggleCrewChecklistItem,
    updateCrewChecklistNotes,
    deleteCrewChecklist,
    postCrewMessage,
    toggleCrewMessagePinned,
    deleteCrewMessage,
  } = useCloudPlatform();

  const [activeTab, setActiveTab] = useState<CrewHubTab>('checklists');

  // Checklist filter & creation state
  const [statusFilter, setStatusFilter] = useState<'all' | CrewChecklistStatus>('all');
  const [showNewChecklist, setShowNewChecklist] = useState(false);
  const [chkTitle, setChkTitle] = useState('');
  const [chkProject, setChkProject] = useState('');
  const [chkAssignedTo, setChkAssignedTo] = useState('All Crew');
  const [chkDueDate, setChkDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [chkPriority, setChkPriority] = useState<CrewChecklistPriority>('standard');
  const [chkItemsText, setChkItemsText] = useState('');
  const [chkNotes, setChkNotes] = useState('');
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Crew message filter & composer state
  const [channelFilter, setChannelFilter] = useState<'all' | CrewMessageChannel>('all');
  const [msgChannel, setMsgChannel] = useState<CrewMessageChannel>('job_update');
  const [msgProject, setMsgProject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [msgUrgent, setMsgUrgent] = useState(false);
  const [msgPinned, setMsgPinned] = useState(false);
  const [postingMsg, setPostingMsg] = useState(false);

  const projectSuggestions = useMemo(() => {
    const names = new Set<string>();
    savedProposals.forEach((p) => {
      if (p.project?.trim()) names.add(p.project.trim());
    });
    return Array.from(names).slice(0, 20);
  }, [savedProposals]);

  const openChecklistCount = useMemo(
    () => crewChecklists.filter((c) => c.status !== 'completed').length,
    [crewChecklists]
  );

  const filteredChecklists = useMemo(() => {
    if (statusFilter === 'all') return crewChecklists;
    return crewChecklists.filter((c) => c.status === statusFilter);
  }, [crewChecklists, statusFilter]);

  const filteredMessages = useMemo(() => {
    if (channelFilter === 'all') return crewMessages;
    return crewMessages.filter((m) => m.channel === channelFilter);
  }, [crewMessages, channelFilter]);

  const applyTemplate = (templateId: string) => {
    const tpl = CREW_CHECKLIST_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setChkTitle(tpl.title);
    setChkItemsText(tpl.items.join('\n'));
    setShowNewChecklist(true);
  };

  const handleCreateChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = chkItemsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!chkTitle.trim() || lines.length === 0) {
      showSnackbar('Add a checklist title and at least one task line.');
      return;
    }
    setSavingChecklist(true);
    try {
      await createCrewChecklist({
        title: chkTitle.trim(),
        projectName: chkProject.trim(),
        assignedTo: chkAssignedTo.trim() || 'All Crew',
        dueDate: chkDueDate,
        priority: chkPriority,
        itemLabels: lines,
        notes: chkNotes.trim(),
      });
      setChkTitle('');
      setChkProject('');
      setChkAssignedTo('All Crew');
      setChkPriority('standard');
      setChkItemsText('');
      setChkNotes('');
      setShowNewChecklist(false);
      showSnackbar('Job checklist created and synced.');
    } finally {
      setSavingChecklist(false);
    }
  };

  const handleSaveNotes = async (checklistId: string) => {
    await updateCrewChecklistNotes(checklistId, notesDraft);
    setEditingNotesId(null);
    showSnackbar('Checklist site notes saved.');
  };

  const handlePostMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgBody.trim()) return;
    setPostingMsg(true);
    try {
      await postCrewMessage({
        channel: msgChannel,
        projectName: msgProject.trim(),
        body: msgBody.trim(),
        urgent: msgUrgent,
        pinned: isContractorAdmin ? msgPinned : false,
      });
      setMsgBody('');
      setMsgUrgent(false);
      setMsgPinned(false);
      showSnackbar('Message posted to crew feed.');
    } finally {
      setPostingMsg(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-sky-200/30 bg-[#0B1B32]/55 px-3 py-2 text-xs sm:text-sm text-white placeholder:text-sky-200/50 focus:outline-none focus:border-[#0078FF]/55';

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 pb-10">
      {/* Header & Segmented View Switcher — scrolls naturally so cards below stay unobstructed */}
      <ThdrCard accentBorder>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: palette.accent }}
            >
              Employee Field Operations
            </div>
            <h1 className="text-xl font-extrabold text-white mt-0.5">
              Crew Communications &amp; Checklists
            </h1>
            <p className="text-xs mt-1" style={{ color: palette.textMuted }}>
              {openChecklistCount} open checklist{openChecklistCount === 1 ? '' : 's'} ·{' '}
              {crewMessages.length} crew message{crewMessages.length === 1 ? '' : 's'} synced with
              office
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-sky-200/25 bg-[#0B1B32]/60 p-1 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setActiveTab('checklists')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                activeTab === 'checklists'
                  ? 'thdr-tab-electric'
                  : 'border-transparent text-sky-100/80 hover:text-white'
              }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              Checklists ({openChecklistCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('messages')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                activeTab === 'messages'
                  ? 'thdr-tab-electric'
                  : 'border-transparent text-sky-100/80 hover:text-white'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Messages ({crewMessages.length})
            </button>
          </div>
        </div>
      </ThdrCard>

      {/* TAB 1: JOB CHECKLISTS */}
      {activeTab === 'checklists' && (
        <div className="space-y-4">
          {/* Toolbar: Status Filter + Quick Starter Templates */}
          <ThdrCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'open', 'in_progress', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                      statusFilter === st
                        ? 'thdr-tab-electric'
                        : 'bg-[#0B1B32]/50 text-sky-100/80 hover:text-white border-sky-200/20'
                    }`}
                  >
                    {st === 'all'
                      ? 'All'
                      : st === 'in_progress'
                        ? 'In Progress'
                        : st === 'completed'
                          ? 'Completed'
                          : 'Open'}
                  </button>
                ))}
              </div>

              <ThdrPrimaryButton
                orangeAccent
                onClick={() => setShowNewChecklist((v) => !v)}
              >
                {showNewChecklist ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                <span>{showNewChecklist ? 'Close Form' : 'New Checklist'}</span>
              </ThdrPrimaryButton>
            </div>

            {/* 1-Tap Starter Templates */}
            <div className="mt-3 pt-3 border-t border-sky-200/15 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-sky-200/75">Quick Templates:</span>
              {CREW_CHECKLIST_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id)}
                  className="px-2.5 py-1 rounded-lg border border-sky-200/25 bg-[#0B1B32]/45 hover:bg-white/10 text-[11px] font-semibold text-sky-100 cursor-pointer"
                >
                  + {tpl.title}
                </button>
              ))}
            </div>
          </ThdrCard>

          {/* New Checklist Form */}
          {showNewChecklist && (
            <ThdrCard accentBorder>
              <form onSubmit={(e) => void handleCreateChecklist(e)} className="space-y-3">
                <div className="text-sm font-extrabold text-white">Create Job-Site Checklist</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-sky-100 mb-1">
                      Checklist Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={chkTitle}
                      onChange={(e) => setChkTitle(e.target.value)}
                      placeholder="e.g., Kitchen Demo & Prep Checklist"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-sky-100 mb-1">
                      Project / Job Name
                    </label>
                    <input
                      type="text"
                      list="crew-project-list"
                      value={chkProject}
                      onChange={(e) => setChkProject(e.target.value)}
                      placeholder="e.g., Miller Kitchen Remodel"
                      className={inputClass}
                    />
                    <datalist id="crew-project-list">
                      {projectSuggestions.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-sky-100 mb-1">
                      Assigned To
                    </label>
                    <select
                      value={chkAssignedTo}
                      onChange={(e) => setChkAssignedTo(e.target.value)}
                      className={inputClass}
                    >
                      <option value="All Crew" className="bg-[#08172E]">
                        All Crew
                      </option>
                      {employees
                        .filter((e) => e.active)
                        .map((emp) => (
                          <option key={emp.id} value={emp.name} className="bg-[#08172E]">
                            {emp.name} ({emp.role})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-sky-100 mb-1">Target Date</label>
                    <input
                      type="date"
                      value={chkDueDate}
                      onChange={(e) => setChkDueDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-sky-100 mb-1">Priority</label>
                    <select
                      value={chkPriority}
                      onChange={(e) => setChkPriority(e.target.value as CrewChecklistPriority)}
                      className={inputClass}
                    >
                      <option value="standard" className="bg-[#08172E]">
                        Standard
                      </option>
                      <option value="urgent" className="bg-[#08172E]">
                        Urgent / Priority
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-sky-100 mb-1">
                    Checklist Tasks (one task per line) *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={chkItemsText}
                    onChange={(e) => setChkItemsText(e.target.value)}
                    placeholder={'Lay floor protection\nVerify material count\nSweep and lock up site'}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-sky-100 mb-1">
                    Job-Site Instructions / Notes
                  </label>
                  <input
                    type="text"
                    value={chkNotes}
                    onChange={(e) => setChkNotes(e.target.value)}
                    placeholder="Gate code, material staging notes, homeowner preferences..."
                    className={inputClass}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <ThdrSecondaryButton onClick={() => setShowNewChecklist(false)}>
                    Cancel
                  </ThdrSecondaryButton>
                  <ThdrPrimaryButton type="submit" orangeAccent disabled={savingChecklist}>
                    <ClipboardCheck className="h-4 w-4" />
                    <span>{savingChecklist ? 'Saving...' : 'Save Checklist'}</span>
                  </ThdrPrimaryButton>
                </div>
              </form>
            </ThdrCard>
          )}

          {/* Checklist Cards */}
          {filteredChecklists.length === 0 ? (
            <ThdrCard>
              <div className="py-8 text-center space-y-2">
                <ClipboardCheck className="h-9 w-9 text-sky-200/50 mx-auto" />
                <div className="text-sm font-extrabold text-white">No checklists yet</div>
                <p className="text-xs text-sky-100/70 max-w-md mx-auto">
                  Start with one of the quick templates above or create a custom job-site checklist
                  for your crew.
                </p>
              </div>
            </ThdrCard>
          ) : (
            <div className="space-y-3">
              {filteredChecklists.map((chk) => {
                const total = chk.items.length;
                const done = chk.items.filter((i) => i.done).length;
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                const isEditingNotes = editingNotesId === chk.id;

                return (
                  <ThdrCard key={chk.id} accentBorder={chk.priority === 'urgent' && chk.status !== 'completed'}>
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-sky-200/80">
                            {chk.priority === 'urgent' && (
                              <span className="inline-flex items-center gap-1 font-extrabold text-[#4DA3FF]">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Urgent
                              </span>
                            )}
                            {chk.projectName && (
                              <>
                                {chk.priority === 'urgent' && <span aria-hidden="true">·</span>}
                                <span className="font-bold text-[#4DA3FF]">{chk.projectName}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>Assigned: {chk.assignedTo || 'All Crew'}</span>
                            {chk.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">Due {chk.dueDate}</span>
                              </>
                            )}
                          </div>
                          <h2 className="text-base font-extrabold text-white mt-0.5">{chk.title}</h2>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-xs font-mono font-extrabold tabular-nums ${
                              chk.status === 'completed' ? 'text-[#4DA3FF]' : 'text-sky-100'
                            }`}
                          >
                            {done}/{total} ({pct}%)
                          </span>
                          {isContractorAdmin && (
                            <button
                              type="button"
                              onClick={() => void deleteCrewChecklist(chk.id)}
                              title="Delete Checklist"
                              className="p-1.5 rounded-lg text-sky-200/60 hover:text-[#E6E6E6] hover:bg-white/10 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="h-1.5 w-full rounded-full bg-[#0B1B32]/70 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            chk.status === 'completed' ? 'bg-[#4DA3FF]' : 'bg-[#4DA3FF]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {/* Checklist Items */}
                      <div className="divide-y divide-sky-200/15">
                        {chk.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void toggleCrewChecklistItem(chk.id, item.id)}
                            className="w-full py-2.5 flex items-start gap-3 text-left hover:bg-white/5 px-1.5 rounded-lg transition-colors cursor-pointer"
                          >
                            {item.done ? (
                              <CheckSquare className="h-5 w-5 text-[#4DA3FF] shrink-0 mt-0.5" />
                            ) : (
                              <Square className="h-5 w-5 text-sky-200/60 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-xs sm:text-sm font-semibold ${
                                  item.done ? 'line-through text-sky-200/55' : 'text-white'
                                }`}
                              >
                                {item.label}
                              </div>
                              {item.done && item.completedBy && (
                                <div className="text-[11px] text-[#4DA3FF] mt-0.5">
                                  Checked off by {item.completedBy}
                                  {item.completedAt ? ` · ${item.completedAt}` : ''}
                                </div>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>

                      {/* Site Notes Area */}
                      <div className="pt-2 border-t border-sky-200/15">
                        {isEditingNotes ? (
                          <div className="space-y-2">
                            <textarea
                              rows={2}
                              value={notesDraft}
                              onChange={(e) => setNotesDraft(e.target.value)}
                              placeholder="Add field notes, blockers, or punch-list updates..."
                              className={inputClass}
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingNotesId(null)}
                                className="px-3 py-1.5 rounded-lg border border-sky-200/25 text-xs font-bold text-sky-100 hover:bg-white/10 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSaveNotes(chk.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-xs font-bold text-white cursor-pointer"
                              >
                                Save Notes
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div className="text-xs text-sky-100/80">
                              <span className="font-bold text-sky-200">Field Notes: </span>
                              {chk.notes ? chk.notes : 'No site notes added yet.'}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNotesId(chk.id);
                                setNotesDraft(chk.notes || '');
                              }}
                              className="text-xs font-bold text-[#4DA3FF] hover:underline shrink-0 cursor-pointer"
                            >
                              {chk.notes ? 'Edit Notes' : 'Add Note'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </ThdrCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CREW COMMUNICATIONS FEED */}
      {activeTab === 'messages' && (
        <div className="space-y-4">
          {/* Quick Post Composer */}
          <ThdrCard accentBorder>
            <form onSubmit={(e) => void handlePostMessage(e)} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-extrabold text-white">Post Crew Update or Message</div>
                <span className="text-[11px] text-sky-200/75">
                  Visible immediately to office &amp; field team
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-sky-100 mb-1">Topic Channel</label>
                  <select
                    value={msgChannel}
                    onChange={(e) => setMsgChannel(e.target.value as CrewMessageChannel)}
                    className={inputClass}
                  >
                    {(Object.keys(CREW_MESSAGE_CHANNEL_LABELS) as CrewMessageChannel[]).map(
                      (ch) => (
                        <option key={ch} value={ch} className="bg-[#08172E]">
                          {CREW_MESSAGE_CHANNEL_LABELS[ch]}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-sky-100 mb-1">
                    Job / Site Tag (Optional)
                  </label>
                  <input
                    type="text"
                    list="crew-project-list"
                    value={msgProject}
                    onChange={(e) => setMsgProject(e.target.value)}
                    placeholder="e.g., Miller Kitchen Remodel"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <textarea
                  rows={3}
                  required
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Share a job-site status update, material pickup request, schedule question, or safety notice..."
                  className={inputClass}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs text-sky-100">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={msgUrgent}
                      onChange={(e) => setMsgUrgent(e.target.checked)}
                      className="h-4 w-4 accent-[#0078FF]"
                    />
                    <span className="font-semibold">Flag Urgent</span>
                  </label>
                  {isContractorAdmin && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={msgPinned}
                        onChange={(e) => setMsgPinned(e.target.checked)}
                        className="h-4 w-4 accent-[#0078FF]"
                      />
                      <span className="font-semibold">Pin Office Announcement</span>
                    </label>
                  )}
                </div>

                <ThdrPrimaryButton type="submit" orangeAccent disabled={postingMsg}>
                  <Send className="h-4 w-4" />
                  <span>{postingMsg ? 'Posting...' : 'Post Message'}</span>
                </ThdrPrimaryButton>
              </div>
            </form>
          </ThdrCard>

          {/* Channel Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setChannelFilter('all')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                channelFilter === 'all'
                  ? 'thdr-tab-electric'
                  : 'bg-[#10284B]/70 text-sky-100/80 border-sky-200/20 hover:text-white'
              }`}
            >
              All Channels
            </button>
            {(Object.keys(CREW_MESSAGE_CHANNEL_LABELS) as CrewMessageChannel[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                  channelFilter === ch
                    ? 'thdr-tab-electric'
                    : 'bg-[#10284B]/70 text-sky-100/80 border-sky-200/20 hover:text-white'
                }`}
              >
                {CREW_MESSAGE_CHANNEL_LABELS[ch]}
              </button>
            ))}
          </div>

          {/* Messages Feed */}
          {filteredMessages.length === 0 ? (
            <ThdrCard>
              <div className="py-8 text-center space-y-2">
                <MessageSquare className="h-9 w-9 text-sky-200/50 mx-auto" />
                <div className="text-sm font-extrabold text-white">No crew messages yet</div>
                <p className="text-xs text-sky-100/70">
                  Post a job update, material run request, or morning dispatch note above.
                </p>
              </div>
            </ThdrCard>
          ) : (
            <div className="space-y-3">
              {filteredMessages.map((msg) => {
                const canDelete = isContractorAdmin || msg.ownerId === user?.uid;
                const roleLabel =
                  msg.authorRole === 'platform_owner'
                    ? 'Owner'
                    : msg.authorRole === 'contractor_admin'
                      ? 'Office Admin'
                      : 'Field Crew';

                return (
                  <ThdrCard key={msg.id} accentBorder={msg.pinned || msg.urgent}>
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-sky-200/80">
                          <span className="font-extrabold text-white">{msg.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-sky-200">{roleLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#4DA3FF]">
                            {CREW_MESSAGE_CHANNEL_LABELS[msg.channel]}
                          </span>
                          {msg.projectName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-sky-100">{msg.projectName}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] tabular-nums">
                            {msg.createdAtLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isContractorAdmin && (
                            <button
                              type="button"
                              onClick={() => void toggleCrewMessagePinned(msg.id)}
                              title={msg.pinned ? 'Unpin message' : 'Pin announcement'}
                              className={`p-1.5 rounded-lg hover:bg-white/10 cursor-pointer ${
                                msg.pinned ? 'text-[#4DA3FF]' : 'text-sky-200/55 hover:text-white'
                              }`}
                            >
                              <Pin className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void deleteCrewMessage(msg.id)}
                              title="Delete message"
                              className="p-1.5 rounded-lg text-sky-200/55 hover:text-[#E6E6E6] hover:bg-white/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {(msg.pinned || msg.urgent) && (
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                          {msg.pinned && (
                            <span className="inline-flex items-center gap-1 text-[#4DA3FF]">
                              <Pin className="h-3 w-3" />
                              Pinned Office Announcement
                            </span>
                          )}
                          {msg.urgent && (
                            <span className="inline-flex items-center gap-1 text-[#4DA3FF]">
                              <AlertTriangle className="h-3 w-3" />
                              Urgent Attention Needed
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-xs sm:text-sm text-sky-50/95 leading-relaxed whitespace-pre-wrap">
                        {msg.body}
                      </p>
                    </div>
                  </ThdrCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Subtle status confirmation footer */}
      <div className="flex items-center gap-2 text-[11px] text-sky-200/70 px-1">
        <CheckCircle2 className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
        <span>
          Checklists and crew messages stay isolated to your company workspace and sync live across
          Field App and Admin Portal.
        </span>
      </div>
    </div>
  );
};
