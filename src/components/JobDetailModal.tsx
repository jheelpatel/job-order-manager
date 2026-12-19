import { useState } from "react";
import { Printer, Copy, Trash2, X, Check, Pencil } from "lucide-react";
import type { JobOrder } from "../types";
import { calcPacketsTotal, formatCurrency, formatDisplayDate, jobProcessTotal, parsePackets } from "../lib/calc";

interface Props {
  job: JobOrder;
  onClose: () => void;
  onEdit: (job: JobOrder) => void;
  onPrint: (job: JobOrder) => void;
  onClone: (job: JobOrder) => void;
  onUpdateStatus: (
    id: number,
    jobStatus: string,
    billStatus: string,
    billNo: string,
    billDate: string,
    remarks: string,
    challanNo: string,
    challanDate: string
  ) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function JobDetailModal({ job, onClose, onEdit, onPrint, onClone, onUpdateStatus, onDelete }: Props) {
  const [jobStatus, setJobStatus] = useState(job.jobStatus);
  const [challanNo, setChallanNo] = useState(job.challanNo || "");
  const [challanDate, setChallanDate] = useState(job.challanDate || "");
  const [billStatus, setBillStatus] = useState(job.billStatus);
  const [billNo, setBillNo] = useState(job.billNo);
  const [billDate, setBillDate] = useState(job.billDate || "");
  const [remarks, setRemarks] = useState(job.remarks || "");
  const [saving, setSaving] = useState(false);

  const totalProc = jobProcessTotal(job);
  const activeProcesses = job.processes.filter((p) => p.supplier || p.amount > 0);

  async function handleSaveStatus() {
    if (!job.id) return;
    setSaving(true);
    try {
      await onUpdateStatus(job.id, jobStatus, billStatus, billNo, billDate, remarks, challanNo, challanDate);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="no-print fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Job Order #{job.jobNo} — {job.jobName}
            </h3>
            <p className="text-xs text-slate-500">
              {job.partyName} • Date: {formatDisplayDate(job.orderDate)} • Serial #{job.serialNo || "—"} • Pro Code: {job.proCode || "—"}
              {job.batchNo ? ` • Batch: ${job.batchNo}` : ""}
              {job.orderRate ? ` • Mfg. Rate: ₹${Number(job.orderRate).toFixed(2)}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onEdit(job)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Job
            </button>
            <button
              onClick={() => onPrint(job)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:border-indigo-500 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
            <button
              onClick={() => onClone(job)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Repeat / Clone
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-xs">
          {/* Quick Status, Challan, Billing & Always-Editable Remarks Bar */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Challan & Job Status */}
              <div className="flex flex-wrap items-end gap-2.5 bg-white p-3 rounded-lg border border-slate-200">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Job Status</label>
                  <select
                    value={jobStatus}
                    onChange={(e) => setJobStatus(e.target.value)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                  >
                    <option value="In Progress">In Progress</option>
                    <option value="Pending">Pending</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div className="flex-1 min-w-[110px]">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Challan No.</label>
                  <input
                    type="text"
                    value={challanNo}
                    onChange={(e) => setChallanNo(e.target.value)}
                    placeholder="e.g. CH-412"
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Challan Date</label>
                  <input
                    type="date"
                    value={challanDate}
                    onChange={(e) => setChallanDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                  />
                </div>
              </div>

              {/* Billing Details */}
              <div className="flex flex-wrap items-end gap-2.5 bg-amber-50/40 p-3 rounded-lg border border-amber-200/80">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Bill Status</label>
                  <select
                    value={billStatus}
                    onChange={(e) => setBillStatus(e.target.value)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                  >
                    <option value="Bill Pending">Bill Pending</option>
                    <option value="Billed">Billed</option>
                    <option value="On Hold">On Hold</option>
                  </select>
                </div>
                <div className="flex-1 min-w-[110px]">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Bill No.</label>
                  <input
                    type="text"
                    value={billNo}
                    onChange={(e) => setBillNo(e.target.value)}
                    placeholder="e.g. INV-2026-901"
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Bill Date</label>
                  <input
                    type="date"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[240px]">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Remarks / Notes <span className="text-slate-400 font-normal">(always editable, even after billed)</span>
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Add delivery notes, client instructions, payment follow-ups..."
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs resize-y"
                />
              </div>
              <button
                onClick={handleSaveStatus}
                disabled={saving}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-md bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Status & Notes"}
              </button>
            </div>
          </div>

          {/* Specs Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div>
              <div className="text-slate-500">Req. Qty</div>
              <div className="font-semibold tabular-nums">{Number(job.reqQty).toLocaleString("en-IN")}</div>
            </div>
            <div>
              <div className="text-slate-500">Material &amp; {job.gsmUnit || "GSM"}</div>
              <div className="font-semibold">
                {job.materialName} ({job.gsm} {job.gsmUnit || "GSM"})
              </div>
            </div>
            <div>
              <div className="text-slate-500">Paper Rate / Supplier</div>
              <div className="font-semibold">₹{Number(job.paperRate).toFixed(2)} ({job.paperSupplier || "—"})</div>
            </div>
            <div>
              <div className="text-slate-500">Sheets / Print Qty / UPS / Final Cnt</div>
              <div className="font-semibold tabular-nums">
                {job.sheets} / {job.printQty} / {job.ups} UPS{job.finalCnt != null ? ` / ${job.finalCnt}` : ""}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Material Size</div>
              <div className="font-semibold font-mono">{job.materialSizeLw || "—"}</div>
            </div>
            <div>
              <div className="text-slate-500">Job Size</div>
              <div className="font-semibold font-mono">{job.jobSizeLw || "—"}</div>
            </div>
            {(job.corrugationSize || job.corrugationGsm) && (
              <div>
                <div className="text-slate-500">Corrugation (L × W &amp; GSM)</div>
                <div className="font-semibold font-mono">
                  {job.corrugationSize || "—"} {job.corrugationGsm ? `• ${job.corrugationGsm} GSM` : ""}
                </div>
              </div>
            )}
            <div>
              <div className="text-slate-500">Color</div>
              <div className="font-semibold">{job.colorSpec} {job.spColor ? `• ${job.spColor}` : ""}</div>
            </div>
            <div>
              <div className="text-slate-500">Supply Rate</div>
              <div className="font-semibold tabular-nums">
                ₹{Number(job.supplyRate || 0).toFixed(2)}{" "}
                {job.prevSupplyRate && <span className="text-slate-400 font-normal">(Prev: {job.prevSupplyRate})</span>}
              </div>
            </div>
            {(() => {
              const slots = parsePackets(job.packetsJson);
              const total = calcPacketsTotal(slots);
              const parts = slots
                .filter((s) => s.pkg && s.pc)
                .map((s) => `${s.pkg}×${s.pc}`);
              if (parts.length === 0) return null;
              return (
                <div className="col-span-2">
                  <div className="text-slate-500">Shipment Details</div>
                  <div className="font-semibold font-mono">
                    {parts.join(" + ")} = {total.toLocaleString("en-IN")}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Production Process Ledger */}
          <div>
            <h4 className="font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Production Process &amp; Outsource Rate Ledger
            </h4>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Process</th>
                  <th className="py-2 px-2">Supplier</th>
                  <th className="py-2 px-2">Size</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Rate</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                  <th className="py-2 pl-2 text-right">Prev. Rate &amp; Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeProcesses.map((p, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3 font-medium">{p.processName}</td>
                    <td className="py-2 px-2">{p.supplier || "—"}</td>
                    <td className="py-2 px-2 font-mono">{p.sizeLw || "—"}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{p.qty ?? "—"}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{p.rate ?? "—"}</td>
                    <td className="py-2 px-2 text-right tabular-nums font-medium">{formatCurrency(p.amount)}</td>
                    <td className="py-2 pl-2 text-right text-slate-500">{p.prevRate || "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-bold">
                  <td colSpan={5} className="py-2.5 text-right text-slate-500">TOTAL PROCESS AMOUNT</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{formatCurrency(totalProc)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Delete Footer */}
          {job.id && (
            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => onDelete(job.id!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-medium cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Job Order
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
