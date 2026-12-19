import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { Sparkles, Save, RotateCcw, Plus, Trash2 } from "lucide-react";
import type { CalcMode, FormSuggestions, JobOrder, JobProcess } from "../types";
import { api } from "../lib/api";
import {
  calcPacketsTotal,
  calcProcessAmount,
  DEFAULT_PROCESSES,
  formatCurrency,
  formatDisplayDate,
  isFreightProcess,
  isLaminationProcess,
  JOB_SIZE_LINKED_INDICES,
  LAMINATION_INDEX,
  normalizeProcessKey,
  orderProcessesFreightLast,
  parsePackets,
  serializePackets,
} from "../lib/calc";

const STANDARD_PROCESS_NAMES = new Set(
  DEFAULT_PROCESSES.map((d) => d.processName.toLowerCase())
);

function isStandardProcess(p: JobProcess, idx: number): boolean {
  if (idx === LAMINATION_INDEX) return true;
  return STANDARD_PROCESS_NAMES.has(p.processName.trim().toLowerCase());
}
import { DimInput } from "./DimInput";

export type FormMode = "new" | "backfill";

export interface NewJobFormHandle {
  autoSaveIfDirty: () => Promise<{ saved: boolean; serialNo?: string; isEdit?: boolean }>;
}

interface Props {
  mode: FormMode;
  clients: string[];
  initialClone?: JobOrder | null;
  editingJob?: JobOrder | null;
  onSaved: (serialNo: string, jobNo: string, isEdit: boolean) => void;
  onCancel: () => void;
}

function formatShortDate(isoDate: string): string {
  return formatDisplayDate(isoDate);
}

function buildEmptyJob(nextSerialNo: string, mode: FormMode): JobOrder {
  const today = new Date().toISOString().slice(0, 10);
  const isBackfill = mode === "backfill";
  return {
    jobNo: "",
    orderDate: today,
    month: `${today.slice(5, 7)}/${today.slice(0, 4)}`,
    serialNo: isBackfill ? "" : nextSerialNo,
    proCode: "",
    batchNo: "",
    orderRate: 0,
    prevOrderRate: "",
    reqQty: 0,
    partyName: "",
    jobName: "",
    colorSpec: "",
    spColor: "",
    materialName: "",
    gsm: 0,
    gsmUnit: "GSM",
    paperRate: 0,
    prevPaperRate: "",
    paperSupplier: "",
    sheets: 0,
    part: 0,
    printQty: 0,
    ups: 0,
    finalCnt: null,
    materialSizeLw: "",
    jobSizeLw: "",
    corrugationSize: "",
    corrugationGsm: "",
    reelDecal: "",
    remarks: "",
    jobStatus: isBackfill ? "Completed" : "In Progress",
    challanNo: "",
    challanDate: "",
    packetsJson: "",
    billStatus: isBackfill ? "Billed" : "Bill Pending",
    billNo: "",
    billDate: "",
    finalSupply: null,
    supplyRate: 0,
    prevSupplyRate: "",
    stockPrintingPlace: "",
    stockOpening: 0,
    stockInward: 0,
    stockInwardDate: today,
    stockIssuedDate: today,
    processes: DEFAULT_PROCESSES.map((p) => ({ ...p })),
  };
}

function findBestLaminationProcess(processes: JobProcess[]): JobProcess | undefined {
  const matches = processes.filter((p) => isLaminationProcess(p.processName));
  if (matches.length === 0) return undefined;
  return (
    matches.find((p) => (p.amount || 0) > 0 || p.supplier.trim() !== "" || p.qty != null || p.rate != null) ??
    matches[0]
  );
}

function hydrateJobForEdit(src: JobOrder): JobOrder {
  const lamMatch = findBestLaminationProcess(src.processes);
  const combined = [
    ...DEFAULT_PROCESSES.map((def, idx) => {
      if (idx === LAMINATION_INDEX) {
        if (!lamMatch) {
          return { ...def, processName: "No Lamination", amount: 0 };
        }
        return { ...lamMatch, amount: calcProcessAmount(lamMatch) };
      }
      const match = src.processes.find((p) => p.processName === def.processName);
      if (!match) return { ...def };
      return { ...match, amount: calcProcessAmount(match) };
    }),
    ...src.processes
      .filter(
        (p) =>
          !isLaminationProcess(p.processName) &&
          !DEFAULT_PROCESSES.some((d) => d.processName === p.processName)
      )
      .map((custom) => ({ ...custom, amount: calcProcessAmount(custom) })),
  ];
  return {
    ...src,
    gsmUnit: src.gsmUnit === "KG" ? "KG" : "GSM",
    challanNo: src.challanNo || "",
    challanDate: src.challanDate || "",
    packetsJson: src.packetsJson || "",
    processes: orderProcessesFreightLast(combined),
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
  const lamMatch = findBestLaminationProcess(src.processes);
  return {
    ...base,
    jobNo: src.jobNo,
    proCode: src.proCode,
    batchNo: src.batchNo || "",
    orderRate: src.orderRate || 0,
    prevOrderRate: src.orderRate ? `${Number(src.orderRate).toFixed(2)} (${shortDate})` : src.prevOrderRate || "",
    reqQty: base.reqQty || src.reqQty,
    partyName: src.partyName,
    jobName: src.jobName,
    colorSpec: src.colorSpec,
    spColor: src.spColor,
    materialName: src.materialName,
    gsm: src.gsm,
    gsmUnit: src.gsmUnit === "KG" ? "KG" : "GSM",
    paperRate: src.paperRate,
    prevPaperRate: src.paperRate ? `${src.paperRate.toFixed(2)} (${shortDate})` : src.prevPaperRate,
    paperSupplier: src.paperSupplier,
    sheets: base.sheets || src.sheets,
    part: src.part,
    printQty: base.printQty || src.printQty,
    ups: src.ups,
    materialSizeLw: src.materialSizeLw || "",
    jobSizeLw: src.jobSizeLw,
    corrugationSize: src.corrugationSize,
    corrugationGsm: src.corrugationGsm,
    supplyRate: src.supplyRate,
    prevSupplyRate: src.supplyRate ? `${src.supplyRate.toFixed(2)} (${shortDate})` : src.prevSupplyRate,
    processes: orderProcessesFreightLast([
      ...DEFAULT_PROCESSES.map((def, idx) => {
        if (idx === LAMINATION_INDEX) {
          if (!lamMatch) return { ...def, processName: "No Lamination", amount: 0 };
          const p: JobProcess = {
            ...lamMatch,
            id: undefined,
            prevRate: lamMatch.rate != null ? `${lamMatch.rate} (${shortDate})` : lamMatch.prevRate,
          };
          p.amount = calcProcessAmount(p);
          return p;
        }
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
        .filter(
          (p) =>
            !isLaminationProcess(p.processName) &&
            !DEFAULT_PROCESSES.some((d) => d.processName === p.processName)
        )
        .map((custom) => {
          const p: JobProcess = {
            ...custom,
            id: undefined,
            prevRate: custom.rate != null ? `${custom.rate} (${shortDate})` : custom.prevRate,
          };
          p.amount = calcProcessAmount(p);
          return p;
        }),
    ]),
  };
}

function hasAnyFieldFilled(f: JobOrder): boolean {
  if (
    f.jobNo.trim() ||
    f.proCode.trim() ||
    (f.batchNo || "").trim() ||
    (f.orderRate || 0) > 0 ||
    f.reqQty > 0 ||
    f.partyName.trim() ||
    f.jobName.trim() ||
    f.colorSpec.trim() ||
    f.spColor.trim() ||
    f.materialName.trim() ||
    f.gsm > 0 ||
    f.paperRate > 0 ||
    f.paperSupplier.trim() ||
    f.sheets > 0 ||
    f.part > 0 ||
    f.printQty > 0 ||
    f.ups > 0 ||
    (f.finalCnt != null && f.finalCnt > 0) ||
    f.materialSizeLw.trim() ||
    f.jobSizeLw.trim() ||
    f.corrugationSize.trim() ||
    f.corrugationGsm.trim() ||
    (f.challanNo || "").trim() ||
    (f.challanDate || "").trim() ||
    (f.packetsJson || "").trim() ||
    f.billNo.trim() ||
    f.supplyRate > 0 ||
    f.remarks.trim() ||
    (f.stockInward || 0) > 0 ||
    (f.stockPrintingPlace || "").trim()
  ) {
    return true;
  }
  return f.processes.some(
    (p, idx) =>
      (!isStandardProcess(p, idx) && p.processName.trim() !== "") ||
      p.supplier.trim() !== "" ||
      (p.qty != null && p.qty > 0) ||
      (p.rate != null && p.rate > 0)
  );
}

export const NewJobForm = forwardRef<NewJobFormHandle, Props>(function NewJobForm(
  { mode, clients, initialClone, editingJob, onSaved, onCancel },
  ref
) {
  const [form, setForm] = useState<JobOrder>(() =>
    editingJob ? hydrateJobForEdit(editingJob) : buildEmptyJob("", mode)
  );
  const [suggestedJobNo, setSuggestedJobNo] = useState("");
  const [matchedPrev, setMatchedPrev] = useState<JobOrder | null>(null);
  const [lastAppliedId, setLastAppliedId] = useState<number | null>(null);
  const [pressOverridden, setPressOverridden] = useState(Boolean(editingJob?.stockPrintingPlace));
  const [liveOpeningStock, setLiveOpeningStock] = useState<number>(editingJob?.stockOpening ?? 0);
  const [dirty, setDirty] = useState(Boolean(initialClone));
  const [suggestions, setSuggestions] = useState<FormSuggestions>({
    parties: [],
    jobNames: [],
    colors: [],
    specialColors: [],
    materials: [],
    paperSuppliers: [],
    processSuppliers: [],
    processSuppliersByName: {},
    printingPlaces: [],
    materialSizes: [],
    jobSizes: [],
    customProcesses: [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isEditing = Boolean(editingJob?.id);

  useEffect(() => {
    let active = true;
    api.getFormSuggestions().then((s) => {
      if (active) setSuggestions(s);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (editingJob) {
      setForm(hydrateJobForEdit(editingJob));
      setPressOverridden(Boolean(editingJob.stockPrintingPlace));
      setLiveOpeningStock(editingJob.stockOpening ?? 0);
      setMatchedPrev(null);
      setLastAppliedId(editingJob.id ?? null);
      setDirty(false);
      return;
    }
    let active = true;
    api.getNextNumbers().then(({ nextJobNo, nextSerialNo }) => {
      if (!active) return;
      setSuggestedJobNo(nextJobNo);
      const base = buildEmptyJob(nextSerialNo, mode);
      if (initialClone) {
        setForm(applyPreviousOrder(base, initialClone));
        setLastAppliedId(initialClone.id ?? null);
        setDirty(true);
      } else {
        setForm(base);
        setLastAppliedId(null);
        setDirty(false);
      }
      setPressOverridden(false);
      setMatchedPrev(null);
    });
    return () => {
      active = false;
    };
  }, [initialClone, editingJob, mode]);

  // Auto-sync Offsite Printing Place from Offset Printing supplier in Section 3 (unless overridden)
  const offsetSupplier =
    form.processes.find((p) => p.processName.toLowerCase() === "offset printing")?.supplier?.trim() || "";

  useEffect(() => {
    if (!pressOverridden && offsetSupplier) {
      setForm((prev) =>
        prev.stockPrintingPlace === offsetSupplier ? prev : { ...prev, stockPrintingPlace: offsetSupplier }
      );
    }
  }, [offsetSupplier, pressOverridden]);

  // Auto-lookup live Opening Stock from SQLite for (Printing Place + Material + Size + GSM)
  useEffect(() => {
    if (isEditing) return;
    const place = (form.stockPrintingPlace || offsetSupplier).trim();
    if (!place || !form.materialName.trim() || !form.materialSizeLw.trim()) {
      setLiveOpeningStock(0);
      return;
    }
    const timer = setTimeout(() => {
      api
        .getStockBalance(place, form.materialName, form.materialSizeLw, form.gsm)
        .then((bal) => {
          setLiveOpeningStock(bal);
          setForm((prev) => (prev.stockOpening === bal ? prev : { ...prev, stockOpening: bal }));
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [isEditing, form.stockPrintingPlace, offsetSupplier, form.materialName, form.materialSizeLw, form.gsm]);

  // Only look up older jobs when the user explicitly enters a Job Number (and not while editing)
  useEffect(() => {
    if (isEditing || !form.jobNo.trim()) {
      setMatchedPrev(null);
      return;
    }

    const timer = setTimeout(() => {
      api
        .findPreviousJob(form.jobNo, "", "", "", form.orderDate)
        .then((match) => {
          if (match && match.id !== lastAppliedId && match.serialNo !== form.serialNo) {
            setMatchedPrev(match);
          } else {
            setMatchedPrev(null);
          }
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [isEditing, form.jobNo, form.orderDate, form.serialNo, lastAppliedId]);

  function setField<K extends keyof JobOrder>(key: K, val: JobOrder[K]) {
    setDirty(true);
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "sheets" || key === "part") {
        next.printQty = (Number(next.sheets) || 0) * (Number(next.part) || 1);
      }
      if (key === "jobSizeLw" && typeof val === "string") {
        const oldSize = prev.jobSizeLw.trim();
        next.processes = prev.processes.map((p, idx) => {
          if (!JOB_SIZE_LINKED_INDICES.has(idx)) return p;
          const curSize = p.sizeLw.trim();
          if (curSize === "" || curSize === oldSize) {
            const updated = { ...p, sizeLw: val };
            updated.amount =
              updated.processName === "No Lamination" ? 0 : calcProcessAmount(updated);
            return updated;
          }
          return p;
        });
      }
      if (key === "orderDate" && typeof val === "string" && val.length >= 7) {
        next.month = `${val.slice(5, 7)}/${val.slice(0, 4)}`;
        if (!prev.stockInwardDate || prev.stockInwardDate === prev.orderDate) {
          next.stockInwardDate = val;
        }
        if (!prev.stockIssuedDate || prev.stockIssuedDate === prev.orderDate) {
          next.stockIssuedDate = val;
        }
      }
      return next;
    });
  }

  function updateProcess(idx: number, patch: Partial<JobProcess>) {
    setDirty(true);
    setForm((prev) => {
      const processes = prev.processes.map((p, i) => {
        if (i !== idx) return p;
        const updated = { ...p, ...patch };
        updated.amount = updated.processName === "No Lamination" ? 0 : calcProcessAmount(updated);
        return updated;
      });
      return { ...prev, processes };
    });
  }

  function setLaminationOption(finish: "Matt" | "Gloss", thermal: boolean) {
    const nextName = `${finish}${thermal ? " Thermal" : ""} Lamination`;
    updateProcess(LAMINATION_INDEX, { processName: nextName });
  }

  function toggleLaminationNone() {
    const cur = form.processes[LAMINATION_INDEX];
    if (!cur) return;
    if (cur.processName === "No Lamination") {
      updateProcess(LAMINATION_INDEX, { processName: "Matt Lamination" });
    } else {
      updateProcess(LAMINATION_INDEX, { processName: "No Lamination", amount: 0 });
    }
  }

  function addCustomProcess() {
    setDirty(true);
    setForm((prev) => {
      const newProc: JobProcess = {
        processName: "",
        supplier: "",
        sizeLw: prev.jobSizeLw || "",
        calcMode: "unit",
        qty: null,
        rate: null,
        amount: 0,
        prevRate: "",
      };
      const nextProcesses = [...prev.processes];
      const freightIdx = nextProcesses.findIndex((p) => isFreightProcess(p.processName));
      if (freightIdx >= 0) {
        nextProcesses.splice(freightIdx, 0, newProc);
      } else {
        nextProcesses.push(newProc);
      }
      return {
        ...prev,
        processes: nextProcesses,
      };
    });
  }

  function removeProcess(idx: number) {
    setDirty(true);
    setForm((prev) => ({
      ...prev,
      processes: prev.processes.filter((_, i) => i !== idx),
    }));
  }

  useImperativeHandle(
    ref,
    () => ({
      async autoSaveIfDirty() {
        if (!dirty || saving) return { saved: false };
        if (!isEditing && !hasAnyFieldFilled(form)) return { saved: false };

        let serialNo = form.serialNo.trim();
        if (!serialNo) {
          const { nextSerialNo } = await api.getNextNumbers();
          serialNo = nextSerialNo;
        }

        const derivedMonth =
          form.orderDate && form.orderDate.length >= 7
            ? `${form.orderDate.slice(5, 7)}/${form.orderDate.slice(0, 4)}`
            : form.month;

        const payload: JobOrder = {
          ...form,
          serialNo,
          month: derivedMonth,
          jobNo: form.jobNo.trim() || "DRAFT",
          partyName: form.partyName.trim() || "Draft Client",
          jobName: form.jobName.trim() || "Untitled Draft",
          stockPrintingPlace: (form.stockPrintingPlace || offsetSupplier).trim(),
          stockOpening: liveOpeningStock,
          processes: form.processes.filter(
            (p, i) =>
              p.processName !== "No Lamination" &&
              (isStandardProcess(p, i) || p.processName.trim() !== "")
          ),
        };

        try {
          if (isEditing) {
            await api.updateJob(payload);
            setDirty(false);
            return { saved: true, serialNo: payload.serialNo, isEdit: true };
          } else {
            await api.createJob(payload);
            setDirty(false);
            return { saved: true, serialNo: payload.serialNo, isEdit: false };
          }
        } catch {
          return { saved: false };
        }
      },
    }),
    [dirty, saving, isEditing, form, offsetSupplier, liveOpeningStock]
  );

  async function handleReset() {
    if (editingJob) {
      setForm(hydrateJobForEdit(editingJob));
      setError("");
      return;
    }
    const { nextJobNo, nextSerialNo } = await api.getNextNumbers();
    setSuggestedJobNo(nextJobNo);
    setForm(buildEmptyJob(nextSerialNo, mode));
    setPressOverridden(false);
    setMatchedPrev(null);
    setLastAppliedId(null);
    setError("");
  }

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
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
        stockPrintingPlace: (form.stockPrintingPlace || offsetSupplier).trim(),
        stockOpening: liveOpeningStock,
        processes: form.processes.filter(
          (p, i) =>
            p.processName !== "No Lamination" &&
            (isStandardProcess(p, i) || p.processName.trim() !== "")
        ),
      };
      if (isEditing) {
        await api.updateJob(cleanedForm);
        onSaved(form.serialNo, form.jobNo, true);
      } else {
        await api.createJob(cleanedForm);
        onSaved(form.serialNo, form.jobNo, false);
      }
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
    <form
      autoComplete="off"
      onSubmit={(e) => e.preventDefault()}
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {isEditing
              ? `Edit Job Order — Sr. #${form.serialNo}`
              : isBackfill
                ? "Digitize Historical Job Order"
                : "New Job Order"}
          </h2>
          <p className="text-xs text-slate-500">
            {isEditing
              ? "Update any specs, process rates, billing details, stock ledger values, or remarks."
              : isBackfill
                ? "Enter an older paper job order with its original Serial No., Job No., and past date to build your history."
                : "Enter a previous Job No. to pre-fill specs and previous rates, or enter a new Job No. to start fresh."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isEditing ? "Reset Changes" : "Clear"}
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />{" "}
            {saving
              ? "Saving..."
              : isEditing
                ? "Save Changes"
                : isBackfill
                  ? "Save Historical Job"
                  : "Save Job Order"}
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
              {formatDisplayDate(matchedPrev.orderDate)}) — <strong>{matchedPrev.partyName}</strong> • {matchedPrev.jobName} • Paper ₹
              {matchedPrev.paperRate}, Supply ₹{matchedPrev.supplyRate}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDirty(true);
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
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3">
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
            <label className="block text-xs text-slate-500 mb-1">Batch No.</label>
            <input
              type="text"
              value={form.batchNo || ""}
              onChange={(e) => setField("batchNo", e.target.value)}
              placeholder="e.g. B-12"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Manufacturing Rate (₹)</label>
            <input
              type="number"
              step="0.01"
              value={form.orderRate || ""}
              onChange={(e) => setField("orderRate", Number(e.target.value) || 0)}
              placeholder="0.00"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
            {form.prevOrderRate && (
              <div className="text-[10px] text-slate-400 mt-0.5 truncate" title={`Prev: ${form.prevOrderRate}`}>
                Prev: {form.prevOrderRate}
              </div>
            )}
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
          <div>
            <label className="block text-xs text-slate-500 mb-1">Month</label>
            <input
              type="text"
              value={form.month}
              onChange={(e) => setField("month", e.target.value)}
              placeholder="MM/YYYY"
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
              list="job-names-datalist"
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
              list="colors-datalist"
              value={form.colorSpec}
              onChange={(e) => setField("colorSpec", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Special Color</label>
            <input
              type="text"
              list="sp-colors-datalist"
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
              list="materials-datalist"
              value={form.materialName}
              onChange={(e) => setField("materialName", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Paper Supplier</label>
            <input
              type="text"
              list="paper-suppliers-datalist"
              value={form.paperSupplier}
              onChange={(e) => setField("paperSupplier", e.target.value)}
              placeholder="JK@Yashvi"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-7 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs text-slate-500">Weight</label>
              <div className="inline-flex rounded border border-slate-300 bg-slate-100 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setField("gsmUnit", "GSM")}
                  className={`px-1.5 py-0.2 rounded font-semibold transition cursor-pointer ${
                    (form.gsmUnit || "GSM") === "GSM"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  GSM
                </button>
                <button
                  type="button"
                  onClick={() => setField("gsmUnit", "KG")}
                  className={`px-1.5 py-0.2 rounded font-semibold transition cursor-pointer ${
                    form.gsmUnit === "KG"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  KG
                </button>
              </div>
            </div>
            <input
              type="number"
              value={form.gsm || ""}
              onChange={(e) => setField("gsm", Number(e.target.value) || 0)}
              placeholder={form.gsmUnit === "KG" ? "KG" : "GSM"}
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
          <div>
            <label className="block text-xs text-slate-500 mb-1">Final Counter</label>
            <input
              type="number"
              value={form.finalCnt ?? ""}
              onChange={(e) => setField("finalCnt", e.target.value === "" ? null : Number(e.target.value))}
              placeholder="e.g. 9950"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
        </div>

        {/* Sizes & Corrugation Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              Material Size (L × W) <span className="text-[10px] text-slate-400">(syncs to Stock Ledger)</span>
            </label>
            <DimInput
              value={form.materialSizeLw}
              onChange={(v) => setField("materialSizeLw", v)}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Job Size (L × W)</label>
            <DimInput
              value={form.jobSizeLw}
              onChange={(v) => setField("jobSizeLw", v)}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Corrugation Size (L × W)</label>
            <DimInput
              value={form.corrugationSize}
              onChange={(v) => setField("corrugationSize", v)}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Corrugation GSM</label>
            <input
              type="text"
              value={form.corrugationGsm}
              onChange={(e) => setField("corrugationGsm", e.target.value)}
              placeholder="e.g. 150"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs tabular-nums"
            />
          </div>
        </div>

        {/* Separate Challan & Dispatch vs. Billing Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Challan &amp; Dispatch
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Challan No.</label>
                <input
                  type="text"
                  value={form.challanNo || ""}
                  onChange={(e) => setField("challanNo", e.target.value)}
                  placeholder="e.g. CH-412"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Challan Date</label>
                <input
                  type="date"
                  value={form.challanDate || ""}
                  onChange={(e) => setField("challanDate", e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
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
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Final Supply</label>
                <input
                  type="number"
                  value={form.finalSupply ?? ""}
                  onChange={(e) => setField("finalSupply", e.target.value === "" ? null : Number(e.target.value))}
                  placeholder="0"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Supply Rate (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.supplyRate || ""}
                  onChange={(e) => setField("supplyRate", Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Prev. Supply Rate</label>
                <input
                  type="text"
                  value={form.prevSupplyRate}
                  onChange={(e) => setField("prevSupplyRate", e.target.value)}
                  placeholder="5.70 (10/08/26)"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs text-slate-600"
                />
              </div>
            </div>

            {/* Packets 2x3 Breakdown */}
            {(() => {
              const slots = parsePackets(form.packetsJson);
              const pktTotal = calcPacketsTotal(slots);
              const updateSlot = (slotIdx: number, partKey: "pkg" | "pc", value: string) => {
                const next = slots.map((s, i) => (i === slotIdx ? { ...s, [partKey]: value } : s));
                setField("packetsJson", serializePackets(next));
              };
              return (
                <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-500">Shipment Details (pkg × pc)</label>
                    <span className="text-xs font-bold font-mono text-indigo-700">
                      Total: {pktTotal > 0 ? pktTotal.toLocaleString("en-IN") : "—"}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {slots.map((slot, i) => (
                      <div key={i} className="flex items-center gap-1 bg-white border border-slate-300 rounded-md px-1.5 py-1">
                        <input
                          type="number"
                          min={0}
                          value={slot.pkg}
                          onChange={(e) => updateSlot(i, "pkg", e.target.value)}
                          placeholder="pkg"
                          className="w-full text-center font-mono text-xs outline-none tabular-nums"
                        />
                        <span className="text-[10px] text-slate-400">×</span>
                        <input
                          type="number"
                          min={0}
                          value={slot.pc}
                          onChange={(e) => updateSlot(i, "pc", e.target.value)}
                          placeholder="pc"
                          className="w-full text-center font-mono text-xs outline-none tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="p-3 rounded-lg bg-amber-50/40 border border-amber-200/80 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
              Billing Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Bill Status</label>
                <select
                  value={form.billStatus}
                  onChange={(e) => setField("billStatus", e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                >
                  <option value="Bill Pending">Bill Pending</option>
                  <option value="Billed">Billed</option>
                  <option value="On Hold">On Hold</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Bill No.</label>
                <input
                  type="text"
                  value={form.billNo}
                  onChange={(e) => setField("billNo", e.target.value)}
                  placeholder="e.g. INV-904"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Bill Date</label>
                <input
                  type="date"
                  value={form.billDate || ""}
                  onChange={(e) => setField("billDate", e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Remarks / Notes <span className="text-slate-400">(editable even after billing)</span>
              </label>
              <textarea
                rows={2}
                value={form.remarks}
                onChange={(e) => setField("remarks", e.target.value)}
                placeholder="Special printing instructions, delivery notes, or billing remarks..."
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs resize-y"
              />
            </div>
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
                <th className="py-2 px-1 font-semibold w-36">Size (L × W)</th>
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
                const isCustom = !isStandardProcess(p, idx);
                const isLamRow = idx === LAMINATION_INDEX;
                const isLamDisabled = isLamRow && p.processName === "No Lamination";
                const lamFinish: "Matt" | "Gloss" = p.processName.toLowerCase().includes("gloss") ? "Gloss" : "Matt";
                const lamThermal = p.processName.toLowerCase().includes("thermal");
                const procKey = normalizeProcessKey(p.processName);
                const procSupplierOptions =
                  suggestions.processSuppliersByName[procKey] ??
                  (isCustom ? suggestions.processSuppliers : []);
                const supplierListId = `proc-sup-list-${idx}`;

                return (
                  <tr key={idx} className={isLamDisabled ? "opacity-50" : ""}>
                    <td className="py-1.5 pr-2 font-medium whitespace-nowrap text-slate-800">
                      {isLamRow ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <div className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() => setLaminationOption("Matt", lamThermal)}
                                className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                                  !isLamDisabled && lamFinish === "Matt"
                                    ? "bg-indigo-600 text-white shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                              >
                                Matt
                              </button>
                              <button
                                type="button"
                                onClick={() => setLaminationOption("Gloss", lamThermal)}
                                className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                                  !isLamDisabled && lamFinish === "Gloss"
                                    ? "bg-indigo-600 text-white shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                              >
                                Gloss
                              </button>
                            </div>
                            <div className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() => setLaminationOption(lamFinish, false)}
                                className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                                  !isLamDisabled && !lamThermal
                                    ? "bg-indigo-600 text-white shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                              >
                                Non-Thermal
                              </button>
                              <button
                                type="button"
                                onClick={() => setLaminationOption(lamFinish, true)}
                                className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                                  !isLamDisabled && lamThermal
                                    ? "bg-indigo-600 text-white shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                              >
                                Thermal
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={toggleLaminationNone}
                              className={`px-2 py-0.5 rounded border text-[11px] font-medium transition cursor-pointer ${
                                isLamDisabled
                                  ? "border-indigo-400 bg-indigo-50 text-indigo-700 font-semibold"
                                  : "border-slate-200 text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              None
                            </button>
                          </div>
                          <div className="text-[10px] text-slate-400 font-normal">
                            {isLamDisabled ? "No Lamination" : p.processName}
                          </div>
                        </div>
                      ) : isCustom ? (
                        <input
                          type="text"
                          list="custom-processes-datalist"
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
                        list={supplierListId}
                        disabled={isLamDisabled}
                        value={p.supplier}
                        onChange={(e) => updateProcess(idx, { supplier: e.target.value })}
                        placeholder="Supplier / Vendor"
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs disabled:bg-slate-100"
                      />
                      <datalist id={supplierListId}>
                        {procSupplierOptions.map((v) => (
                          <option key={v} value={v} />
                        ))}
                      </datalist>
                    </td>
                    <td className="py-1.5 px-1">
                      <DimInput
                        compact
                        disabled={isLamDisabled}
                        value={p.sizeLw}
                        onChange={(v) => updateProcess(idx, { sizeLw: v })}
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <select
                        disabled={isLamDisabled}
                        value={p.calcMode}
                        onChange={(e) => updateProcess(idx, { calcMode: e.target.value as CalcMode })}
                        className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white text-xs disabled:bg-slate-100"
                      >
                        <option value="unit">Qty × Rate</option>
                        <option value="sqin">Sq.In / 100</option>
                        <option value="per1000">Per 1,000</option>
                        <option value="fixed">Fixed Cost</option>
                      </select>
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="number"
                        disabled={isLamDisabled || p.calcMode === "fixed"}
                        value={p.calcMode === "fixed" ? "" : (p.qty ?? "")}
                        onChange={(e) => updateProcess(idx, { qty: e.target.value === "" ? null : Number(e.target.value) })}
                        placeholder={p.calcMode === "fixed" ? "—" : "0"}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs text-right tabular-nums disabled:bg-slate-100"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="number"
                        step="0.01"
                        disabled={isLamDisabled}
                        value={p.rate ?? ""}
                        onChange={(e) => updateProcess(idx, { rate: e.target.value === "" ? null : Number(e.target.value) })}
                        placeholder="0.00"
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs text-right tabular-nums disabled:bg-slate-100"
                      />
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums font-semibold text-slate-900">
                      {isLamDisabled ? "0.00" : p.amount.toFixed(2)}
                    </td>
                    <td className="py-1.5 pl-2">
                      <input
                        type="text"
                        disabled={isLamDisabled}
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

      {/* Section 4: Material & Stock Ledger (Auto-Synced) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              4. Material &amp; Stock Ledger (Particulars)
            </h3>
            <p className="text-[11px] text-slate-400">
              Auto-synced from Section 2 (Material, Size, GSM, Sheets) &amp; Offset Printing supplier
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-medium text-slate-500">Offsite Printing Place:</label>
            <input
              type="text"
              list="printing-places-datalist"
              value={form.stockPrintingPlace || ""}
              onChange={(e) => {
                setPressOverridden(true);
                setField("stockPrintingPlace", e.target.value);
              }}
              placeholder="e.g. Uline Multi print"
              className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-medium w-48"
            />
            {pressOverridden && offsetSupplier && (
              <button
                type="button"
                onClick={() => {
                  setPressOverridden(false);
                  setField("stockPrintingPlace", offsetSupplier);
                }}
                className="text-[11px] text-indigo-600 hover:underline cursor-pointer"
              >
                Reset to {offsetSupplier}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 px-4 font-semibold w-44">PARTICULARS</th>
                <th className="py-2 px-3 font-semibold w-32 text-right">SHEETS</th>
                <th className="py-2 px-3 font-semibold">MATERIAL / TYPE</th>
                <th className="py-2 px-3 font-semibold w-28">SIZE</th>
                <th className="py-2 px-3 font-semibold w-24 text-right">{form.gsmUnit || "GSM"}</th>
                <th className="py-2 px-4 font-semibold w-40">DATE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2 px-4 font-semibold text-slate-800">Opening Stock</td>
                <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-slate-700">
                  {liveOpeningStock.toLocaleString("en-IN")}
                </td>
                <td className="py-2 px-3 text-slate-600">{form.materialName || "—"}</td>
                <td className="py-2 px-3 font-mono text-slate-600">{form.materialSizeLw || "—"}</td>
                <td className="py-2 px-3 text-right tabular-nums text-slate-600">
                  {form.gsm ? `${form.gsm} ${form.gsmUnit || "GSM"}` : "—"}
                </td>
                <td className="py-2 px-4 text-[11px] text-slate-400">Auto from ledger</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-slate-800">Purchase / Inward</td>
                <td className="py-1.5 px-3 text-right">
                  <input
                    type="number"
                    min={0}
                    value={form.stockInward || ""}
                    onChange={(e) => setField("stockInward", Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-24 px-2 py-1 rounded border border-slate-300 text-right font-mono text-xs tabular-nums"
                  />
                </td>
                <td className="py-2 px-3 text-slate-600">{form.materialName || "—"}</td>
                <td className="py-2 px-3 font-mono text-slate-600">{form.materialSizeLw || "—"}</td>
                <td className="py-2 px-3 text-right tabular-nums text-slate-600">
                  {form.gsm ? `${form.gsm} ${form.gsmUnit || "GSM"}` : "—"}
                </td>
                <td className="py-1.5 px-4">
                  <input
                    type="date"
                    value={form.stockInwardDate || ""}
                    onChange={(e) => setField("stockInwardDate", e.target.value)}
                    className="px-2 py-1 rounded border border-slate-300 text-xs"
                  />
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-slate-800">Issued to Machine</td>
                <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-rose-600">
                  {(form.sheets || 0).toLocaleString("en-IN")}
                </td>
                <td className="py-2 px-3 text-slate-600">{form.materialName || "—"}</td>
                <td className="py-2 px-3 font-mono text-slate-600">{form.materialSizeLw || "—"}</td>
                <td className="py-2 px-3 text-right tabular-nums text-slate-600">
                  {form.gsm ? `${form.gsm} ${form.gsmUnit || "GSM"}` : "—"}
                </td>
                <td className="py-1.5 px-4">
                  <input
                    type="date"
                    value={form.stockIssuedDate || ""}
                    onChange={(e) => setField("stockIssuedDate", e.target.value)}
                    className="px-2 py-1 rounded border border-slate-300 text-xs"
                  />
                </td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td className="py-2.5 px-4 text-slate-900">Closing Stock</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sm text-slate-900">
                  {(liveOpeningStock + (form.stockInward || 0) - (form.sheets || 0)).toLocaleString("en-IN")}
                </td>
                <td className="py-2.5 px-3 text-slate-700">{form.materialName || "—"}</td>
                <td className="py-2.5 px-3 font-mono text-slate-700">{form.materialSizeLw || "—"}</td>
                <td className="py-2.5 px-3 text-right tabular-nums text-slate-700">
                  {form.gsm ? `${form.gsm} ${form.gsmUnit || "GSM"}` : "—"}
                </td>
                <td className="py-2.5 px-4 text-[11px]">
                  {liveOpeningStock + (form.stockInward || 0) - (form.sheets || 0) < 0 ? (
                    <span className="text-rose-600">Shortage</span>
                  ) : (
                    <span className="text-emerald-600">Auto-updated on save</span>
                  )}
                </td>
              </tr>
            </tbody>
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
          type="button"
          onClick={() => handleSubmit()}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />{" "}
          {saving
            ? "Saving..."
            : isEditing
              ? "Save Changes"
              : isBackfill
                ? "Save Historical Job"
                : "Save Job Order"}
        </button>
      </div>

      {/* Auto-complete Datalists (Strictly scoped per field) */}
      <datalist id="job-names-datalist">
        {suggestions.jobNames.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="colors-datalist">
        {suggestions.colors.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="sp-colors-datalist">
        {suggestions.specialColors.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="materials-datalist">
        {suggestions.materials.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="paper-suppliers-datalist">
        {suggestions.paperSuppliers.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="printing-places-datalist">
        {suggestions.printingPlaces.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="mat-sizes-datalist">
        {suggestions.materialSizes.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="job-sizes-datalist">
        {suggestions.jobSizes.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="custom-processes-datalist">
        {suggestions.customProcesses.map((v) => <option key={v} value={v} />)}
      </datalist>
    </form>
  );
});
