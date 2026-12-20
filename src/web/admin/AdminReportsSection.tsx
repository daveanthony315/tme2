import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Plus, Receipt, Trash2, TrendingUp } from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { todayIsoDate } from '../../domain/codec';
import { EstimatorEngine } from '../../domain/estimatorEngine';
import { ExpenseCategory } from '../../types/cloudModels';
import { ProposalStatus } from '../../types/models';

const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; color: string }[] = [
  { value: 'materials', label: 'Materials & Supplies', color: '#0078FF' },
  { value: 'subcontractor', label: 'Subcontractors', color: '#2A4E7D' },
  { value: 'equipment', label: 'Equipment / Rental', color: '#4DA3FF' },
  { value: 'permits', label: 'Permits & Inspections', color: '#0052B8' },
  { value: 'fuel', label: 'Fuel & Fleet', color: '#9BB4D4' },
  { value: 'overhead', label: 'Office & Overhead', color: '#E6E6E6' },
  { value: 'other', label: 'Other', color: '#FFFFFF' },
];

function monthKey(dateStr: string): string {
  if (!dateStr || dateStr.length < 7) return todayIsoDate().slice(0, 7);
  return dateStr.slice(0, 7);
}

export const AdminReportsSection: React.FC = () => {
  const { expenses, timeEntries, addExpense, deleteExpense } = useCloudPlatform();
  const { savedProposals, customers, settings, showSnackbar } = useEstimator();
  const cur = settings.currencySymbol || '$';

  // Record Expense Form State
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('materials');
  const [expVendor, setExpVendor] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayIsoDate());
  const [expProjectId, setExpProjectId] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expAmount) || 0;
    if (!expVendor.trim() || amt <= 0) {
      showSnackbar('Enter a vendor name and amount greater than zero.');
      return;
    }
    const matched = savedProposals.find((p) => String(p.id) === expProjectId);
    setSavingExp(true);
    try {
      await addExpense({
        estimateNumericId: matched ? matched.id : null,
        projectName: matched ? matched.project : 'Company Overhead',
        category: expCategory,
        vendor: expVendor.trim(),
        description: expDesc.trim(),
        amount: amt,
        expenseDate: expDate,
      });
      setExpVendor('');
      setExpAmount('');
      setExpDesc('');
      showSnackbar(`Recorded ${EstimatorEngine.formatMoney(amt, cur)} expense`);
    } finally {
      setSavingExp(false);
    }
  };

  // Monthly Revenue vs Expenses & Labor Cost chart data
  const monthlyFinanceData = useMemo(() => {
    const map = new Map<
      string,
      { month: string; revenue: number; expenses: number; labor: number; customers: number }
    >();
    const ensure = (m: string) => {
      if (!map.has(m)) map.set(m, { month: m, revenue: 0, expenses: 0, labor: 0, customers: 0 });
      return map.get(m)!;
    };

    // Ensure current month always appears
    ensure(todayIsoDate().slice(0, 7));

    for (const p of savedProposals) {
      if (p.status === ProposalStatus.APPROVED) {
        ensure(monthKey(p.date)).revenue += p.total || 0;
      }
    }
    for (const ex of expenses) {
      ensure(monthKey(ex.expenseDate)).expenses += ex.amount || 0;
    }
    for (const t of timeEntries) {
      ensure(monthKey(t.workDate)).labor += t.laborCost || 0;
    }
    for (const c of customers) {
      ensure(monthKey(c.createdAt)).customers += 1;
    }

    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-8)
      .map((r) => ({
        ...r,
        revenue: Math.round(r.revenue * 100) / 100,
        costs: Math.round((r.expenses + r.labor) * 100) / 100,
        profit: Math.round((r.revenue - r.expenses - r.labor) * 100) / 100,
      }));
  }, [savedProposals, expenses, timeEntries, customers]);

  // Expense Category Breakdown
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<ExpenseCategory, number>();
    for (const ex of expenses) {
      totals.set(ex.category, (totals.get(ex.category) ?? 0) + (ex.amount || 0));
    }
    return EXPENSE_CATEGORIES.map((c) => ({
      name: c.label,
      value: Math.round((totals.get(c.value) ?? 0) * 100) / 100,
      color: c.color,
    })).filter((r) => r.value > 0);
  }, [expenses]);

  // Job Profitability Table
  const jobProfitRows = useMemo(() => {
    return savedProposals.slice(0, 10).map((doc) => {
      const jobExp = expenses
        .filter((e) => e.estimateNumericId === doc.id)
        .reduce((s, e) => s + e.amount, 0);
      const jobLabor = timeEntries
        .filter((t) => t.estimateNumericId === doc.id)
        .reduce((s, t) => s + t.laborCost, 0);
      const jobHours = timeEntries
        .filter((t) => t.estimateNumericId === doc.id)
        .reduce((s, t) => s + t.hours, 0);
      const net = doc.total - jobExp - jobLabor;
      const margin = doc.total > 0 ? Math.round((net / doc.total) * 100) : 0;
      return {
        id: doc.id,
        project: doc.project,
        customer: doc.customer,
        status: doc.status,
        quoted: doc.total,
        estHours: doc.estimatedHours ?? 0,
        actualHours: jobHours,
        laborCost: jobLabor,
        expenses: jobExp,
        net,
        margin,
      };
    });
  }, [savedProposals, expenses, timeEntries]);

  const exportCsv = () => {
    const lines = [
      'Type,Date,Project,VendorOrClient,Category,Amount',
      ...savedProposals
        .filter((p) => p.status === ProposalStatus.APPROVED)
        .map(
          (p) =>
            `Revenue,${p.date},"${p.project.replace(/"/g, '""')}","${p.customer.replace(/"/g, '""')}",Approved Proposal,${p.total}`
        ),
      ...expenses.map(
        (e) =>
          `Expense,${e.expenseDate},"${e.projectName.replace(/"/g, '""')}","${e.vendor.replace(/"/g, '""')}",${e.category},-${e.amount}`
      ),
      ...timeEntries.map(
        (t) =>
          `Labor,${t.workDate},"${t.projectName.replace(/"/g, '""')}","${t.employeeName.replace(/"/g, '""')}",Crew Hours (${t.hours}h),-${t.laborCost}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `house-dr-financial-report-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showSnackbar('Downloaded financial CSV report');
  };

  const totalRevenue = savedProposals
    .filter((p) => p.status === ProposalStatus.APPROVED)
    .reduce((s, p) => s + p.total, 0);
  const totalDirectExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalCrewLabor = timeEntries.reduce((s, t) => s + t.laborCost, 0);
  const netProfit = totalRevenue - totalDirectExpenses - totalCrewLabor;

  return (
    <div className="space-y-6">
      {/* Top KPI Summary & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-[#4DA3FF]" />
          <h2 className="text-base font-extrabold text-slate-900">
            Financial Performance, Expenses & Growth
          </h2>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV Ledger
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Approved Revenue</div>
          <div className="font-mono text-2xl font-extrabold text-[#4DA3FF] tabular-nums mt-1">
            {EstimatorEngine.formatMoney(totalRevenue, cur)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Direct Job Expenses</div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {EstimatorEngine.formatMoney(totalDirectExpenses, cur)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Logged Crew Labor</div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {EstimatorEngine.formatMoney(totalCrewLabor, cur)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Net Profit</div>
          <div
            className={`font-mono text-2xl font-extrabold tabular-nums mt-1 ${
              netProfit >= 0 ? 'text-[#4DA3FF]' : 'text-[#E6E6E6]'
            }`}
          >
            {EstimatorEngine.formatMoney(netProfit, cur)}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-extrabold text-slate-900 mb-4">
            Monthly Revenue vs. Expenses & Labor Cost
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyFinanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(42, 78, 125, 0.45)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#E6E6E6' }} />
                <YAxis tick={{ fontSize: 11, fill: '#E6E6E6' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1F3B',
                    borderColor: '#2A4E7D',
                    color: '#FFFFFF',
                    borderRadius: 8,
                  }}
                  formatter={(val: unknown) =>
                    EstimatorEngine.formatMoney(Number(val ?? 0), cur)
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#E6E6E6' }} />
                <Bar dataKey="revenue" name="Approved Revenue" fill="#0078FF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="costs" name="Expenses + Labor" fill="#E6E6E6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <h3 className="text-sm font-extrabold text-slate-900 mb-4">
            Customer Growth & Expense Split
          </h3>
          {categoryBreakdown.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) =>
                      EstimatorEngine.formatMoney(Number(val ?? 0), cur)
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyFinanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(42, 78, 125, 0.45)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#E6E6E6' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#E6E6E6' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1F3B',
                      borderColor: '#2A4E7D',
                      color: '#FFFFFF',
                      borderRadius: 8,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="customers"
                    name="New CRM Customers"
                    stroke="#4DA3FF"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#0078FF', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Expense Entry + Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#4DA3FF]" />
            <h3 className="text-sm font-extrabold text-slate-900">Record Project or Overhead Expense</h3>
          </div>

          <form onSubmit={(e) => void handleAddExpense(e)} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Amount ({cur}) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="245.50"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Vendor *</label>
                <input
                  type="text"
                  required
                  value={expVendor}
                  onChange={(e) => setExpVendor(e.target.value)}
                  placeholder="Home Depot / Lumber Yard"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Assign to Project</label>
              <select
                value={expProjectId}
                onChange={(e) => setExpProjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="">General Company Overhead</option>
                {savedProposals.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    #{p.id} — {p.project} ({p.customer})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="LVP flooring boxes, thinset, fasteners..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={savingExp}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {savingExp ? 'Recording...' : 'Add Expense'}
            </button>
          </form>
        </div>

        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">Recorded Expenses Ledger</h3>
            <span className="font-mono text-xs font-bold text-slate-600 tabular-nums">
              {expenses.length} entries
            </span>
          </div>
          {expenses.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No expenses recorded yet. Log material receipts or subcontractor invoices on the left.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[340px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider sticky top-0">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-3">Vendor / Project</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map((ex) => (
                    <tr key={ex.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-slate-600">{ex.expenseDate}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{ex.vendor}</div>
                        <div className="text-slate-500">
                          {ex.projectName}
                          {ex.description ? ` · ${ex.description}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 capitalize font-semibold text-slate-600">
                        {ex.category}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#E6E6E6] tabular-nums">
                        -{EstimatorEngine.formatMoney(ex.amount, cur)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteExpense(ex.id)}
                          className="p-1 text-slate-400 hover:text-[#E6E6E6] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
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

      {/* Job Profitability Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-extrabold text-slate-900">
            Job Profitability & Estimated vs. Actual Hours
          </h3>
        </div>
        {jobProfitRows.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Save estimates and link crew hours or expenses to track per-project profit margins here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-4">Project</th>
                  <th className="py-2.5 px-3 text-right">Quoted</th>
                  <th className="py-2.5 px-3 text-right">Hours (Act / Est)</th>
                  <th className="py-2.5 px-3 text-right">Labor Cost</th>
                  <th className="py-2.5 px-3 text-right">Expenses</th>
                  <th className="py-2.5 px-4 text-right">Net Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobProfitRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        #{row.id} · {row.project}
                      </div>
                      <div className="text-slate-500">
                        {row.customer} · <span className="uppercase">{row.status}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {EstimatorEngine.formatMoney(row.quoted, cur)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                      {row.actualHours.toFixed(1)}h / {row.estHours.toFixed(1)}h
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                      {EstimatorEngine.formatMoney(row.laborCost, cur)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                      {EstimatorEngine.formatMoney(row.expenses, cur)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                      <span className={row.net >= 0 ? 'text-[#4DA3FF]' : 'text-[#E6E6E6]'}>
                        {EstimatorEngine.formatMoney(row.net, cur)} ({row.margin}%)
                      </span>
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
