import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  FilePlus2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ConfirmActionDialog,
  ThdrCard,
  ThdrDangerButton,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrTextField,
} from '../components/CommonComponents';
import { ColorHexCodec, Customer } from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

interface CustomerFormState {
  id?: number;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

const EMPTY_FORM: CustomerFormState = {
  name: '',
  company: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
};

export const CustomersScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    customers,
    savedProposals,
    palette,
    settings,
    saveCustomer,
    deleteCustomer,
    startNewEstimate,
    startNewProposal,
  } = useEstimator();

  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<CustomerFormState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Customer | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    );
  }, [customers, query]);

  const statsByCustomer = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const p of savedProposals) {
      const key = p.customer.trim().toLowerCase();
      if (!key) continue;
      const cur = map.get(key) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += p.total;
      map.set(key, cur);
    }
    return map;
  }, [savedProposals]);

  return (
    <div
      className={
        embedded
          ? 'flex w-full flex-col gap-4'
          : 'mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 pb-10'
      }
    >
      <ThdrCard className={embedded ? '' : 'sticky top-2 z-20'}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">Customers</h1>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: palette.textMuted }}>
              Store client contacts locally and launch prefilled estimates or proposals in one
              tap.
            </p>
          </div>
          <ThdrPrimaryButton orangeAccent onClick={() => setEditing({ ...EMPTY_FORM })}>
            <UserPlus className="h-4 w-4" />
            <span>Add Customer</span>
          </ThdrPrimaryButton>
        </div>

        <div className="mt-4 relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: palette.textMuted }}
          />
          <ThdrTextField
            value={query}
            onChange={setQuery}
            placeholder="Search customers by name, company, phone, email, or address..."
            className="[&_input]:pl-9"
          />
        </div>
      </ThdrCard>

      {filtered.length === 0 ? (
        <ThdrCard>
          <div className="py-10 text-center">
            <Users
              className="mx-auto h-10 w-10 mb-2 opacity-60"
              style={{ color: palette.brandHighlight }}
            />
            <div className="text-base font-extrabold">No customers found</div>
            <p className="mt-1 text-xs" style={{ color: palette.textMuted }}>
              Add your first client to prefill customer details on estimates, proposals, and
              PDFs.
            </p>
          </div>
        </ThdrCard>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((cust) => {
            const st = statsByCustomer.get(cust.name.trim().toLowerCase()) ?? {
              count: 0,
              total: 0,
            };
            return (
              <ThdrCard key={cust.id}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-extrabold">{cust.name}</h2>
                      {cust.company && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={{
                            backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.14),
                            color: palette.brandHighlight,
                          }}
                        >
                          {cust.company}
                        </span>
                      )}
                    </div>
                    <div
                      className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs"
                      style={{ color: palette.textMuted }}
                    >
                      {cust.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" />
                          {cust.phone}
                        </span>
                      )}
                      {cust.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5" />
                          {cust.email}
                        </span>
                      )}
                      {cust.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {cust.address}
                        </span>
                      )}
                    </div>
                    {cust.notes && (
                      <p className="mt-2 text-xs italic" style={{ color: palette.textMuted }}>
                        {cust.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-start sm:items-end shrink-0">
                    <div className="text-xs font-bold" style={{ color: palette.textMuted }}>
                      {st.count} linked doc{st.count === 1 ? '' : 's'}
                    </div>
                    <div
                      className="text-base font-extrabold font-mono-num"
                      style={{ color: palette.accent }}
                    >
                      {EstimatorEngine.formatMoney(st.total, settings.currencySymbol)}
                    </div>
                  </div>
                </div>

                <ThdrSubCard className="mt-3">
                  <div className="flex flex-wrap gap-2">
                    <ThdrPrimaryButton onClick={() => startNewEstimate(cust)}>
                      <FilePlus2 className="h-4 w-4" />
                      <span>New Estimate</span>
                    </ThdrPrimaryButton>
                    <ThdrPrimaryButton orangeAccent onClick={() => startNewProposal(cust)}>
                      <FileCheck2 className="h-4 w-4" />
                      <span>New Proposal</span>
                    </ThdrPrimaryButton>
                    <ThdrSecondaryButton
                      onClick={() =>
                        setEditing({
                          id: cust.id,
                          name: cust.name,
                          company: cust.company,
                          phone: cust.phone,
                          email: cust.email,
                          address: cust.address,
                          notes: cust.notes,
                        })
                      }
                    >
                      <Pencil className="h-4 w-4" />
                      <span>Edit</span>
                    </ThdrSecondaryButton>
                    <ThdrDangerButton
                      className="ml-auto"
                      onClick={() => setPendingDelete(cust)}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Delete</span>
                    </ThdrDangerButton>
                  </div>
                </ThdrSubCard>
              </ThdrCard>
            );
          })}
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editing.name.trim()) return;
              saveCustomer(editing);
              setEditing(null);
            }}
            className="w-full max-w-lg rounded-2xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{
              backgroundColor: palette.surface,
              border: `1.5px solid ${palette.outline}`,
              color: palette.textPrimary,
            }}
          >
            <h2 className="text-lg font-extrabold">
              {editing.id ? 'Edit Customer' : 'Add New Customer'}
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              <ThdrTextField
                label="Customer Name *"
                value={editing.name}
                onChange={(v) => setEditing({ ...editing, name: v })}
                placeholder="e.g. Jordan Rivera"
              />
              <ThdrTextField
                label="Company / Property Label"
                value={editing.company}
                onChange={(v) => setEditing({ ...editing, company: v })}
                placeholder="e.g. Rivera Residence"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ThdrTextField
                  label="Phone"
                  value={editing.phone}
                  onChange={(v) => setEditing({ ...editing, phone: v })}
                  placeholder="(555) 123-4567"
                />
                <ThdrTextField
                  label="Email"
                  value={editing.email}
                  onChange={(v) => setEditing({ ...editing, email: v })}
                  placeholder="client@example.com"
                />
              </div>
              <ThdrTextField
                label="Street Address"
                value={editing.address}
                onChange={(v) => setEditing({ ...editing, address: v })}
                placeholder="123 Main St, City, ST"
              />
              <ThdrTextField
                label="Notes"
                value={editing.notes}
                onChange={(v) => setEditing({ ...editing, notes: v })}
                placeholder="Gate code, preferred contact hours, project notes..."
                multiline
                rows={3}
              />
            </div>
            <div className="mt-5 flex justify-end gap-2.5">
              <ThdrSecondaryButton onClick={() => setEditing(null)}>Cancel</ThdrSecondaryButton>
              <ThdrPrimaryButton
                type="submit"
                orangeAccent
                disabled={!editing.name.trim()}
              >
                Save Customer
              </ThdrPrimaryButton>
            </div>
          </form>
        </div>
      )}

      {pendingDelete && (
        <ConfirmActionDialog
          title="Delete Customer?"
          message={`Remove "${pendingDelete.name}" from your customer directory? Existing saved documents will keep their customer text.`}
          confirmText="Delete"
          onConfirm={() => deleteCustomer(pendingDelete.id)}
          onDismiss={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
};
