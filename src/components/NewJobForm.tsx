import { useEffect, useState } from "react";
import { Sparkles, Save, RotateCcw, ArchiveRestore, PlusCircle, Plus, Trash2 } from "lucide-react";
import type { CalcMode, JobOrder, JobProcess } from "../types";
import { api } from "../lib/api";
import { calcProcessAmount, DEFAULT_PROCESSES, formatCurrency } from "../lib/calc";

export type FormMode = "new" | "backfill";

interface Props {
  mode: FormMode;
  clients: string[];
  initialClone?: JobOrder | null;
  onModeChange: (mode: FormMode) => void;
  onSaved: (serialNo: string, jobNo: string) => void;
  onCancel: () => void;
}

function formatShortDate(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
}

function buildEmptyJob(nextJobNo: string, nextSerialNo: string, mode: FormMode): JobOrder {
  const today = new Date().toISOString().slice(0, 10);
  const isBackfill = mode === "backfill";
  return {
    jobNo: isBackfill ? "" : nextJobNo,
    orderDate: today,
    month: `${today.slice(5, 7)}/${today.slice(0, 4)}`,
    serialNo: isBackfill ? "" : nextSerialNo,
    proCode: "",
    reqQty: 0,
    partyName: "",
    jobName: "",
    colorSpec: "4 Color (CMYK)",
    spColor: "",
    materialName: "SBS (Solid Bleached Sulfate)",
    gsm: 350,
    paperRate: 0,
    prevPaperRate: "",
    paperSupplier: "",
    sheets: 0,
    part: 2,
    printQty: 0,
    ups: 2,
    materialSizeLw: "22 x 28",
    jobSizeLw: "14 x 22",
    corrugationSize: "",
    corrugationGsm: "",
    reelDecal: "",
    remarks: "",
    jobStatus: isBackfill ? "Completed" : "In Progress",
    billStatus: isBackfill ? "Billed" : "Bill Pending",
    billNo: "",
    billDate: "",
    finalSupply: null,
    supplyRate: 0,
    prevSupplyRate: "",
    processes: DEFAULT_PROCESSES.map((p) => ({ ...p })),
  };
}

/**
 * Repeats / pre-fills a job from an older order:
 * - Preserves the SAME jobNo and proCode (since jobNo is NOT unique across repeat orders)
 * - Keeps the caller's unique serialNo and orderDate
 * - Pre-fills color, material, GSM, supplier, sizes, UPS, processes
 * - Populates Prev. Rate (with date) while allowing the user to update new rates
 */
function applyPreviousOrder(base: JobOrder, src: JobOrder): JobOrder {
  const shortDate = formatShortDate(src.orderDate);
  return {
    ...base,
    jobNo: src.jobNo,
    proCode: src.proCode,
    reqQty: base.reqQty || src.reqQty,
    partyName: src.partyName,
    jobName: src.jobName,
    colorSpec: src.colorSpec,
    spColor: src.spColor,
    materialName: src.materialName,
    gsm: src.gsm,
    paperRate: src.paperRate,
    prevPaperRate: src.paperRate ? `${src.paperRate.toFixed(2)} (${shortDate})` : src.prevPaperRate,
    paperSupplier: src.paperSupplier,
    sheets: base.sheets || src.sheets,
    part: src.part,
    printQty: base.printQty || src.printQty,
    ups: src.ups,
    materialSizeLw: src.materialSizeLw,
    jobSizeLw: src.jobSizeLw,
    corrugationSize: src.corrugationSize,
    corrugationGsm: src.corrugationGsm,
    supplyRate: src.supplyRate,
    prevSupplyRate: src.supplyRate ? `${src.supplyRate.toFixed(2)} (${shortDate})` : src.prevSupplyRate,
    processes: [
      ...DEFAULT_PROCESSES.map((def) => {
        const match = src.processes.find((p) => p.processName === def.processName);
        if (!match) return { ...def };
        const p: JobProcess = {
          ...match,
          id: undefined,
          prevRate: match.rate != null ? `${match.rate} (${shortDate})` : match.prevRate,
        };
        p.amount = calcProcessAmount(p);
        return p;
      }),
      ...src.processes
        .filter((p) => !DEFAULT_PROCESSES.some((d) => d.processName === p.processName))
        .map((custom) => {
          const p: JobProcess = {
            ...custom,
            id: undefined,
            prevRate: custom.rate != null ? `${custom.rate} (${shortDate})` : custom.prevRate,
          };
          p.amount = calcProcessAmount(p);
          return p;
        }),
    ],
  };
}

export function NewJobForm({ mode, clients, initialClone, onModeChange, onSaved, onCancel }: Props) {
  const [form, setForm] = useState<JobOrder>(() => buildEmptyJob("", "", mode));
  const [suggestedJobNo, setSuggestedJobNo] = useState("");
  const [matchedPrev, setMatchedPrev] = useState<JobOrder | null>(null);
  const [lastAppliedId, setLastAppliedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.getNextNumbers().then(({ nextJobNo, nextSerialNo }) => {
      if (!active) return;
      setSuggestedJobNo(nextJobNo);
      const base = buildEmptyJob(nextJobNo, nextSerialNo, mode);
      if (initialClone) {
        setForm(applyPreviousOrder(base, initialClone));
        setLastAppliedId(initialClone.id ?? null);
      } else {
        setForm(base);
        setLastAppliedId(null);
      }
      setMatchedPrev(null);
    });
    return () => {
      active = false;
    };
  }, [initialClone, mode]);

  // Smart lookup for older jobs by Job No., Product Code, or Party Name + Job Name
  useEffect(() => {
    const hasLookupKey =
      form.jobNo.trim() !== "" || form.proCode.trim() !== "" || form.partyName.trim() !== "";
    if (!hasLookupKey) {
      setMatchedPrev(null);
      return;
    }

    const timer = setTimeout(() => {
      api
        .findPreviousJob(form.jobNo, form.proCode, form.partyName, form.jobName, form.orderDate)
        .then((match) => {
          if (match && match.id !== lastAppliedId && match.serialNo !== form.serialNo) {
            setMatchedPrev(match);
          } else {
            setMatchedPrev(null);
          }
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [form.jobNo, form.proCode, form.partyName, form.jobName, form.orderDate, form.serialNo, lastAppliedId]);

  function setField<K extends keyof JobOrder>(key: K, val: JobOrder[K]) {
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "sheets" || key === "part") {
        next.printQty = (Number(next.sheets) || 0) * (Number(next.part) || 1);
      }
      if (key === "orderDate" && typeof val === "string" && val.length >= 7) {
        next.month = `${val.slice(5, 7)}/${val.slice(0, 4)}`;
      }
      return next;
    });
  }

  function updateProcess(idx: number, patch: Partial<JobProcess>) {
    setForm((prev) => {
      const processes = prev.processes.map((p, i) => {
        if (i !== idx) return p;
        const updated = { ...p, ...patch };
        updated.amount = calcProcessAmount(updated);
        return updated;
      });
      return { ...prev, processes };
    });
  }

  function addCustomProcess() {
    setForm((prev) => ({
      ...prev,
      processes: [
        ...prev.processes,
        {
          processName: "",
          supplier: "",
          sizeLw: prev.jobSizeLw || "",
          calcMode: "unit",
          qty: null,
          rate: null,
          amount: 0,
          prevRate: "",
        },
      ],
    }));
  }

  function removeProcess(idx: number) {
    setForm((prev) => ({
      ...prev,
      processes: prev.processes.filter((_, i) => i !== idx),
    }));
  }

  async function handleReset() {
    const { nextJobNo, nextSerialNo } = await api.getNextNumbers();
    setSuggestedJobNo(nextJobNo);
    setForm(buildEmptyJob(nextJobNo, nextSerialNo, mode));
    setMatchedPrev(null);
    setLastAppliedId(null);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.serialNo.trim()) {
      setError("Serial Number is required and must be unique.");
      return;
    }
    if (!form.jobNo.trim() || !form.partyName.trim() || !form.jobName.trim() || !form.reqQty) {
      setError("Please fill in Job No., Party Name, Job Name, and Required Quantity.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const cleanedForm: JobOrder = {
        ...form,
        processes: form.processes.filter(
          (p, i) => i < DEFAULT_PROCESSES.length || p.processName.trim() !== ""
        ),
      };
      await api.createJob(cleanedForm);
      onSaved(form.serialNo, form.jobNo);
    } catch (err) {
      const msg = String(err);
      if (msg.toLowerCase().includes("unique") || msg.toLowerCase().includes("serial")) {
        setError(`Serial No. "${form.serialNo}" is already used by another order. Serial No. must be unique.`);
      } else {
        setError(msg);
      }
    } finally {
      setSaving(false);
    }
  }

  const totalProcessAmount = form.processes.reduce((s, p) => s + (p.amount || 0), 0);
  const isBackfill = mode === "backfill";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {isBackfill ? "Digitize Historical Job Order" : "New Job Order"}
          </h2>
          <p className="text-xs text-slate-500">
            {isBackfill
              ? "Enter an older paper job order with its original Serial No., Job No., and past date to build your history."
              : "Type an existing Job No., Product Code, or Party Name to auto-prefill specs and previous rates."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onModeChange("new")}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-medium transition cursor-pointer ${
                !isBackfill ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" /> New Order
            </button>
            <button
              type="button"
              onClick={() => onModeChange("backfill")}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-medium transition cursor-pointer ${
                isBackfill ? "bg-white text-amber-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArchiveRestore className="w-3.5 h-3.5" /> Digitize Past Job
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : isBackfill ? "Save Historical Job" : "Save Job Order"}
          </button>
        </div>
      </div>

      {isBackfill && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2.5 text-xs">
          <strong>Backfill Mode:</strong> Enter the original paper <strong>Serial No.</strong>, <strong>Job No.</strong>, and{" "}
          <strong>Date</strong>. Previous rate columns are also editable below in case you are transcribing from an older sheet.
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-2.5 text-xs">
          {error}
        </div>
      )}

      {matchedPrev && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-indigo-900">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              <strong>Older Order Found:</strong> Job <strong>#{matchedPrev.jobNo}</strong> (Sr. #{matchedPrev.serialNo},{" "}
              {matchedPrev.orderDate}) — <strong>{matchedPrev.partyName}</strong> • {matchedPrev.jobName} • Paper ₹
              {matchedPrev.paperRate}, Supply ₹{matchedPrev.supplyRate}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setForm((prev) => applyPreviousOrder(prev, matchedPrev));
              setLastAppliedId(matchedPrev.id ?? null);
              setMatchedPrev(null);
            }}
            className="px-3 py-1.5 rounded-md bg-indigo-600 text-white font-semibold hover:bg-indigo-700 cursor-pointer"
          >
            Pre-fill Specs &amp; Previous Rates
          </button>
        </div>
      )}

      {/* Section 1: Order Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">1. Order Header</h3>
          {!isBackfill && suggestedJobNo && form.jobNo !== suggestedJobNo && (
            <button
              type="button"
              onClick={() => setField("jobNo", suggestedJobNo)}
              className="text-[11px] text-indigo-600 hover:underline cursor-pointer"
            >
              Use new Job No. #{suggestedJobNo}
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              Serial No. * <span className="text-[10px] text-indigo-600">(Unique)</span>
            </label>
            <input
              type="text"
              required
              value={form.serialNo}
              onChange={(e) => setField("serialNo", e.target.value)}
              placeholder="e.g. 6080"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              Job No. * <span className="text-[10px] text-slate-400">(Reusable)</span>
            </label>
            <input
              type="text"
              required
              value={form.jobNo}
              onChange={(e) => setField("jobNo", e.target.value)}
              placeholder="e.g. 458"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Pro. Code</label>
            <input
              type="text"
              value={form.proCode}
              onChange={(e) => setField("proCode", e.target.value)}
              placeholder="e.g. 304"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Date *</label>
            <input
              type="date"
              required
              value={form.orderDate}
              onChange={(e) => setField("orderDate", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Month</label>
            <input
              type="text"
              value={form.month}
              onChange={(e) => setField("month", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Req. Qty *</label>
            <input
              type="number"
              required
              value={form.reqQty || ""}
              onChange={(e) => setField("reqQty", Number(e.target.value) || 0)}
              placeholder="20000"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Client, Job & Paper Specs */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">2. Client, Job &amp; Paper Specs</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Party Name (Client) *</label>
            <input
              list="clients-datalist"
              required
              value={form.partyName}
              onChange={(e) => setField("partyName", e.target.value)}
              placeholder="e.g. Royal Kitchenwares LLP"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
            <datalist id="clients-datalist">
              {clients.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Job Name *</label>
            <input
              required
              value={form.jobName}
              onChange={(e) => setField("jobName", e.target.value)}
              placeholder="e.g. Plain Slicer Box"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Color</label>
            <input
              type="text"
              value={form.colorSpec}
              onChange={(e) => setField("colorSpec", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Special Color</label>
            <input
              type="text"
              value={form.spColor}
              onChange={(e) => setField("spColor", e.target.value)}
              placeholder="Pantone / Spot"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Material</label>
            <input
              type="text"
              value={form.materialName}
              onChange={(e) => setField("materialName", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Paper Supplier</label>
            <input
              type="text"
              value={form.paperSupplier}
              onChange={(e) => setField("paperSupplier", e.target.value)}
              placeholder="JK@Yashvi"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">KG / GSM</label>
            <input
              type="number"
              value={form.gsm || ""}
              onChange={(e) => setField("gsm", Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Paper Rate</label>
            <input
              type="number"
              step="0.01"
              value={form.paperRate || ""}
              onChange={(e) => setField("paperRate", Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Prev. Paper Rate</label>
            <input
              type="text"
              value={form.prevPaperRate}
              onChange={(e) => setField("prevPaperRate", e.target.value)}
              placeholder="77.50 (10/08/26)"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-600"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Sheet</label>
            <input
              type="number"
              value={form.sheets || ""}
              onChange={(e) => setField("sheets", Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Part</label>
            <input
              type="number"
              value={form.part || ""}
              onChange={(e) => setField("part", Number(e.target.value) || 1)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Print Qty / UPS</label>
            <div className="flex gap-1.5">
              <input
                type="number"
                value={form.printQty || ""}
                onChange={(e) => setField("printQty", Number(e.target.value) || 0)}
                placeholder="Print"
                className="w-2/3 px-2 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
              />
              <input
                type="number"
                value={form.ups || ""}
                onChange={(e) => setField("ups", Number(e.target.value) || 1)}
                placeholder="UPS"
                className="w-1/3 px-2 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Material Size (L×W)</label>
            <input
              type="text"
              value={form.materialSizeLw}
              onChange={(e) => setField("materialSizeLw", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Job Size (L×W)</label>
            <input
              type="text"
              value={form.jobSizeLw}
              onChange={(e) => setField("jobSizeLw", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Job Status</label>
            <select
              value={form.jobStatus}
              onChange={(e) => setField("jobStatus", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
            >
              <option value="In Progress">In Progress</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Bill Status / No.</label>
            <div className="flex gap-1">
              <select
                value={form.billStatus}
                onChange={(e) => setField("billStatus", e.target.value)}
                className="w-1/2 px-1.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
              >
                <option value="Bill Pending">Pending</option>
                <option value="Billed">Billed</option>
              </select>
              <input
                type="text"
                value={form.billNo}
                onChange={(e) => setField("billNo", e.target.value)}
                placeholder="Bill #"
                className="w-1/2 px-2 py-1.5 rounded-md border border-slate-300 text-xs font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Supply Rate (₹)</label>
            <input
              type="number"
              step="0.01"
              value={form.supplyRate || ""}
              onChange={(e) => setField("supplyRate", Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Prev. Supply Rate</label>
            <input
              type="text"
              value={form.prevSupplyRate}
              onChange={(e) => setField("prevSupplyRate", e.target.value)}
              placeholder="5.70 (10/08/26)"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-600"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Production Process & Outsource Rate Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              3. Production Process &amp; Outsource Rate Ledger
            </h3>
            <span className="text-[11px] text-slate-400">
              Update rates for this order — previous rates stay visible on the right
            </span>
          </div>
          <button
            type="button"
            onClick={addCustomProcess}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Process
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-2 font-semibold">Process</th>
                <th className="py-2 px-1 font-semibold">Supplier</th>
                <th className="py-2 px-1 font-semibold w-28">Size</th>
                <th className="py-2 px-1 font-semibold w-28">Calc Mode</th>
                <th className="py-2 px-1 font-semibold w-24 text-right">Qty</th>
                <th className="py-2 px-1 font-semibold w-24 text-right">Rate</th>
                <th className="py-2 px-2 font-semibold w-28 text-right">Amount</th>
                <th className="py-2 pl-2 font-semibold w-36 text-right">Prev. Rate &amp; Date</th>
                <th className="py-2 pl-1 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {form.processes.map((p, idx) => {
                const isCustom = idx >= DEFAULT_PROCESSES.length;
                return (
                  <tr key={idx}>
                    <td className="py-1.5 pr-2 font-medium whitespace-nowrap text-slate-800">
                      {isCustom ? (
                        <input
                          type="text"
                          value={p.processName}
                          onChange={(e) => updateProcess(idx, { processName: e.target.value })}
                          placeholder="e.g. Spot UV, Foil Stamping..."
                          className="w-full min-w-[160px] px-2 py-1 rounded border border-indigo-300 text-xs font-medium"
                        />
                      ) : (
                        p.processName
                      )}
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="text"
                        value={p.supplier}
                        onChange={(e) => updateProcess(idx, { supplier: e.target.value })}
                        placeholder="Supplier"
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="text"
                        value={p.sizeLw}
                        onChange={(e) => updateProcess(idx, { sizeLw: e.target.value })}
                        placeholder="L x W"
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs font-mono"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <select
                        value={p.calcMode}
                        onChange={(e) => updateProcess(idx, { calcMode: e.target.value as CalcMode })}
                        className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white text-xs"
                      >
                        <option value="unit">Qty × Rate</option>
                        <option value="sqin">Sq.In / 100</option>
                        <option value="per1000">Per 1,000</option>
                      </select>
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="number"
                        value={p.qty ?? ""}
                        onChange={(e) => updateProcess(idx, { qty: e.target.value === "" ? null : Number(e.target.value) })}
                        placeholder="0"
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs text-right tabular-nums"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="number"
                        step="0.01"
                        value={p.rate ?? ""}
                        onChange={(e) => updateProcess(idx, { rate: e.target.value === "" ? null : Number(e.target.value) })}
                        placeholder="0.00"
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs text-right tabular-nums"
                      />
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums font-semibold text-slate-900">
                      {p.amount.toFixed(2)}
                    </td>
                    <td className="py-1.5 pl-2">
                      <input
                        type="text"
                        value={p.prevRate}
                        onChange={(e) => updateProcess(idx, { prevRate: e.target.value })}
                        placeholder="—"
                        className="w-full px-2 py-1 rounded border border-slate-200 bg-slate-50 text-[11px] text-right text-slate-500"
                      />
                    </td>
                    <td className="py-1.5 pl-1 text-right">
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => removeProcess(idx)}
                          title="Remove process row"
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 font-bold">
                <td colSpan={6} className="py-2.5 pr-2 text-right text-slate-500">
                  TOTAL PROCESS AMOUNT
                </td>
                <td className="py-2.5 px-2 text-right tabular-nums text-sm text-slate-900">
                  {formatCurrency(totalProcessAmount)}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-white cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : isBackfill ? "Save Historical Job" : "Save Job Order"}
        </button>
      </div>
    </form>
  );
}
