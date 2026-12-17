import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  Inbox,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  subscribeWorkspaceToken,
} from '../firebase';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  CONTRACTOR_FORM_TEMPLATES,
  DriveFormFile,
  GoogleFormDetail,
  GoogleFormResponseView,
  NewFormQuestionInput,
  NewQuestionKind,
  WorkspaceAuthExpiredError,
  addQuestionToGoogleForm,
  createGoogleForm,
  deleteGoogleForm,
  extractGoogleFormId,
  extractLeadFromFormResponse,
  getGoogleForm,
  listGoogleFormResponses,
  listGoogleForms,
} from '../domain/googleFormsApi';
import {
  CONTRACTOR_DOC_TEMPLATES,
  DriveDocFile,
  GoogleDocDetail,
  appendTextToGoogleDoc,
  createGoogleDoc,
  deleteGoogleDoc,
  extractGoogleDocId,
  formatSavedDocumentForGoogleDoc,
  getGoogleDoc,
  listGoogleDocs,
  replaceGoogleDocContent,
} from '../domain/googleDocsApi';
import { documentTypeTitle } from '../types/models';

interface PendingConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

const GoogleSignInMaterialButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}> = ({ onClick, disabled = false, label = 'Sign in with Google' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center justify-center gap-3 rounded-lg border border-[#747775] bg-white px-4 py-2.5 text-sm font-medium text-[#1F1F1F] shadow-xs transition-all hover:bg-[#F8FAFD] hover:shadow-sm active:scale-[0.99] disabled:opacity-60 cursor-pointer"
  >
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="h-5 w-5 shrink-0 block"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
    <span>{label}</span>
  </button>
);

export const GoogleWorkspaceHub: React.FC<{ variant: 'admin' | 'field' }> = ({ variant }) => {
  const { setAdminSection, user } = useCloudPlatform();
  const {
    savedProposals,
    settings,
    priceBook,
    startEstimateFromLead,
    setRoute,
    showSnackbar,
  } = useEstimator();

  const [activeTab, setActiveTab] = useState<'forms' | 'docs'>('forms');
  const [accessToken, setAccessToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirmation | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Forms state
  const [formsList, setFormsList] = useState<DriveFormFile[]>([]);
  const [formsLoading, setFormsLoading] = useState(false);
  const [formsSearch, setFormsSearch] = useState('');
  const [directFormInput, setDirectFormInput] = useState('');
  const [activeForm, setActiveForm] = useState<GoogleFormDetail | null>(null);
  const [formResponses, setFormResponses] = useState<GoogleFormResponseView[]>([]);
  const [formSubTab, setFormSubTab] = useState<'questions' | 'responses'>('questions');
  const [formDetailLoading, setFormDetailLoading] = useState(false);
  const [copiedResponder, setCopiedResponder] = useState(false);

  // Create Form modal state
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [selectedFormTemplateId, setSelectedFormTemplateId] = useState(
    CONTRACTOR_FORM_TEMPLATES[0].id
  );
  const [newFormTitle, setNewFormTitle] = useState(CONTRACTOR_FORM_TEMPLATES[0].defaultTitle);
  const [newFormDesc, setNewFormDesc] = useState(CONTRACTOR_FORM_TEMPLATES[0].formDescription);

  // Add Question state
  const [addQTitle, setAddQTitle] = useState('');
  const [addQKind, setAddQKind] = useState<NewQuestionKind>('short_text');
  const [addQRequired, setAddQRequired] = useState(false);
  const [addQOptionsText, setAddQOptionsText] = useState('');

  // Docs state
  const [docsList, setDocsList] = useState<DriveDocFile[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsSearch, setDocsSearch] = useState('');
  const [directDocInput, setDirectDocInput] = useState('');
  const [activeDoc, setActiveDoc] = useState<GoogleDocDetail | null>(null);
  const [docDetailLoading, setDocDetailLoading] = useState(false);
  const [docDraftBody, setDocDraftBody] = useState('');
  const [docAppendText, setDocAppendText] = useState('');
  const [docEditMode, setDocEditMode] = useState<'view' | 'edit'>('view');

  // Create Doc modal state
  const [createDocOpen, setCreateDocOpen] = useState(false);
  const [createDocSource, setCreateDocSource] = useState<'template' | 'saved_doc'>('template');
  const [selectedDocTemplateId, setSelectedDocTemplateId] = useState(
    CONTRACTOR_DOC_TEMPLATES[0].id
  );
  const [selectedSavedId, setSelectedSavedId] = useState<string>('');
  const [newDocTitle, setNewDocTitle] = useState(CONTRACTOR_DOC_TEMPLATES[0].defaultTitle);
  const [newDocBody, setNewDocBody] = useState(CONTRACTOR_DOC_TEMPLATES[0].bodyText);

  useEffect(() => {
    return subscribeWorkspaceToken((token) => setAccessToken(token));
  }, []);

  const handleWorkspaceError = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthExpiredError) {
        clearWorkspaceAccessToken();
        setAccessToken(null);
        setErrorMsg(err.message);
      } else {
        const msg = err instanceof Error ? err.message : 'Google Workspace request failed.';
        setErrorMsg(msg);
        showSnackbar(msg);
      }
    },
    [showSnackbar]
  );

  const handleConnectGoogle = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      const { accessToken: token } = await connectGoogleWorkspace();
      setAccessToken(token);
      showSnackbar('Connected to Google Forms & Google Docs');
    } catch (err) {
      handleWorkspaceError(err);
    } finally {
      setConnecting(false);
    }
  };

  const refreshForms = useCallback(
    async (tokenOverride?: string, queryOverride?: string) => {
      const tok = tokenOverride ?? accessToken;
      if (!tok) return;
      setFormsLoading(true);
      setErrorMsg(null);
      try {
        const files = await listGoogleForms(tok, queryOverride ?? formsSearch);
        setFormsList(files);
      } catch (err) {
        handleWorkspaceError(err);
      } finally {
        setFormsLoading(false);
      }
    },
    [accessToken, formsSearch, handleWorkspaceError]
  );

  const refreshDocs = useCallback(
    async (tokenOverride?: string, queryOverride?: string) => {
      const tok = tokenOverride ?? accessToken;
      if (!tok) return;
      setDocsLoading(true);
      setErrorMsg(null);
      try {
        const files = await listGoogleDocs(tok, queryOverride ?? docsSearch);
        setDocsList(files);
      } catch (err) {
        handleWorkspaceError(err);
      } finally {
        setDocsLoading(false);
      }
    },
    [accessToken, docsSearch, handleWorkspaceError]
  );

  useEffect(() => {
    if (!accessToken) return;
    if (activeTab === 'forms') {
      void refreshForms(accessToken, '');
    } else {
      void refreshDocs(accessToken, '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, activeTab]);

  const openFormById = async (rawId: string) => {
    if (!accessToken) return;
    const formId = extractGoogleFormId(rawId);
    if (!formId) {
      setErrorMsg('Enter a valid Google Form ID or URL.');
      return;
    }
    setFormDetailLoading(true);
    setErrorMsg(null);
    try {
      const detail = await getGoogleForm(accessToken, formId);
      setActiveForm(detail);
      const responses = await listGoogleFormResponses(accessToken, detail);
      setFormResponses(responses);
    } catch (err) {
      handleWorkspaceError(err);
    } finally {
      setFormDetailLoading(false);
    }
  };

  const openDocById = async (rawId: string) => {
    if (!accessToken) return;
    const docId = extractGoogleDocId(rawId);
    if (!docId) {
      setErrorMsg('Enter a valid Google Doc ID or URL.');
      return;
    }
    setDocDetailLoading(true);
    setErrorMsg(null);
    try {
      const detail = await getGoogleDoc(accessToken, docId);
      setActiveDoc(detail);
      setDocDraftBody(detail.bodyText);
      setDocEditMode('view');
      setDocAppendText('');
    } catch (err) {
      handleWorkspaceError(err);
    } finally {
      setDocDetailLoading(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    setErrorMsg(null);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err) {
      setConfirmState(null);
      handleWorkspaceError(err);
    } finally {
      setConfirmBusy(false);
    }
  };

  // --- Mutating Form Actions (ALL require explicit confirmation modal) ---

  const requestCreateForm = () => {
    if (!accessToken) return;
    const template =
      CONTRACTOR_FORM_TEMPLATES.find((t) => t.id === selectedFormTemplateId) ??
      CONTRACTOR_FORM_TEMPLATES[0];
    const title = newFormTitle.trim() || template.defaultTitle;
    const questionCount = template.questions.length;

    setConfirmState({
      title: 'Create Google Form in Your Drive?',
      description: `This will create a new Google Form titled "${title}" in your Google Drive${
        questionCount > 0 ? ` with ${questionCount} pre-built question(s)` : ''
      }.`,
      confirmLabel: 'Create Google Form',
      onConfirm: async () => {
        const created = await createGoogleForm(accessToken, {
          title,
          description: newFormDesc,
          questions: template.questions,
        });
        setCreateFormOpen(false);
        setActiveForm(created);
        setFormResponses([]);
        setFormSubTab('questions');
        showSnackbar(`Created Google Form "${created.title}"`);
        void refreshForms(accessToken);
      },
    });
  };

  const requestAddQuestion = () => {
    if (!accessToken || !activeForm) return;
    const cleanTitle = addQTitle.trim();
    if (!cleanTitle) {
      setErrorMsg('Enter a question title before adding it to the form.');
      return;
    }
    const options =
      addQKind === 'radio' || addQKind === 'checkbox'
        ? addQOptionsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    const payload: NewFormQuestionInput = {
      title: cleanTitle,
      kind: addQKind,
      required: addQRequired,
      options,
    };

    setConfirmState({
      title: 'Add Question to Google Form?',
      description: `Add "${cleanTitle}" (${
        addQKind === 'short_text'
          ? 'Short Answer'
          : addQKind === 'paragraph'
            ? 'Paragraph'
            : addQKind === 'radio'
              ? 'Multiple Choice'
              : 'Checkboxes'
      }) to "${activeForm.title}"?`,
      confirmLabel: 'Add Question',
      onConfirm: async () => {
        const updated = await addQuestionToGoogleForm(
          accessToken,
          activeForm.formId,
          payload,
          activeForm.questions.length
        );
        setActiveForm(updated);
        setAddQTitle('');
        setAddQOptionsText('');
        setAddQRequired(false);
        showSnackbar(`Added question to "${updated.title}"`);
      },
    });
  };

  const requestDeleteForm = (formId: string, formName: string) => {
    if (!accessToken) return;
    setConfirmState({
      title: 'Permanently Delete Google Form?',
      description: `Are you sure you want to permanently delete "${formName}" from your Google Drive? This action cannot be undone.`,
      confirmLabel: 'Delete Form',
      destructive: true,
      onConfirm: async () => {
        await deleteGoogleForm(accessToken, formId);
        if (activeForm?.formId === formId) {
          setActiveForm(null);
          setFormResponses([]);
        }
        showSnackbar(`Deleted Google Form "${formName}"`);
        void refreshForms(accessToken);
      },
    });
  };

  const handleConvertResponseToEstimate = (resp: GoogleFormResponseView) => {
    if (!activeForm) return;
    const leadData = extractLeadFromFormResponse(activeForm.title, resp);
    startEstimateFromLead(leadData);
    if (variant === 'admin') {
      setAdminSection('estimate_builder');
    } else {
      setRoute('estimator');
    }
  };

  // --- Mutating Doc Actions (ALL require explicit confirmation modal) ---

  const requestCreateDoc = () => {
    if (!accessToken) return;
    const title = newDocTitle.trim() || 'Untitled Contractor Document';
    const bodyText = newDocBody;
    const sourceDesc =
      createDocSource === 'saved_doc'
        ? 'using the exported Estimate / Proposal details'
        : 'using the selected document content';

    setConfirmState({
      title: 'Create Google Doc in Your Drive?',
      description: `Create a new Google Doc titled "${title}" in your Google Drive ${sourceDesc}?`,
      confirmLabel: 'Create Google Doc',
      onConfirm: async () => {
        const created = await createGoogleDoc(accessToken, title, bodyText);
        setCreateDocOpen(false);
        setActiveDoc(created);
        setDocDraftBody(created.bodyText);
        setDocEditMode('view');
        showSnackbar(`Created Google Doc "${created.title}"`);
        void refreshDocs(accessToken);
      },
    });
  };

  const requestAppendDocText = () => {
    if (!accessToken || !activeDoc) return;
    const trimmed = docAppendText.trim();
    if (!trimmed) {
      setErrorMsg('Enter text to append to the document.');
      return;
    }
    setConfirmState({
      title: 'Append Content to Google Doc?',
      description: `Append ${trimmed.length} characters to the end of "${activeDoc.title}" in your Google Drive?`,
      confirmLabel: 'Append to Doc',
      onConfirm: async () => {
        const updated = await appendTextToGoogleDoc(accessToken, activeDoc.documentId, trimmed);
        setActiveDoc(updated);
        setDocDraftBody(updated.bodyText);
        setDocAppendText('');
        showSnackbar(`Updated "${updated.title}"`);
      },
    });
  };

  const requestSaveEditedDoc = () => {
    if (!accessToken || !activeDoc) return;
    setConfirmState({
      title: 'Overwrite Google Doc Content?',
      description: `Replace the body text of "${activeDoc.title}" in your Google Drive with your edited content?`,
      confirmLabel: 'Save Changes',
      onConfirm: async () => {
        const updated = await replaceGoogleDocContent(
          accessToken,
          activeDoc.documentId,
          docDraftBody
        );
        setActiveDoc(updated);
        setDocDraftBody(updated.bodyText);
        setDocEditMode('view');
        showSnackbar(`Saved changes to "${updated.title}"`);
      },
    });
  };

  const requestDeleteDoc = (docId: string, docName: string) => {
    if (!accessToken) return;
    setConfirmState({
      title: 'Permanently Delete Google Doc?',
      description: `Are you sure you want to permanently delete "${docName}" from your Google Drive? This action cannot be undone.`,
      confirmLabel: 'Delete Document',
      destructive: true,
      onConfirm: async () => {
        await deleteGoogleDoc(accessToken, docId);
        if (activeDoc?.documentId === docId) {
          setActiveDoc(null);
          setDocDraftBody('');
        }
        showSnackbar(`Deleted Google Doc "${docName}"`);
        void refreshDocs(accessToken);
      },
    });
  };

  const handleSelectSavedDocForExport = (savedIdStr: string) => {
    setSelectedSavedId(savedIdStr);
    const found = savedProposals.find((p) => String(p.id) === savedIdStr);
    if (!found) return;
    const formatted = formatSavedDocumentForGoogleDoc(found, settings, priceBook);
    setNewDocTitle(formatted.title);
    setNewDocBody(formatted.bodyText);
  };

  const handleSelectDocTemplate = (templateId: string) => {
    setSelectedDocTemplateId(templateId);
    const tpl =
      CONTRACTOR_DOC_TEMPLATES.find((t) => t.id === templateId) ?? CONTRACTOR_DOC_TEMPLATES[0];
    setNewDocTitle(tpl.defaultTitle);
    setNewDocBody(tpl.bodyText);
  };

  const handleSelectFormTemplate = (templateId: string) => {
    setSelectedFormTemplateId(templateId);
    const tpl =
      CONTRACTOR_FORM_TEMPLATES.find((t) => t.id === templateId) ?? CONTRACTOR_FORM_TEMPLATES[0];
    setNewFormTitle(tpl.defaultTitle);
    setNewFormDesc(tpl.formDescription);
  };

  const handleCopyResponderUri = (uri: string) => {
    if (!uri) return;
    navigator.clipboard?.writeText(uri).catch(() => {});
    setCopiedResponder(true);
    setTimeout(() => setCopiedResponder(false), 2000);
  };

  const containerClass =
    variant === 'field'
      ? 'mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-4 sm:px-5 pb-24 md:pb-8'
      : 'space-y-5';

  return (
    <div className={containerClass}>
      {/* Top Header & Service Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-slate-900">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#4DA3FF]">
              Google Workspace Integration
            </div>
            <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">
              Google Forms &amp; Google Docs
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Build client intake forms, turn Google Form responses straight into draft estimates,
              and export or edit project scopes, change orders, and proposals in Google Docs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('forms')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  activeTab === 'forms'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>Google Forms</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('docs')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  activeTab === 'docs'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Google Docs</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#4DA3FF]/55 bg-[#10284B]/80 px-4 py-3 text-xs font-semibold text-[#E6E6E6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#E6E6E6]" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-[#E6E6E6] hover:text-[#E6E6E6] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Official Google Sign-In Gate when Workspace OAuth access token is not in memory */}
      {!accessToken ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm text-slate-900">
          <div className="mx-auto max-w-lg space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0078FF]/15 border border-[#0078FF]/55 text-[#4DA3FF]">
              {activeTab === 'forms' ? (
                <ClipboardList className="h-6 w-6" />
              ) : (
                <FileText className="h-6 w-6" />
              )}
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Connect Google Forms &amp; Google Docs
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Sign in with Google to grant permission for this session to browse, create, and manage
              your Google Forms, read form responses, and create or edit Google Docs in your Drive.
              {user?.email ? ` Currently signed in as ${user.email}.` : ''}
            </p>
            <div className="pt-1 flex justify-center">
              <GoogleSignInMaterialButton
                onClick={() => void handleConnectGoogle()}
                disabled={connecting}
                label={connecting ? 'Connecting...' : 'Sign in with Google'}
              />
            </div>
          </div>
        </div>
      ) : activeTab === 'forms' ? (
        /* ==================== GOOGLE FORMS TAB ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Forms Library */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm text-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">Your Google Forms</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void refreshForms()}
                  disabled={formsLoading}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Refresh Forms"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${formsLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setCreateFormOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Form</span>
                </button>
              </div>
            </div>

            {/* Search Drive Forms */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void refreshForms(accessToken, formsSearch);
              }}
              className="flex gap-1.5"
            >
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={formsSearch}
                  onChange={(e) => setFormsSearch(e.target.value)}
                  placeholder="Search forms by name..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Find
              </button>
            </form>

            {/* Open Directly by Form ID or URL */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void openFormById(directFormInput);
              }}
              className="flex gap-1.5 pt-1 border-t border-slate-100"
            >
              <input
                type="text"
                value={directFormInput}
                onChange={(e) => setDirectFormInput(e.target.value)}
                placeholder="Or paste Google Form URL / ID..."
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Open
              </button>
            </form>

            {/* List */}
            <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto -mx-4 px-4">
              {formsLoading && formsList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Loading Google Forms...
                </div>
              ) : formsList.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <FolderOpen className="h-7 w-7 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500">
                    No Google Forms found. Create a client estimate intake form to get started.
                  </p>
                </div>
              ) : (
                formsList.map((f) => {
                  const selected = activeForm?.formId === f.id;
                  return (
                    <div
                      key={f.id}
                      className={`py-2.5 flex items-center justify-between gap-2 ${
                        selected ? 'bg-[#0078FF]/15 -mx-2 px-2 rounded-lg' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void openFormById(f.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-xs font-bold text-slate-900 truncate">{f.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {f.modifiedTime
                            ? `Updated ${new Date(f.modifiedTime).toLocaleDateString()}`
                            : 'Google Form'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteForm(f.id, f.name)}
                        className="p-1.5 text-slate-400 hover:text-[#E6E6E6] cursor-pointer shrink-0"
                        title={`Delete ${f.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Active Form Inspector & Responses */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-slate-900">
            {formDetailLoading ? (
              <div className="py-16 text-center text-xs font-semibold text-slate-500">
                Loading Google Form &amp; responses...
              </div>
            ) : !activeForm ? (
              <div className="py-16 text-center space-y-3">
                <ClipboardList className="h-10 w-10 text-slate-300 mx-auto" />
                <div className="text-sm font-extrabold text-slate-800">
                  Select a Google Form or Create One
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Choose any form on the left to inspect its questions, copy the live client link,
                  add new questions, or convert incoming homeowner responses straight into estimates.
                </p>
                <button
                  type="button"
                  onClick={() => setCreateFormOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Contractor Intake Form</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-extrabold text-slate-900 truncate">
                      {activeForm.title}
                    </h2>
                    {activeForm.description && (
                      <p className="text-xs text-slate-600 mt-0.5">{activeForm.description}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {activeForm.responderUri && (
                      <button
                        type="button"
                        onClick={() => handleCopyResponderUri(activeForm.responderUri)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                      >
                        {copiedResponder ? (
                          <Check className="h-3.5 w-3.5 text-[#4DA3FF]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedResponder ? 'Copied Link' : 'Copy Client Link'}</span>
                      </button>
                    )}
                    <a
                      href={`https://docs.google.com/forms/d/${encodeURIComponent(activeForm.formId)}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open in Google Forms</span>
                    </a>
                  </div>
                </div>

                {/* Sub-tabs: Questions vs Responses */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setFormSubTab('questions')}
                      className={`px-3 py-1.5 rounded-md cursor-pointer ${
                        formSubTab === 'questions'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Questions ({activeForm.questions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormSubTab('responses')}
                      className={`px-3 py-1.5 rounded-md cursor-pointer ${
                        formSubTab === 'responses'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Responses ({formResponses.length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openFormById(activeForm.formId)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Refresh Form &amp; Responses</span>
                  </button>
                </div>

                {formSubTab === 'questions' ? (
                  <div className="space-y-4">
                    {activeForm.questions.length === 0 ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                        This form has no questions yet. Add your first question below.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {activeForm.questions.map((q, idx) => (
                          <div
                            key={q.itemId}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-bold text-slate-900">
                                {idx + 1}. {q.title}
                                {q.required && <span className="text-[#E6E6E6] ml-1">*</span>}
                              </div>
                              <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                                {q.kindLabel}
                              </span>
                            </div>
                            {q.options.length > 0 && (
                              <div className="mt-1 text-[11px] text-slate-600">
                                Options: {q.options.join(' · ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add Question Composer */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                      <div className="text-xs font-extrabold text-slate-900">
                        Add Question to "{activeForm.title}"
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={addQTitle}
                          onChange={(e) => setAddQTitle(e.target.value)}
                          placeholder="Question text (e.g. Ceiling Height)"
                          className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                        <select
                          value={addQKind}
                          onChange={(e) => setAddQKind(e.target.value as NewQuestionKind)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 cursor-pointer"
                        >
                          <option value="short_text">Short Answer</option>
                          <option value="paragraph">Paragraph</option>
                          <option value="radio">Multiple Choice</option>
                          <option value="checkbox">Checkboxes</option>
                        </select>
                      </div>
                      {(addQKind === 'radio' || addQKind === 'checkbox') && (
                        <textarea
                          rows={3}
                          value={addQOptionsText}
                          onChange={(e) => setAddQOptionsText(e.target.value)}
                          placeholder="Enter one choice per line..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                      )}
                      <div className="flex items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={addQRequired}
                            onChange={(e) => setAddQRequired(e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          <span>Required question</span>
                        </label>
                        <button
                          type="button"
                          onClick={requestAddQuestion}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Question</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {formResponses.length === 0 ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center space-y-2">
                        <Inbox className="h-8 w-8 text-slate-300 mx-auto" />
                        <div className="text-xs font-bold text-slate-700">
                          No responses submitted yet
                        </div>
                        <p className="text-xs text-slate-500">
                          Copy the client link above and share it with homeowners to collect project
                          requests here.
                        </p>
                      </div>
                    ) : (
                      formResponses.map((resp) => (
                        <div
                          key={resp.responseId}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                            <div className="text-xs text-slate-600">
                              <span className="font-bold text-slate-900">
                                {resp.respondentEmail || 'Form Submission'}
                              </span>
                              {resp.lastSubmittedTime && (
                                <span className="ml-2 text-slate-500">
                                  · {new Date(resp.lastSubmittedTime).toLocaleString()}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleConvertResponseToEstimate(resp)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                            >
                              <span>Create Estimate from Response</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {resp.answers.map((ans) => (
                              <div key={ans.questionId} className="text-xs">
                                <div className="font-bold text-slate-700">{ans.questionTitle}</div>
                                <div className="text-slate-900">
                                  {ans.values.join(', ') || '—'}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ==================== GOOGLE DOCS TAB ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Google Docs Library */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm text-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">Your Google Docs</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void refreshDocs()}
                  disabled={docsLoading}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Refresh Docs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${docsLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateDocSource('template');
                    handleSelectDocTemplate(CONTRACTOR_DOC_TEMPLATES[0].id);
                    setCreateDocOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>New Doc</span>
                </button>
              </div>
            </div>

            {/* Quick Export Saved Estimate / Proposal to Google Docs */}
            {savedProposals.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCreateDocSource('saved_doc');
                  handleSelectSavedDocForExport(String(savedProposals[0].id));
                  setCreateDocOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#0078FF]/55 bg-[#0078FF]/15 hover:bg-[#0078FF]/15 text-[#4DA3FF] text-xs font-bold cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Export Estimate / Proposal to Google Docs</span>
              </button>
            )}

            {/* Search Docs */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void refreshDocs(accessToken, docsSearch);
              }}
              className="flex gap-1.5"
            >
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={docsSearch}
                  onChange={(e) => setDocsSearch(e.target.value)}
                  placeholder="Search docs by name..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Find
              </button>
            </form>

            {/* Open Directly by Doc ID or URL */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void openDocById(directDocInput);
              }}
              className="flex gap-1.5 pt-1 border-t border-slate-100"
            >
              <input
                type="text"
                value={directDocInput}
                onChange={(e) => setDirectDocInput(e.target.value)}
                placeholder="Or paste Google Doc URL / ID..."
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Open
              </button>
            </form>

            {/* Docs List */}
            <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto -mx-4 px-4">
              {docsLoading && docsList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Loading Google Docs...
                </div>
              ) : docsList.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <FolderOpen className="h-7 w-7 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500">
                    No Google Docs found. Create a scope of work or export an estimate to Google
                    Docs.
                  </p>
                </div>
              ) : (
                docsList.map((d) => {
                  const selected = activeDoc?.documentId === d.id;
                  return (
                    <div
                      key={d.id}
                      className={`py-2.5 flex items-center justify-between gap-2 ${
                        selected ? 'bg-[#0078FF]/15 -mx-2 px-2 rounded-lg' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void openDocById(d.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-xs font-bold text-slate-900 truncate">{d.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {d.modifiedTime
                            ? `Updated ${new Date(d.modifiedTime).toLocaleDateString()}`
                            : 'Google Doc'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteDoc(d.id, d.name)}
                        className="p-1.5 text-slate-400 hover:text-[#E6E6E6] cursor-pointer shrink-0"
                        title={`Delete ${d.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Active Google Doc Viewer / Editor */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-slate-900">
            {docDetailLoading ? (
              <div className="py-16 text-center text-xs font-semibold text-slate-500">
                Loading Google Doc...
              </div>
            ) : !activeDoc ? (
              <div className="py-16 text-center space-y-3">
                <FileText className="h-10 w-10 text-slate-300 mx-auto" />
                <div className="text-sm font-extrabold text-slate-800">
                  Select a Google Doc or Create One
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Read, append notes, or edit existing Google Docs in your Drive, create contractor
                  scopes and change orders from templates, or export any saved estimate or proposal
                  directly to Google Docs.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateDocSource('template');
                      handleSelectDocTemplate(CONTRACTOR_DOC_TEMPLATES[0].id);
                      setCreateDocOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    <span>Create Contractor Doc</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-extrabold text-slate-900 truncate">
                      {activeDoc.title}
                    </h2>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      Doc ID: {activeDoc.documentId}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setDocEditMode((prev) => (prev === 'view' ? 'edit' : 'view'))
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      {docEditMode === 'edit' ? 'Cancel Edit' : 'Edit Full Text'}
                    </button>
                    {activeDoc.webViewLink && (
                      <a
                        href={activeDoc.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open in Google Docs</span>
                      </a>
                    )}
                  </div>
                </div>

                {docEditMode === 'edit' ? (
                  <div className="space-y-3">
                    <textarea
                      rows={16}
                      value={docDraftBody}
                      onChange={(e) => setDocDraftBody(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDocDraftBody(activeDoc.bodyText);
                          setDocEditMode('view');
                        }}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={requestSaveEditedDoc}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Save to Google Docs</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 max-h-[380px] overflow-y-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                      {activeDoc.bodyText || '(Empty document)'}
                    </div>

                    {/* Quick Append Section */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                      <div className="text-xs font-extrabold text-slate-900">
                        Append Note or Addendum to "{activeDoc.title}"
                      </div>
                      <textarea
                        rows={3}
                        value={docAppendText}
                        onChange={(e) => setDocAppendText(e.target.value)}
                        placeholder="Add field notes, change order details, or client approvals to the bottom of this Google Doc..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={requestAppendDocText}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Append to Document</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== CREATE GOOGLE FORM MODAL ==================== */}
      {createFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-5 shadow-2xl text-slate-900 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold">Create New Google Form</h3>
              <button
                type="button"
                onClick={() => setCreateFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">Choose Template</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CONTRACTOR_FORM_TEMPLATES.map((tpl) => {
                  const active = selectedFormTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectFormTemplate(tpl.id)}
                      className={`rounded-xl border p-3 text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-[#0078FF]/55 bg-[#0078FF]/15'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-slate-900">{tpl.label}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                        {tpl.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Form Title</label>
                <input
                  type="text"
                  value={newFormTitle}
                  onChange={(e) => setNewFormTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Form Description
                </label>
                <textarea
                  rows={2}
                  value={newFormDesc}
                  onChange={(e) => setNewFormDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCreateFormOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestCreateForm}
                className="px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CREATE / EXPORT GOOGLE DOC MODAL ==================== */}
      {createDocOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 p-5 shadow-2xl text-slate-900 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold">Create Google Doc</h3>
              <button
                type="button"
                onClick={() => setCreateDocOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setCreateDocSource('template');
                  handleSelectDocTemplate(selectedDocTemplateId);
                }}
                className={`px-3 py-1.5 rounded-md cursor-pointer ${
                  createDocSource === 'template'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Contractor Template
              </button>
              {savedProposals.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCreateDocSource('saved_doc');
                    handleSelectSavedDocForExport(selectedSavedId || String(savedProposals[0].id));
                  }}
                  className={`px-3 py-1.5 rounded-md cursor-pointer ${
                    createDocSource === 'saved_doc'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Export Saved Estimate / Proposal
                </button>
              )}
            </div>

            {createDocSource === 'template' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CONTRACTOR_DOC_TEMPLATES.map((tpl) => {
                  const active = selectedDocTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectDocTemplate(tpl.id)}
                      className={`rounded-xl border p-3 text-left cursor-pointer ${
                        active
                          ? 'border-[#0078FF]/55 bg-[#0078FF]/15'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-slate-900">{tpl.label}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                        {tpl.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Select Saved Estimate or Proposal
                </label>
                <select
                  value={selectedSavedId}
                  onChange={(e) => handleSelectSavedDocForExport(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  {savedProposals.map((doc) => (
                    <option key={doc.id} value={String(doc.id)}>
                      #{doc.id} · {documentTypeTitle(doc.docType)} · {doc.project} ({doc.customer})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Document Content Preview
                </label>
                <textarea
                  rows={8}
                  value={newDocBody}
                  onChange={(e) => setNewDocBody(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCreateDocOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestCreateDoc}
                className="px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MANDATORY EXPLICIT CONFIRMATION DIALOG ==================== */}
      {confirmState && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 shadow-2xl text-slate-900 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  confirmState.destructive
                    ? 'bg-[#10284B]/80 text-[#E6E6E6]'
                    : 'bg-[#0078FF]/15 text-[#4DA3FF]'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900">{confirmState.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmState.description}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void executeConfirmedAction()}
                className={`px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-50 ${
                  confirmState.destructive
                    ? 'bg-[#10284B] hover:bg-[#10284B]'
                    : 'bg-[#0078FF] hover:bg-[#0078FF]'
                }`}
              >
                {confirmBusy ? 'Working...' : confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
