import { useEffect, useState } from "react";
import { Printer, Copy, Eye, Search, Trash2, Pencil } from "lucide-react";
import type { JobOrder } from "../types";
import { formatCurrency, formatDisplayDate, jobProcessTotal } from "../lib/calc";

interface Props {
  jobs: JobOrder[];
  clients: string[];
  search: string;
  jobStatusFilter: string;
  billStatusFilter: string;
  onSearchChange: (v: string) => void;
  onJobStatusFilterChange: (v: string) => void;
  onBillStatusFilterChange: (v: string) => void;
  onViewJob: (job: JobOrder) => void;
  onEditJob: (job: JobOrder) => void;
  onPrintJob: (job: JobOrder) => void;
  onCloneJob: (job: JobOrder) => void;
  onRequestDelete: (jobsToDelete: JobOrder[]) => void;
}

function StatusBadge({ value }: { value: string }) {
  const cls =
    value === "Completed" || value === "Billed"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : value === "In Progress"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : value === "On Hold"
          ? "bg-violet-50 text-violet-700 border-violet-200"
          : "bg-rose-50 text-rose-700 border-rose-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${cls}`}>
      {value}
    </span>
  );
}

const MONTH_OPTIONS = [
  { value: "ALL", label: "All Months" },
  { value: "01", label: "Jan" },
  { value: "02", label: "Feb" },
  { value: "03", label: "Mar" },
  { value: "04", label: "Apr" },
  { value: "05", label: "May" },
  { value: "06", label: "Jun" },
  { value: "07", label: "Jul" },
  { value: "08", label: "Aug" },
  { value: "09", label: "Sep" },
  { value: "10", label: "Oct" },
  { value: "11", label: "Nov" },
  { value: "12", label: "Dec" },
];

export function JobHistoryView({
  jobs,
  clients,
  search,
  jobStatusFilter,
  billStatusFilter,
  onSearchChange,
  onJobStatusFilterChange,
  onBillStatusFilterChange,
  onViewJob,
  onEditJob,
  onPrintJob,
  onCloneJob,
  onRequestDelete,
}: Props) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [yearFilter, setYearFilter] = useState<string>("ALL");

  const currentYear = String(new Date().getFullYear());
  const yearOptions = [
    ...new Set([
      currentYear,
      ...jobs.map((j) => (j.orderDate || "").slice(0, 4)).filter((y) => /^\d{4}$/.test(y)),
    ]),
  ].sort((a, b) => b.localeCompare(a));

  const visibleJobs = jobs.filter((j) => {
    const d = j.orderDate || "";
    const matchYear = yearFilter === "ALL" || d.slice(0, 4) === yearFilter;
    const matchMonth = monthFilter === "ALL" || d.slice(5, 7) === monthFilter;
    return matchYear && matchMonth;
  });

  // Clear selections that are no longer in the visible jobs list
  useEffect(() => {
    const visibleIds = new Set(visibleJobs.map((j) => j.id).filter((id): id is number => id != null));
    setSelectedIds((prev) => {
      const next = new Set<number>();
      prev.forEach((id) => {
        if (visibleIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [jobs, monthFilter, yearFilter]);

  const selectableJobs = visibleJobs.filter((j) => j.id != null);
  const allSelected = selectableJobs.length > 0 && selectableJobs.every((j) => selectedIds.has(j.id!));
  const selectedJobs = selectableJobs.filter((j) => selectedIds.has(j.id!));

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableJobs.map((j) => j.id!)));
    }
  }

  function toggleOne(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const inProgressCount = visibleJobs.filter((j) => j.jobStatus === "In Progress").length;
  const billPendingCount = visibleJobs.filter((j) => j.billStatus === "Bill Pending").length;
  const onHoldCount = visibleJobs.filter((j) => j.billStatus === "On Hold").length;

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Matching Orders</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-slate-900">{visibleJobs.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Saved Clients</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-indigo-600">{clients.length}</div>
        </div>
        <button
          type="button"
          onClick={() => onJobStatusFilterChange(jobStatusFilter === "In Progress" ? "ALL" : "In Progress")}
          className={`text-left bg-white border rounded-xl p-4 shadow-xs transition cursor-pointer ${
            jobStatusFilter === "In Progress" ? "border-amber-400 ring-2 ring-amber-100" : "border-slate-200 hover:border-amber-300"
          }`}
        >
          <div className="text-xs text-slate-500">In Progress</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-amber-600">{inProgressCount}</div>
        </button>
        <button
          type="button"
          onClick={() => onBillStatusFilterChange(billStatusFilter === "Bill Pending" ? "ALL" : "Bill Pending")}
          className={`text-left bg-white border rounded-xl p-4 shadow-xs transition cursor-pointer ${
            billStatusFilter === "Bill Pending" ? "border-rose-400 ring-2 ring-rose-100" : "border-slate-200 hover:border-rose-300"
          }`}
        >
          <div className="text-xs text-slate-500">Bills Pending</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-rose-600">{billPendingCount}</div>
        </button>
        <button
          type="button"
          onClick={() => onBillStatusFilterChange(billStatusFilter === "On Hold" ? "ALL" : "On Hold")}
          className={`text-left bg-white border rounded-xl p-4 shadow-xs transition cursor-pointer ${
            billStatusFilter === "On Hold" ? "border-violet-400 ring-2 ring-violet-100" : "border-slate-200 hover:border-violet-300"
          }`}
        >
          <div className="text-xs text-slate-500">On Hold</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-violet-600">{onHoldCount}</div>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[260px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Query by Party Name, Product Code, Job Number, or Serial No.
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="e.g. Royal Kitchenwares, Pro Code 304, Job 458, Serial 6079..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="w-32">
            <label className="block text-xs font-medium text-slate-600 mb-1">Month</label>
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-indigo-500"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="w-28">
            <label className="block text-xs font-medium text-slate-600 mb-1">Year</label>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="w-36">
            <label className="block text-xs font-medium text-slate-600 mb-1">Job Status</label>
            <select
              value={jobStatusFilter}
              onChange={(e) => onJobStatusFilterChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          <div className="w-40">
            <label className="block text-xs font-medium text-slate-600 mb-1">Bill Status</label>
            <select
              value={billStatusFilter}
              onChange={(e) => onBillStatusFilterChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Billing</option>
              <option value="Bill Pending">Bill Pending</option>
              <option value="Billed">Billed</option>
              <option value="On Hold">On Hold</option>
            </select>
          </div>
        </div>

        {/* Quick Client Filter Chips */}
        {clients.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs text-slate-500 mr-1">Quick filter clients:</span>
            <button
              onClick={() => onSearchChange("")}
              className={`px-2.5 py-1 rounded-full text-[11px] border transition cursor-pointer ${
                search === ""
                  ? "bg-indigo-50 border-indigo-300 text-indigo-700 font-medium"
                  : "border-slate-200 text-slate-600 hover:border-slate-400"
              }`}
            >
              All Clients
            </button>
            {clients.map((c) => (
              <button
                key={c}
                onClick={() => onSearchChange(c)}
                className={`px-2.5 py-1 rounded-full text-[11px] border transition cursor-pointer ${
                  search.toLowerCase() === c.toLowerCase()
                    ? "bg-indigo-50 border-indigo-300 text-indigo-700 font-medium"
                    : "border-slate-200 text-slate-600 hover:border-slate-400"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bulk Action Bar */}
      {selectedJobs.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-medium text-rose-900">
            {selectedJobs.length} job {selectedJobs.length === 1 ? "order" : "orders"} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1 rounded-md border border-rose-200 bg-white text-slate-700 font-medium hover:bg-slate-50 cursor-pointer"
            >
              Clear Selection
            </button>
            <button
              onClick={() => onRequestDelete(selectedJobs)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Selected ({selectedJobs.length})
            </button>
          </div>
        </div>
      )}

      {/* Job History Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-3 pl-4 pr-2 w-9">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all job orders"
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3 font-semibold">Serial / Job / Pro Code</th>
                <th className="py-3 px-3 font-semibold">Date</th>
                <th className="py-3 px-3 font-semibold">Party Name (Client)</th>
                <th className="py-3 px-3 font-semibold">Job Name &amp; Specs</th>
                <th className="py-3 px-3 font-semibold text-right">Req. Qty</th>
                <th className="py-3 px-3 font-semibold text-right">Process Cost</th>
                <th className="py-3 px-3 font-semibold text-right">Supply Rate</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleJobs.map((job) => {
                const isSelected = job.id != null && selectedIds.has(job.id);
                return (
                  <tr
                    key={job.id ?? job.serialNo}
                    onClick={() => onViewJob(job)}
                    className={`transition cursor-pointer ${
                      isSelected ? "bg-indigo-50/50 hover:bg-indigo-50/80" : "hover:bg-slate-50/80"
                    }`}
                  >
                    <td className="py-3 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                      {job.id != null && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleOne(job.id!)}
                          aria-label={`Select order Sr. #${job.serialNo}`}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-bold font-mono tabular-nums text-slate-900">
                        Sr. #{job.serialNo}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Job #{job.jobNo} {job.proCode ? `• Code ${job.proCode}` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums text-slate-600 font-mono">
                      {formatDisplayDate(job.orderDate)}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">{job.partyName}</td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">{job.jobName}</div>
                      <div className="text-[11px] text-slate-500">
                        {job.materialName.split(" ")[0]} • {job.gsm} GSM • {job.jobSizeLw} • {job.colorSpec}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                      {Number(job.reqQty).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-semibold text-slate-900">
                      {formatCurrency(jobProcessTotal(job))}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                      ₹{Number(job.supplyRate || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 space-y-1">
                      <div><StatusBadge value={job.jobStatus} /></div>
                      <div><StatusBadge value={job.billStatus} /></div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onViewJob(job)}
                          title="View details"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        <button
                          onClick={() => onEditJob(job)}
                          title="Edit job order"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          onClick={() => onPrintJob(job)}
                          title="Print / Save as PDF"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                        <button
                          onClick={() => onCloneJob(job)}
                          title="Repeat order (keeps Job No., generates new Serial No.)"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" /> Repeat
                        </button>
                        <button
                          onClick={() => onRequestDelete([job])}
                          title="Delete job order"
                          className="inline-flex items-center p-1.5 rounded-md border border-slate-200 text-slate-400 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {visibleJobs.length === 0 && (
          <div className="py-12 text-center text-xs text-slate-500">
            No job orders match your query. Try adjusting the search, month/year, or status filters.
          </div>
        )}
      </div>
    </div>
  );
}
