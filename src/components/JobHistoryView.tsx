import { Printer, Copy, Eye, Plus, Search, ArchiveRestore } from "lucide-react";
import type { JobOrder } from "../types";
import { formatCurrency, jobProcessTotal } from "../lib/calc";

interface Props {
  jobs: JobOrder[];
  clients: string[];
  search: string;
  jobStatusFilter: string;
  billStatusFilter: string;
  onSearchChange: (v: string) => void;
  onJobStatusFilterChange: (v: string) => void;
  onBillStatusFilterChange: (v: string) => void;
  onNewJob: () => void;
  onBackfillJob: () => void;
  onViewJob: (job: JobOrder) => void;
  onPrintJob: (job: JobOrder) => void;
  onCloneJob: (job: JobOrder) => void;
}

function StatusBadge({ value }: { value: string }) {
  const cls =
    value === "Completed" || value === "Billed"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : value === "In Progress"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-rose-50 text-rose-700 border-rose-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}>
      {value}
    </span>
  );
}

export function JobHistoryView({
  jobs,
  clients,
  search,
  jobStatusFilter,
  billStatusFilter,
  onSearchChange,
  onJobStatusFilterChange,
  onBillStatusFilterChange,
  onNewJob,
  onBackfillJob,
  onViewJob,
  onPrintJob,
  onCloneJob,
}: Props) {
  const inProgressCount = jobs.filter((j) => j.jobStatus === "In Progress").length;
  const billPendingCount = jobs.filter((j) => j.billStatus === "Bill Pending").length;

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Matching Orders</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-slate-900">{jobs.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Saved Clients</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-indigo-600">{clients.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">In Progress</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-amber-600">{inProgressCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Bills Pending</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-rose-600">{billPendingCount}</div>
        </div>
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

          <div className="w-40">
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
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onBackfillJob}
              title="Enter an older paper job order into the system"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:border-indigo-400 hover:text-indigo-700 transition cursor-pointer"
            >
              <ArchiveRestore className="w-4 h-4" /> Digitize Past Job
            </button>
            <button
              onClick={onNewJob}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Job Order
            </button>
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

      {/* Job History Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-3 px-4 font-semibold">Serial / Job / Pro Code</th>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Party Name (Client)</th>
                <th className="py-3 px-4 font-semibold">Job Name &amp; Specs</th>
                <th className="py-3 px-4 font-semibold text-right">Req. Qty</th>
                <th className="py-3 px-4 font-semibold text-right">Process Cost</th>
                <th className="py-3 px-4 font-semibold text-right">Supply Rate</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((job) => (
                <tr
                  key={job.id ?? job.serialNo}
                  onClick={() => onViewJob(job)}
                  className="hover:bg-slate-50/80 transition cursor-pointer"
                >
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-bold font-mono tabular-nums text-slate-900">
                      Sr. #{job.serialNo}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      Job #{job.jobNo} {job.proCode ? `• Code ${job.proCode}` : ""}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-600">
                    {job.orderDate}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">{job.partyName}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{job.jobName}</div>
                    <div className="text-[11px] text-slate-500">
                      {job.materialName.split(" ")[0]} • {job.gsm} GSM • {job.jobSizeLw} • {job.colorSpec}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                    {Number(job.reqQty).toLocaleString("en-IN")}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                    {formatCurrency(jobProcessTotal(job))}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                    ₹{Number(job.supplyRate || 0).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 space-y-1">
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
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {jobs.length === 0 && (
          <div className="py-12 text-center text-xs text-slate-500">
            No job orders match your query. Try searching by Party Name, Product Code, or Job Number.
          </div>
        )}
      </div>
    </div>
  );
}
