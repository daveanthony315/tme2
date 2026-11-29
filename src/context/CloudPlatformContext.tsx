import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import {
  clampNum,
  clampStr,
  ClientProposalStatus,
  DEFAULT_PUBLIC_PROFILE,
  EmployeeRecord,
  ExpenseCategory,
  ExpenseRecord,
  makeSafeDocId,
  PublicProfileData,
  QuoteRequestLead,
  QuoteRequestStatus,
  SharedProposalRoomSummary,
  SharedProposalSnapshot,
  TimeEntryRecord,
  WebAdminSection,
  WorkspaceMode,
} from '../types/cloudModels';

const LOCAL_CLOUD_KEYS = {
  employees: 'thdr_cloud_employees_v1',
  timeEntries: 'thdr_cloud_time_v1',
  expenses: 'thdr_cloud_expenses_v1',
  leads: 'thdr_cloud_leads_v1',
  sharedProposals: 'thdr_cloud_shared_v1',
  publicProfile: 'thdr_cloud_public_profile_v1',
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota
  }
}

function parseInitialRouteFromUrl(): { mode: WorkspaceMode; shareId: string | null } {
  try {
    const params = new URLSearchParams(window.location.search);
    const propParam = params.get('proposal');
    if (propParam && /^[a-zA-Z0-9_-]{3,128}$/.test(propParam)) {
      return { mode: 'client_proposal', shareId: propParam };
    }
    const modeParam = params.get('mode');
    if (modeParam === 'admin') return { mode: 'web_admin', shareId: null };
    if (modeParam === 'field') return { mode: 'field_app', shareId: null };
  } catch {
    // ignore
  }
  return { mode: 'public_site', shareId: null };
}

export interface CloudPlatformContextValue {
  // Auth
  user: User | null;
  authReady: boolean;
  isVerifiedContractor: boolean;
  isAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;

  // Navigation Mode
  mode: WorkspaceMode;
  setMode: (next: WorkspaceMode) => void;
  adminSection: WebAdminSection;
  setAdminSection: (section: WebAdminSection) => void;
  activeShareId: string | null;
  openClientProposal: (shareId: string) => void;

  // Cloud-Backed Collections
  employees: EmployeeRecord[];
  timeEntries: TimeEntryRecord[];
  expenses: ExpenseRecord[];
  quoteRequests: QuoteRequestLead[];
  sharedProposals: SharedProposalSnapshot[];
  publicProfile: PublicProfileData;
  loadingCloudData: boolean;

  // Employee CRUD
  addEmployee: (input: {
    name: string;
    role: string;
    hourlyRate: number;
    phone: string;
  }) => Promise<EmployeeRecord>;
  toggleEmployeeActive: (id: string) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;

  // Time Entries CRUD
  addTimeEntry: (input: {
    employeeId: string;
    estimateNumericId?: number | null;
    projectName: string;
    workDate: string;
    hours: number;
    billable: boolean;
    notes: string;
  }) => Promise<void>;
  toggleTimeEntryApproved: (id: string) => Promise<void>;
  deleteTimeEntry: (id: string) => Promise<void>;

  // Expenses CRUD
  addExpense: (input: {
    estimateNumericId?: number | null;
    projectName: string;
    category: ExpenseCategory;
    vendor: string;
    description: string;
    amount: number;
    expenseDate: string;
  }) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  // Public Quote Leads
  submitPublicQuoteRequest: (input: {
    name: string;
    email: string;
    phone: string;
    address: string;
    serviceType: string;
    timeline: string;
    estimatedSqFt?: number;
    ballparkLow?: number;
    ballparkHigh?: number;
    scopeDescription: string;
    measurementsSummary?: string;
    projectDescription?: string;
    additionalNotes?: string;
    projectCondition?: string;
    renovationProjectType?: string;
    isPreliminaryEstimate?: boolean;
  }) => Promise<string>;
  updateLeadStatus: (
    leadId: string,
    status: QuoteRequestStatus,
    convertedEstimateId?: number | null
  ) => Promise<void>;
  deleteLead: (leadId: string) => Promise<void>;

  // Shared Client Proposals
  publishSharedProposal: (input: {
    estimateNumericId: number;
    existingShareId?: string;
    companyName: string;
    companyLogoUrl?: string;
    companyTagline?: string;
    companyPhone?: string;
    companyEmail?: string;
    companyAddress?: string;
    customerName: string;
    projectName: string;
    docType: 'estimate' | 'proposal';
    date: string;
    validUntil: string;
    depositPercent: number;
    termsText: string;
    subtotal: number;
    discount: number;
    tax: number;
    grandTotal: number;
    currencySymbol: string;
    roomSummaries: SharedProposalRoomSummary[];
  }) => Promise<string>;
  fetchSharedProposal: (shareId: string) => Promise<SharedProposalSnapshot | null>;
  submitClientProposalResponse: (
    shareId: string,
    status: Extract<ClientProposalStatus, 'approved' | 'revision_requested'>,
    note: string
  ) => Promise<void>;

  // Public Website Profile
  savePublicProfile: (next: PublicProfileData) => Promise<void>;
}

const CloudPlatformContext = createContext<CloudPlatformContextValue | null>(null);

export const CloudPlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => parseInitialRouteFromUrl(), []);
  const [mode, setModeState] = useState<WorkspaceMode>(initial.mode);
  const [adminSection, setAdminSection] = useState<WebAdminSection>('dashboard');
  const [activeShareId, setActiveShareId] = useState<string | null>(initial.shareId);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingCloudData, setLoadingCloudData] = useState(false);

  const [employees, setEmployees] = useState<EmployeeRecord[]>(() =>
    readLocal<EmployeeRecord[]>(LOCAL_CLOUD_KEYS.employees, [])
  );
  const [timeEntries, setTimeEntries] = useState<TimeEntryRecord[]>(() =>
    readLocal<TimeEntryRecord[]>(LOCAL_CLOUD_KEYS.timeEntries, [])
  );
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() =>
    readLocal<ExpenseRecord[]>(LOCAL_CLOUD_KEYS.expenses, [])
  );
  const [quoteRequests, setQuoteRequests] = useState<QuoteRequestLead[]>(() =>
    readLocal<QuoteRequestLead[]>(LOCAL_CLOUD_KEYS.leads, [])
  );
  const [sharedProposals, setSharedProposals] = useState<SharedProposalSnapshot[]>(() =>
    readLocal<SharedProposalSnapshot[]>(LOCAL_CLOUD_KEYS.sharedProposals, [])
  );
  const [publicProfile, setPublicProfile] = useState<PublicProfileData>(() =>
    readLocal<PublicProfileData>(LOCAL_CLOUD_KEYS.publicProfile, DEFAULT_PUBLIC_PROFILE)
  );

  const isVerifiedContractor = Boolean(user && user.emailVerified);
  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  );

  // Persist local mirror for instant load & offline resilience
  useEffect(() => writeLocal(LOCAL_CLOUD_KEYS.employees, employees), [employees]);
  useEffect(() => writeLocal(LOCAL_CLOUD_KEYS.timeEntries, timeEntries), [timeEntries]);
  useEffect(() => writeLocal(LOCAL_CLOUD_KEYS.expenses, expenses), [expenses]);
  useEffect(() => writeLocal(LOCAL_CLOUD_KEYS.leads, quoteRequests), [quoteRequests]);
  useEffect(() => writeLocal(LOCAL_CLOUD_KEYS.sharedProposals, sharedProposals), [sharedProposals]);
  useEffect(() => writeLocal(LOCAL_CLOUD_KEYS.publicProfile, publicProfile), [publicProfile]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load public storefront branding on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'publicProfile', 'house_dr_cny'));
        if (active && snap.exists()) {
          const data = snap.data();
          setPublicProfile({
            companyName: String(data.companyName || DEFAULT_PUBLIC_PROFILE.companyName),
            tagline: String(data.tagline || DEFAULT_PUBLIC_PROFILE.tagline),
            serviceArea: String(data.serviceArea || DEFAULT_PUBLIC_PROFILE.serviceArea),
            phoneDisplay: String(data.phoneDisplay || DEFAULT_PUBLIC_PROFILE.phoneDisplay),
            emailDisplay: String(data.emailDisplay || DEFAULT_PUBLIC_PROFILE.emailDisplay),
            heroHeadline: String(data.heroHeadline || DEFAULT_PUBLIC_PROFILE.heroHeadline),
            heroSubheadline: String(data.heroSubheadline || DEFAULT_PUBLIC_PROFILE.heroSubheadline),
            squareEmblemUrl: typeof data.squareEmblemUrl === 'string' ? data.squareEmblemUrl : '',
            wideLogoUrl: typeof data.wideLogoUrl === 'string' ? data.wideLogoUrl : '',
            documentLogoUrl: typeof data.documentLogoUrl === 'string' ? data.documentLogoUrl : '',
            heroPhotoUrl: typeof data.heroPhotoUrl === 'string' ? data.heroPhotoUrl : '',
            heroFocusPosition:
              data.heroFocusPosition === 'top' || data.heroFocusPosition === 'bottom'
                ? data.heroFocusPosition
                : 'center',
            heroOverlayStrength:
              typeof data.heroOverlayStrength === 'number'
                ? clampNum(data.heroOverlayStrength, 40, 85)
                : DEFAULT_PUBLIC_PROFILE.heroOverlayStrength,
            heroBackdropMode: data.heroBackdropMode === 'solid' ? 'solid' : 'photo',
            headerLogoMode:
              data.headerLogoMode === 'wide_logo' || data.headerLogoMode === 'text_only'
                ? data.headerLogoMode
                : 'emblem_and_text',
            footerLogoMode:
              data.footerLogoMode === 'emblem_and_text' || data.footerLogoMode === 'text_only'
                ? data.footerLogoMode
                : 'wide_logo',
            renovationLowPerSqFt:
              typeof data.renovationLowPerSqFt === 'number'
                ? clampNum(data.renovationLowPerSqFt, 0, 5000)
                : DEFAULT_PUBLIC_PROFILE.renovationLowPerSqFt,
            renovationHighPerSqFt:
              typeof data.renovationHighPerSqFt === 'number'
                ? clampNum(data.renovationHighPerSqFt, 0, 5000)
                : DEFAULT_PUBLIC_PROFILE.renovationHighPerSqFt,
          });
        }
      } catch {
        // Fallback to local / default public profile cleanly
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Attach Firestore real-time listeners ONLY when authReady && verified user
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setLoadingCloudData(false);
      return;
    }

    setLoadingCloudData(true);
    const uid = user.uid;
    const unsubs: (() => void)[] = [];

    // 1. Employees
    const empQ = query(collection(db, 'employees'), where('ownerId', '==', uid));
    unsubs.push(
      onSnapshot(
        empQ,
        (snap) => {
          const rows: EmployeeRecord[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              ownerId: String(v.ownerId ?? uid),
              name: String(v.name ?? ''),
              role: String(v.role ?? ''),
              hourlyRate: Number(v.hourlyRate ?? 0),
              phone: String(v.phone ?? ''),
              active: Boolean(v.active ?? true),
            };
          });
          setEmployees(rows.sort((a, b) => a.name.localeCompare(b.name)));
          setLoadingCloudData(false);
        },
        (error) => {
          setLoadingCloudData(false);
          handleFirestoreError(error, OperationType.LIST, 'employees');
        }
      )
    );

    // 2. Time Entries
    const timeQ = query(collection(db, 'timeEntries'), where('ownerId', '==', uid));
    unsubs.push(
      onSnapshot(
        timeQ,
        (snap) => {
          const rows: TimeEntryRecord[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              ownerId: String(v.ownerId ?? uid),
              employeeId: String(v.employeeId ?? ''),
              employeeName: String(v.employeeName ?? ''),
              estimateNumericId: v.estimateNumericId != null ? Number(v.estimateNumericId) : null,
              projectName: String(v.projectName ?? ''),
              workDate: String(v.workDate ?? ''),
              hours: Number(v.hours ?? 0),
              hourlyRate: Number(v.hourlyRate ?? 0),
              laborCost: Number(v.laborCost ?? 0),
              billable: Boolean(v.billable ?? true),
              approved: Boolean(v.approved ?? false),
              notes: String(v.notes ?? ''),
            };
          });
          setTimeEntries(rows.sort((a, b) => b.workDate.localeCompare(a.workDate)));
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'timeEntries');
        }
      )
    );

    // 3. Expenses
    const expQ = query(collection(db, 'expenses'), where('ownerId', '==', uid));
    unsubs.push(
      onSnapshot(
        expQ,
        (snap) => {
          const rows: ExpenseRecord[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              ownerId: String(v.ownerId ?? uid),
              estimateNumericId: v.estimateNumericId != null ? Number(v.estimateNumericId) : null,
              projectName: String(v.projectName ?? ''),
              category: (v.category as ExpenseCategory) ?? 'materials',
              vendor: String(v.vendor ?? ''),
              description: String(v.description ?? ''),
              amount: Number(v.amount ?? 0),
              expenseDate: String(v.expenseDate ?? ''),
            };
          });
          setExpenses(rows.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)));
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'expenses');
        }
      )
    );

    // 4. Shared Proposals owned by contractor
    const shareQ = query(collection(db, 'sharedProposals'), where('ownerId', '==', uid));
    unsubs.push(
      onSnapshot(
        shareQ,
        (snap) => {
          const rows: SharedProposalSnapshot[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              shareId: d.id,
              ownerId: String(v.ownerId ?? uid),
              estimateNumericId: Number(v.estimateNumericId ?? 0),
              companyName: String(v.companyName ?? ''),
              companyTagline: v.companyTagline ? String(v.companyTagline) : '',
              companyPhone: v.companyPhone ? String(v.companyPhone) : '',
              companyEmail: v.companyEmail ? String(v.companyEmail) : '',
              companyAddress: v.companyAddress ? String(v.companyAddress) : '',
              customerName: String(v.customerName ?? ''),
              projectName: String(v.projectName ?? ''),
              docType: v.docType === 'proposal' ? 'proposal' : 'estimate',
              date: String(v.date ?? ''),
              validUntil: String(v.validUntil ?? ''),
              depositPercent: Number(v.depositPercent ?? 0),
              termsText: String(v.termsText ?? ''),
              subtotal: Number(v.subtotal ?? 0),
              discount: Number(v.discount ?? 0),
              tax: Number(v.tax ?? 0),
              grandTotal: Number(v.grandTotal ?? 0),
              currencySymbol: String(v.currencySymbol ?? '$'),
              roomSummaries: Array.isArray(v.roomSummaries) ? v.roomSummaries : [],
              clientStatus: (v.clientStatus as ClientProposalStatus) ?? 'pending',
              clientResponseNote: String(v.clientResponseNote ?? ''),
            };
          });
          setSharedProposals(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'sharedProposals');
        }
      )
    );

    // 5. Public Website Quote Requests (Admin-only list per PII Isolation rules)
    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'quoteRequests'),
          (snap) => {
            const rows: QuoteRequestLead[] = snap.docs.map((d) => {
              const v = d.data();
              const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
              return {
                id: d.id,
                name: String(v.name ?? ''),
                email: String(v.email ?? ''),
                phone: String(v.phone ?? ''),
                address: String(v.address ?? ''),
                serviceType: String(v.serviceType ?? ''),
                timeline: String(v.timeline ?? ''),
                estimatedSqFt: v.estimatedSqFt != null ? Number(v.estimatedSqFt) : undefined,
                ballparkLow: v.ballparkLow != null ? Number(v.ballparkLow) : undefined,
                ballparkHigh: v.ballparkHigh != null ? Number(v.ballparkHigh) : undefined,
                scopeDescription: String(v.scopeDescription ?? ''),
                measurementsSummary: v.measurementsSummary ? String(v.measurementsSummary) : undefined,
                projectDescription: v.projectDescription ? String(v.projectDescription) : undefined,
                additionalNotes: v.additionalNotes ? String(v.additionalNotes) : undefined,
                projectCondition: v.projectCondition ? String(v.projectCondition) : undefined,
                renovationProjectType: v.renovationProjectType ? String(v.renovationProjectType) : undefined,
                isPreliminaryEstimate:
                  typeof v.isPreliminaryEstimate === 'boolean' ? v.isPreliminaryEstimate : undefined,
                status: (v.status as QuoteRequestStatus) ?? 'new',
                convertedEstimateId:
                  v.convertedEstimateId != null ? Number(v.convertedEstimateId) : null,
                createdAtLabel: createdTs
                  ? createdTs.toLocaleDateString()
                  : new Date().toLocaleDateString(),
              };
            });
            setQuoteRequests(rows);
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'quoteRequests');
          }
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAdmin]);

  const setMode = useCallback((next: WorkspaceMode) => {
    setModeState(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('proposal');
      if (next === 'web_admin') url.searchParams.set('mode', 'admin');
      else if (next === 'field_app') url.searchParams.set('mode', 'field');
      else url.searchParams.delete('mode');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history errors in sandboxed iframes
    }
  }, []);

  const openClientProposal = useCallback((shareId: string) => {
    setActiveShareId(shareId);
    setModeState('client_proposal');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      url.searchParams.set('proposal', shareId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  const signIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  // Employee CRUD
  const addEmployee = useCallback(
    async (input: { name: string; role: string; hourlyRate: number; phone: string }) => {
      const id = makeSafeDocId('emp');
      const ownerId = user?.uid ?? 'local_contractor';
      const record: EmployeeRecord = {
        id,
        ownerId,
        name: clampStr(input.name, 120) || 'Crew Member',
        role: clampStr(input.role, 80) || 'Technician',
        hourlyRate: clampNum(input.hourlyRate, 0, 2000),
        phone: clampStr(input.phone, 40),
        active: true,
      };
      if (isVerifiedContractor && user) {
        const path = `employees/${id}`;
        try {
          await setDoc(doc(db, 'employees', id), {
            ownerId: user.uid,
            name: record.name,
            role: record.role,
            hourlyRate: record.hourlyRate,
            phone: record.phone,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setEmployees((prev) => [...prev, record]);
      }
      return record;
    },
    [isVerifiedContractor, user]
  );

  const toggleEmployeeActive = useCallback(
    async (id: string) => {
      const target = employees.find((e) => e.id === id);
      if (!target) return;
      const nextActive = !target.active;
      if (isVerifiedContractor && user) {
        const path = `employees/${id}`;
        try {
          await updateDoc(doc(db, 'employees', id), {
            active: nextActive,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setEmployees((prev) =>
          prev.map((e) => (e.id === id ? { ...e, active: nextActive } : e))
        );
      }
    },
    [employees, isVerifiedContractor, user]
  );

  const deleteEmployee = useCallback(
    async (id: string) => {
      if (isVerifiedContractor && user) {
        const path = `employees/${id}`;
        try {
          await deleteDoc(doc(db, 'employees', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setEmployees((prev) => prev.filter((e) => e.id !== id));
      }
    },
    [isVerifiedContractor, user]
  );

  // Time Entries CRUD
  const addTimeEntry = useCallback(
    async (input: {
      employeeId: string;
      estimateNumericId?: number | null;
      projectName: string;
      workDate: string;
      hours: number;
      billable: boolean;
      notes: string;
    }) => {
      const emp = employees.find((e) => e.id === input.employeeId);
      if (!emp) throw new Error('Select a valid employee first.');
      const id = makeSafeDocId('time');
      const hours = clampNum(input.hours, 0.25, 24);
      const hourlyRate = clampNum(emp.hourlyRate, 0, 2000);
      const laborCost = Math.round(hours * hourlyRate * 100) / 100;
      const record: TimeEntryRecord = {
        id,
        ownerId: user?.uid ?? 'local_contractor',
        employeeId: emp.id,
        employeeName: emp.name,
        estimateNumericId: input.estimateNumericId ?? null,
        projectName: clampStr(input.projectName, 200) || 'General Job Site',
        workDate: clampStr(input.workDate, 32) || new Date().toISOString().slice(0, 10),
        hours,
        hourlyRate,
        laborCost,
        billable: input.billable,
        approved: false,
        notes: clampStr(input.notes, 500),
      };
      if (isVerifiedContractor && user) {
        const path = `timeEntries/${id}`;
        try {
          await setDoc(doc(db, 'timeEntries', id), {
            ownerId: user.uid,
            employeeId: record.employeeId,
            employeeName: record.employeeName,
            estimateNumericId: record.estimateNumericId ?? null,
            projectName: record.projectName,
            workDate: record.workDate,
            hours: record.hours,
            hourlyRate: record.hourlyRate,
            laborCost: record.laborCost,
            billable: record.billable,
            approved: false,
            notes: record.notes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setTimeEntries((prev) => [record, ...prev]);
      }
    },
    [employees, isVerifiedContractor, user]
  );

  const toggleTimeEntryApproved = useCallback(
    async (id: string) => {
      const target = timeEntries.find((t) => t.id === id);
      if (!target) return;
      const nextApproved = !target.approved;
      if (isVerifiedContractor && user) {
        const path = `timeEntries/${id}`;
        try {
          await updateDoc(doc(db, 'timeEntries', id), {
            approved: nextApproved,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setTimeEntries((prev) =>
          prev.map((t) => (t.id === id ? { ...t, approved: nextApproved } : t))
        );
      }
    },
    [timeEntries, isVerifiedContractor, user]
  );

  const deleteTimeEntry = useCallback(
    async (id: string) => {
      if (isVerifiedContractor && user) {
        const path = `timeEntries/${id}`;
        try {
          await deleteDoc(doc(db, 'timeEntries', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setTimeEntries((prev) => prev.filter((t) => t.id !== id));
      }
    },
    [isVerifiedContractor, user]
  );

  // Expenses CRUD
  const addExpense = useCallback(
    async (input: {
      estimateNumericId?: number | null;
      projectName: string;
      category: ExpenseCategory;
      vendor: string;
      description: string;
      amount: number;
      expenseDate: string;
    }) => {
      const id = makeSafeDocId('exp');
      const record: ExpenseRecord = {
        id,
        ownerId: user?.uid ?? 'local_contractor',
        estimateNumericId: input.estimateNumericId ?? null,
        projectName: clampStr(input.projectName, 200),
        category: input.category,
        vendor: clampStr(input.vendor, 140) || 'Supplier',
        description: clampStr(input.description, 400),
        amount: clampNum(input.amount, 0, 10000000),
        expenseDate: clampStr(input.expenseDate, 32) || new Date().toISOString().slice(0, 10),
      };
      if (isVerifiedContractor && user) {
        const path = `expenses/${id}`;
        try {
          await setDoc(doc(db, 'expenses', id), {
            ownerId: user.uid,
            estimateNumericId: record.estimateNumericId ?? null,
            projectName: record.projectName,
            category: record.category,
            vendor: record.vendor,
            description: record.description,
            amount: record.amount,
            expenseDate: record.expenseDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setExpenses((prev) => [record, ...prev]);
      }
    },
    [isVerifiedContractor, user]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (isVerifiedContractor && user) {
        const path = `expenses/${id}`;
        try {
          await deleteDoc(doc(db, 'expenses', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setExpenses((prev) => prev.filter((e) => e.id !== id));
      }
    },
    [isVerifiedContractor, user]
  );

  // Public Quote Request submission (Always writes to Firestore so homeowner leads hit the cloud!)
  const submitPublicQuoteRequest = useCallback(
    async (input: {
      name: string;
      email: string;
      phone: string;
      address: string;
      serviceType: string;
      timeline: string;
      estimatedSqFt?: number;
      ballparkLow?: number;
      ballparkHigh?: number;
      scopeDescription: string;
      measurementsSummary?: string;
      projectDescription?: string;
      additionalNotes?: string;
      projectCondition?: string;
      renovationProjectType?: string;
      isPreliminaryEstimate?: boolean;
    }) => {
      const id = makeSafeDocId('lead');
      const payload: Record<string, unknown> = {
        name: clampStr(input.name, 120),
        email: clampStr(input.email, 180),
        phone: clampStr(input.phone, 40),
        address: clampStr(input.address, 240),
        serviceType: clampStr(input.serviceType, 100),
        timeline: clampStr(input.timeline, 60),
        scopeDescription: clampStr(input.scopeDescription, 2000),
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.estimatedSqFt != null && input.estimatedSqFt > 0) {
        payload.estimatedSqFt = clampNum(input.estimatedSqFt, 0, 500000);
      }
      if (input.ballparkLow != null && input.ballparkLow >= 0) {
        payload.ballparkLow = clampNum(input.ballparkLow, 0, 10000000);
      }
      if (input.ballparkHigh != null && input.ballparkHigh >= 0) {
        payload.ballparkHigh = clampNum(input.ballparkHigh, 0, 10000000);
      }
      if (input.measurementsSummary?.trim()) {
        payload.measurementsSummary = clampStr(input.measurementsSummary, 1000);
      }
      if (input.projectDescription?.trim()) {
        payload.projectDescription = clampStr(input.projectDescription, 1000);
      }
      if (input.additionalNotes?.trim()) {
        payload.additionalNotes = clampStr(input.additionalNotes, 1000);
      }
      if (input.projectCondition?.trim()) {
        payload.projectCondition = clampStr(input.projectCondition, 200);
      }
      if (input.renovationProjectType?.trim()) {
        payload.renovationProjectType = clampStr(input.renovationProjectType, 120);
      }
      if (typeof input.isPreliminaryEstimate === 'boolean') {
        payload.isPreliminaryEstimate = input.isPreliminaryEstimate;
      }

      const path = `quoteRequests/${id}`;
      try {
        await setDoc(doc(db, 'quoteRequests', id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }

      // Also mirror locally if user isn't admin-synced yet
      if (!isAdmin) {
        const localLead: QuoteRequestLead = {
          id,
          name: String(payload.name),
          email: String(payload.email),
          phone: String(payload.phone),
          address: String(payload.address),
          serviceType: String(payload.serviceType),
          timeline: String(payload.timeline),
          estimatedSqFt: input.estimatedSqFt,
          ballparkLow: input.ballparkLow,
          ballparkHigh: input.ballparkHigh,
          scopeDescription: String(payload.scopeDescription),
          measurementsSummary: input.measurementsSummary,
          projectDescription: input.projectDescription,
          additionalNotes: input.additionalNotes,
          projectCondition: input.projectCondition,
          renovationProjectType: input.renovationProjectType,
          isPreliminaryEstimate: input.isPreliminaryEstimate,
          status: 'new',
          convertedEstimateId: null,
          createdAtLabel: new Date().toLocaleDateString(),
        };
        setQuoteRequests((prev) => [localLead, ...prev]);
      }

      return id;
    },
    [isAdmin]
  );

  const updateLeadStatus = useCallback(
    async (leadId: string, status: QuoteRequestStatus, convertedEstimateId?: number | null) => {
      if (isAdmin) {
        const path = `quoteRequests/${leadId}`;
        try {
          const patch: Record<string, unknown> = {
            status,
            updatedAt: serverTimestamp(),
          };
          if (convertedEstimateId !== undefined) {
            patch.convertedEstimateId = convertedEstimateId;
          }
          await updateDoc(doc(db, 'quoteRequests', leadId), patch);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setQuoteRequests((prev) =>
          prev.map((l) =>
            l.id === leadId
              ? {
                  ...l,
                  status,
                  convertedEstimateId:
                    convertedEstimateId !== undefined ? convertedEstimateId : l.convertedEstimateId,
                }
              : l
          )
        );
      }
    },
    [isAdmin]
  );

  const deleteLead = useCallback(
    async (leadId: string) => {
      if (isAdmin) {
        const path = `quoteRequests/${leadId}`;
        try {
          await deleteDoc(doc(db, 'quoteRequests', leadId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setQuoteRequests((prev) => prev.filter((l) => l.id !== leadId));
      }
    },
    [isAdmin]
  );

  // Shared Client Proposals
  const publishSharedProposal = useCallback(
    async (input: {
      estimateNumericId: number;
      existingShareId?: string;
      companyName: string;
      companyLogoUrl?: string;
      companyTagline?: string;
      companyPhone?: string;
      companyEmail?: string;
      companyAddress?: string;
      customerName: string;
      projectName: string;
      docType: 'estimate' | 'proposal';
      date: string;
      validUntil: string;
      depositPercent: number;
      termsText: string;
      subtotal: number;
      discount: number;
      tax: number;
      grandTotal: number;
      currencySymbol: string;
      roomSummaries: SharedProposalRoomSummary[];
    }) => {
      const shareId =
        input.existingShareId && /^[a-zA-Z0-9_-]{4,128}$/.test(input.existingShareId)
          ? input.existingShareId
          : makeSafeDocId('prop');
      const ownerId = user?.uid ?? 'local_contractor';

      const snapshot: SharedProposalSnapshot = {
        shareId,
        ownerId,
        estimateNumericId: clampNum(input.estimateNumericId, 1, 999999999),
        companyName: clampStr(input.companyName, 160) || 'The House DR CNY',
        companyLogoUrl: clampStr(input.companyLogoUrl, 300000),
        companyTagline: clampStr(input.companyTagline, 180),
        companyPhone: clampStr(input.companyPhone, 40),
        companyEmail: clampStr(input.companyEmail, 180),
        companyAddress: clampStr(input.companyAddress, 240),
        customerName: clampStr(input.customerName, 160) || 'Valued Client',
        projectName: clampStr(input.projectName, 200) || 'Home Remodeling Project',
        docType: input.docType,
        date: clampStr(input.date, 32),
        validUntil: clampStr(input.validUntil, 32),
        depositPercent: clampNum(input.depositPercent, 0, 100),
        termsText: clampStr(input.termsText, 4000),
        subtotal: clampNum(input.subtotal, 0, 100000000),
        discount: clampNum(input.discount, 0, 100000000),
        tax: clampNum(input.tax, 0, 100000000),
        grandTotal: clampNum(input.grandTotal, 0, 100000000),
        currencySymbol: clampStr(input.currencySymbol, 8) || '$',
        roomSummaries: input.roomSummaries.slice(0, 50),
        clientStatus: 'pending',
        clientResponseNote: '',
      };

      if (isVerifiedContractor && user) {
        const path = `sharedProposals/${shareId}`;
        try {
          const ref = doc(db, 'sharedProposals', shareId);
          const existing = await getDoc(ref);
          const baseFields = {
            companyName: snapshot.companyName,
            companyLogoUrl: snapshot.companyLogoUrl ?? '',
            companyTagline: snapshot.companyTagline ?? '',
            companyPhone: snapshot.companyPhone ?? '',
            companyEmail: snapshot.companyEmail ?? '',
            companyAddress: snapshot.companyAddress ?? '',
            customerName: snapshot.customerName,
            projectName: snapshot.projectName,
            docType: snapshot.docType,
            date: snapshot.date,
            validUntil: snapshot.validUntil,
            depositPercent: snapshot.depositPercent,
            termsText: snapshot.termsText,
            subtotal: snapshot.subtotal,
            discount: snapshot.discount,
            tax: snapshot.tax,
            grandTotal: snapshot.grandTotal,
            currencySymbol: snapshot.currencySymbol,
            roomSummaries: snapshot.roomSummaries,
            updatedAt: serverTimestamp(),
          };
          if (existing.exists()) {
            await updateDoc(ref, {
              ...baseFields,
              clientStatus: 'pending',
              clientResponseNote: '',
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              estimateNumericId: snapshot.estimateNumericId,
              ...baseFields,
              clientStatus: 'pending',
              clientResponseNote: '',
              createdAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      } else {
        setSharedProposals((prev) => {
          const exists = prev.some((p) => p.shareId === shareId);
          return exists ? prev.map((p) => (p.shareId === shareId ? snapshot : p)) : [snapshot, ...prev];
        });
      }

      return shareId;
    },
    [isVerifiedContractor, user]
  );

  const fetchSharedProposal = useCallback(
    async (shareId: string): Promise<SharedProposalSnapshot | null> => {
      const localMatch = sharedProposals.find((s) => s.shareId === shareId);
      const path = `sharedProposals/${shareId}`;
      try {
        const snap = await getDoc(doc(db, 'sharedProposals', shareId));
        if (!snap.exists()) return localMatch ?? null;
        const v = snap.data();
        return {
          shareId: snap.id,
          ownerId: String(v.ownerId ?? ''),
          estimateNumericId: Number(v.estimateNumericId ?? 0),
          companyName: String(v.companyName ?? ''),
          companyLogoUrl: v.companyLogoUrl ? String(v.companyLogoUrl) : '',
          companyTagline: v.companyTagline ? String(v.companyTagline) : '',
          companyPhone: v.companyPhone ? String(v.companyPhone) : '',
          companyEmail: v.companyEmail ? String(v.companyEmail) : '',
          companyAddress: v.companyAddress ? String(v.companyAddress) : '',
          customerName: String(v.customerName ?? ''),
          projectName: String(v.projectName ?? ''),
          docType: v.docType === 'proposal' ? 'proposal' : 'estimate',
          date: String(v.date ?? ''),
          validUntil: String(v.validUntil ?? ''),
          depositPercent: Number(v.depositPercent ?? 0),
          termsText: String(v.termsText ?? ''),
          subtotal: Number(v.subtotal ?? 0),
          discount: Number(v.discount ?? 0),
          tax: Number(v.tax ?? 0),
          grandTotal: Number(v.grandTotal ?? 0),
          currencySymbol: String(v.currencySymbol ?? '$'),
          roomSummaries: Array.isArray(v.roomSummaries) ? v.roomSummaries : [],
          clientStatus: (v.clientStatus as ClientProposalStatus) ?? 'pending',
          clientResponseNote: String(v.clientResponseNote ?? ''),
        };
      } catch (error) {
        if (localMatch) return localMatch;
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
    [sharedProposals]
  );

  const submitClientProposalResponse = useCallback(
    async (
      shareId: string,
      status: Extract<ClientProposalStatus, 'approved' | 'revision_requested'>,
      note: string
    ) => {
      const cleanNote = clampStr(note, 1500);
      const path = `sharedProposals/${shareId}`;
      try {
        const ref = doc(db, 'sharedProposals', shareId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            clientStatus: status,
            clientResponseNote: cleanNote,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        // If local-only preview, update local state; otherwise report Firestore error
        const isLocal = sharedProposals.some((p) => p.shareId === shareId && p.ownerId === 'local_contractor');
        if (!isLocal) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
      setSharedProposals((prev) =>
        prev.map((p) =>
          p.shareId === shareId
            ? { ...p, clientStatus: status, clientResponseNote: cleanNote }
            : p
        )
      );
    },
    [sharedProposals]
  );

  const savePublicProfile = useCallback(
    async (next: PublicProfileData) => {
      const clean: PublicProfileData = {
        companyName: clampStr(next.companyName, 140) || DEFAULT_PUBLIC_PROFILE.companyName,
        tagline: clampStr(next.tagline, 180),
        serviceArea: clampStr(next.serviceArea, 160),
        phoneDisplay: clampStr(next.phoneDisplay, 40),
        emailDisplay: clampStr(next.emailDisplay, 160),
        heroHeadline: clampStr(next.heroHeadline, 160) || DEFAULT_PUBLIC_PROFILE.heroHeadline,
        heroSubheadline:
          clampStr(next.heroSubheadline, 400) || DEFAULT_PUBLIC_PROFILE.heroSubheadline,
        squareEmblemUrl: clampStr(next.squareEmblemUrl, 300000),
        wideLogoUrl: clampStr(next.wideLogoUrl, 300000),
        documentLogoUrl: clampStr(next.documentLogoUrl, 300000),
        heroPhotoUrl: clampStr(next.heroPhotoUrl, 300000),
        heroFocusPosition:
          next.heroFocusPosition === 'top' || next.heroFocusPosition === 'bottom'
            ? next.heroFocusPosition
            : 'center',
        heroOverlayStrength: clampNum(
          next.heroOverlayStrength ?? DEFAULT_PUBLIC_PROFILE.heroOverlayStrength,
          40,
          85
        ),
        heroBackdropMode: next.heroBackdropMode === 'solid' ? 'solid' : 'photo',
        headerLogoMode:
          next.headerLogoMode === 'wide_logo' || next.headerLogoMode === 'text_only'
            ? next.headerLogoMode
            : 'emblem_and_text',
        footerLogoMode:
          next.footerLogoMode === 'emblem_and_text' || next.footerLogoMode === 'text_only'
            ? next.footerLogoMode
            : 'wide_logo',
        renovationLowPerSqFt: clampNum(
          next.renovationLowPerSqFt ?? DEFAULT_PUBLIC_PROFILE.renovationLowPerSqFt,
          0,
          5000
        ),
        renovationHighPerSqFt: clampNum(
          next.renovationHighPerSqFt ?? DEFAULT_PUBLIC_PROFILE.renovationHighPerSqFt,
          0,
          5000
        ),
      };
      if ((clean.renovationHighPerSqFt ?? 0) < (clean.renovationLowPerSqFt ?? 0)) {
        clean.renovationHighPerSqFt = clean.renovationLowPerSqFt;
      }
      setPublicProfile(clean);
      if (isAdmin) {
        const path = 'publicProfile/house_dr_cny';
        try {
          await setDoc(doc(db, 'publicProfile', 'house_dr_cny'), {
            ...clean,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
    },
    [isAdmin]
  );

  const value: CloudPlatformContextValue = {
    user,
    authReady,
    isVerifiedContractor,
    isAdmin,
    authBusy,
    authError,
    signIn,
    signOut,
    mode,
    setMode,
    adminSection,
    setAdminSection,
    activeShareId,
    openClientProposal,
    employees,
    timeEntries,
    expenses,
    quoteRequests,
    sharedProposals,
    publicProfile,
    loadingCloudData,
    addEmployee,
    toggleEmployeeActive,
    deleteEmployee,
    addTimeEntry,
    toggleTimeEntryApproved,
    deleteTimeEntry,
    addExpense,
    deleteExpense,
    submitPublicQuoteRequest,
    updateLeadStatus,
    deleteLead,
    publishSharedProposal,
    fetchSharedProposal,
    submitClientProposalResponse,
    savePublicProfile,
  };

  return (
    <CloudPlatformContext.Provider value={value}>
      {children}
    </CloudPlatformContext.Provider>
  );
};

export function useCloudPlatform(): CloudPlatformContextValue {
  const ctx = useContext(CloudPlatformContext);
  if (!ctx) throw new Error('useCloudPlatform must be used inside CloudPlatformProvider');
  return ctx;
}
