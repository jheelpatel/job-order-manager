import { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, Printer, Eye, Search, Calendar } from "lucide-react";
import type { JobOrder } from "../types";
import { api } from "../lib/api";
import { formatCurrency, formatDisplayDate, jobProcessTotal } from "../lib/calc";

interface Props {
  onViewJob: (job: JobOrder) => void;
  onPrintJob: (job: JobOrder) => void;
  refreshTrigger: number;
}

/** Returns the Indian Financial Year start year (Apr 1 – Mar 31) for a given date. */
export function getCurrentIndianFyStartYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1..12
  return month >= 4 ? year : year - 1;
}

function formatFyLabel(startYear: number): string {
  const endShort = String(startYear + 1).slice(-2);
  return `FY ${startYear}–${endShort} (1 Apr ${startYear} – 31 Mar ${startYear + 1})`;
}

function calcBillAmount(job: JobOrder): number {
  const qty = job.finalSupply ?? job.reqQty ?? 0;
  return Number((qty * (job.supplyRate || 0)).toFixed(2));
}

function escapeCsv(val: string | number | null | undefined): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function FyBillsView({ onViewJob, onPrintJob, refreshTrigger }: Props) {
  const currentFy = getCurrentIndianFyStartYear();
  const fyOptions = [currentFy + 1, currentFy, currentFy - 1, currentFy - 2, currentFy - 3, currentFy - 4];

  const [fyStartYear, setFyStartYear] = useState<number>(currentFy);
  const [billStatus, setBillStatus] = useState<string>("ALL");
  const [partyFilter, setPartyFilter] = useState<string>("");
  const [rows, setRows] = useState<JobOrder[]>([]);

  const loadBills = useCallback(async () => {
    const data = await api.listJobsByFy(fyStartYear, billStatus, partyFilter);
    setRows(data);
  }, [fyStartYear, billStatus, partyFilter, refreshTrigger]);

  useEffect(() => {
    loadBills();
  }, [loadBills]);

  const billedRows = rows.filter((r) => r.billStatus === "Billed");
  const pendingRows = rows.filter((r) => r.billStatus === "Bill Pending");
  const onHoldRows = rows.filter((r) => r.billStatus === "On Hold");
  const totalBilledValue = billedRows.reduce((s, r) => s + calcBillAmount(r), 0);
  const totalPendingValue = pendingRows.reduce((s, r) => s + calcBillAmount(r), 0);
  const totalOnHoldValue = onHoldRows.reduce((s, r) => s + calcBillAmount(r), 0);
  const totalProcessCost = rows.reduce((s, r) => s + jobProcessTotal(r), 0);

  function exportCsv() {
    const headers = [
      "Bill No.",
      "Bill Date",
      "Order Date",
      "Serial No.",
      "Job No.",
      "Pro. Code",
      "Party Name",
      "Job Name",
      "Final/Req Qty",
      "Supply Rate",
      "Bill Amount",
      "Process Cost",
      "Bill Status",
      "Job Status",
    ];
    const lines = [
      headers.map(escapeCsv).join(","),
      ...rows.map((r) =>
        [
          r.billNo || "",
          formatDisplayDate(r.billDate || ""),
          formatDisplayDate(r.orderDate),
          r.serialNo,
          r.jobNo,
          r.proCode,
          r.partyName,
          r.jobName,
          r.finalSupply ?? r.reqQty,
          Number(r.supplyRate || 0).toFixed(2),
          calcBillAmount(r).toFixed(2),
          jobProcessTotal(r).toFixed(2),
          r.billStatus,
          r.jobStatus,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mastermind-bills-FY-${fyStartYear}-${String(fyStartYear + 1).slice(-2)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Orders in FY {fyStartYear}–{String(fyStartYear + 1).slice(-2)}</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-slate-900">{rows.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Billed ({billedRows.length})</div>
          <div className="text-xl font-bold tabular-nums mt-1 text-emerald-600">{formatCurrency(totalBilledValue)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Bill Pending ({pendingRows.length})</div>
          <div className="text-xl font-bold tabular-nums mt-1 text-rose-600">{formatCurrency(totalPendingValue)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">On Hold ({onHoldRows.length})</div>
          <div className="text-xl font-bold tabular-nums mt-1 text-violet-600">{formatCurrency(totalOnHoldValue)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Total Process Cost</div>
          <div className="text-xl font-bold tabular-nums mt-1 text-indigo-600">{formatCurrency(totalProcessCost)}</div>
        </div>
      </div>

      {/* FY Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-end gap-3">
        <div className="min-w-[260px]">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Indian Financial Year (Apr 1 – Mar 31)
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={fyStartYear}
              onChange={(e) => setFyStartYear(Number(e.target.value))}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-indigo-500"
            >
              {fyOptions.map((y) => (
                <option key={y} value={y}>
                  {formatFyLabel(y)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="w-44">
          <label className="block text-xs font-medium text-slate-600 mb-1">Bill Status</label>
          <select
            value={billStatus}
            onChange={(e) => setBillStatus(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Bill Statuses</option>
            <option value="Billed">Billed Only</option>
            <option value="Bill Pending">Bill Pending Only</option>
            <option value="On Hold">On Hold Only</option>
          </select>
        </div>

        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-slate-600 mb-1">Filter by Party Name or Bill No.</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={partyFilter}
              onChange={(e) => setPartyFilter(e.target.value)}
              placeholder="e.g. Royal Kitchenwares, INV-2026..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <button
          onClick={exportCsv}
          disabled={rows.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40 transition cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" /> Export CSV (Excel / CA)
        </button>
      </div>

      {/* FY Bills Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-3 px-4 font-semibold">Bill No. &amp; Date</th>
                <th className="py-3 px-4 font-semibold">Serial / Job No.</th>
                <th className="py-3 px-4 font-semibold">Party Name</th>
                <th className="py-3 px-4 font-semibold">Job Name</th>
                <th className="py-3 px-4 font-semibold text-right">Qty</th>
                <th className="py-3 px-4 font-semibold text-right">Supply Rate</th>
                <th className="py-3 px-4 font-semibold text-right">Bill Amount</th>
                <th className="py-3 px-4 font-semibold">Bill Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const qty = r.finalSupply ?? r.reqQty;
                const amt = calcBillAmount(r);
                return (
                  <tr
                    key={r.id ?? r.serialNo}
                    onClick={() => onViewJob(r)}
                    className="hover:bg-slate-50/80 transition cursor-pointer"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold font-mono text-slate-900">{r.billNo || "—"}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {r.billDate ? `Bill: ${formatDisplayDate(r.billDate)}` : `Order: ${formatDisplayDate(r.orderDate)}`}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-700">
                      <div>Sr. #{r.serialNo}</div>
                      <div className="text-[11px] text-slate-500">Job #{r.jobNo}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{r.partyName}</td>
                    <td className="py-3 px-4 text-slate-700">{r.jobName}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{Number(qty).toLocaleString("en-IN")}</td>
                    <td className="py-3 px-4 text-right tabular-nums">₹{Number(r.supplyRate || 0).toFixed(2)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                      {formatCurrency(amt)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          r.billStatus === "Billed"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : r.billStatus === "On Hold"
                              ? "bg-violet-50 text-violet-700 border-violet-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {r.billStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onViewJob(r)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Update Bill
                        </button>
                        <button
                          onClick={() => onPrintJob(r)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {rows.length === 0 && (
          <div className="py-12 text-center text-xs text-slate-500">
            No bills or job orders found for FY {fyStartYear}–{String(fyStartYear + 1).slice(-2)}.
          </div>
        )}
      </div>
    </div>
  );
}
