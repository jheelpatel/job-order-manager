import type { JobOrder, JobProcess } from "../types";

export const LAMINATION_INDEX = 2;

/** Processes whose Size (L x W) auto-syncs with Job Size (L x W) in Section 2 */
export const JOB_SIZE_LINKED_INDICES = new Set([2, 3, 4, 5]);

export const LAMINATION_NAMES = [
  "Matt Lamination",
  "Matt Thermal Lamination",
  "Gloss Lamination",
  "Gloss Thermal Lamination",
] as const;

export function isLaminationProcess(name: string): boolean {
  const lower = (name || "").trim().toLowerCase();
  return lower.includes("lamination");
}

export function normalizeProcessKey(name: string): string {
  const lower = (name || "").trim().toLowerCase();
  return lower.includes("lamination") ? "lamination" : lower;
}

export const DEFAULT_PROCESSES: JobProcess[] = [
  { processName: "CTP Plate", supplier: "", sizeLw: "605 x 745", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Offset Printing", supplier: "", sizeLw: "605 x 745", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Matt Lamination", supplier: "", sizeLw: "", calcMode: "sqin", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Blister Coating", supplier: "", sizeLw: "", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Corrugation Pasting", supplier: "", sizeLw: "", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Die Cutting / Punching", supplier: "", sizeLw: "", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Folder Gluer / Side Pasting", supplier: "", sizeLw: "", calcMode: "per1000", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Freight", supplier: "", sizeLw: "", calcMode: "fixed", qty: null, rate: null, amount: 0, prevRate: "" },
];

export function calcProcessAmount(p: JobProcess): number {
  const rate = p.rate ?? 0;
  if (p.calcMode === "fixed") {
    return rate ? Number(rate.toFixed(2)) : 0;
  }

  const qty = p.qty ?? 0;
  if (!qty || !rate) return 0;

  if (p.calcMode === "per1000") {
    return Number(((qty * rate) / 1000).toFixed(2));
  }
  if (p.calcMode === "sqin") {
    const dims = (p.sizeLw || "")
      .toLowerCase()
      .split("x")
      .map((s) => parseFloat(s.trim()));
    if (dims.length === 2 && !Number.isNaN(dims[0]) && !Number.isNaN(dims[1])) {
      return Number((((dims[0] * dims[1]) / 100) * qty * rate).toFixed(2));
    }
  }
  return Number((qty * rate).toFixed(2));
}

export function jobProcessTotal(job: Pick<JobOrder, "processes">): number {
  return (job.processes || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
}

export function formatCurrency(val: number): string {
  return "₹" + Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
}

export function splitDims(dimStr: string): [string, string] {
  const parts = (dimStr || "")
    .replace(/×/g, "x")
    .toLowerCase()
    .split("x")
    .map((s) => s.trim());
  return [parts[0] || "", parts[1] || ""];
}

export function formatCanonicalSize(l: string, w: string): string {
  const tl = l.trim();
  const tw = w.trim();
  if (tl && tw) return `${tl} x ${tw}`;
  if (tl) return `${tl} x `;
  if (tw) return ` x ${tw}`;
  return "";
}

export function canonicalizeSizeStr(dimStr: string): string {
  const [l, w] = splitDims(dimStr);
  if (l && w) return `${l} x ${w}`;
  return (l || w || "").trim();
}

export function isFreightProcess(name: string): boolean {
  return (name || "").trim().toLowerCase() === "freight";
}

/** Keeps Freight as the final row in the process ledger */
export function orderProcessesFreightLast(processes: JobProcess[]): JobProcess[] {
  const nonFreight = processes.filter((p) => !isFreightProcess(p.processName));
  const freight = processes.filter((p) => isFreightProcess(p.processName));
  return [...nonFreight, ...freight];
}

export interface PacketSlot {
  pkg: string;
  pc: string;
}

export function parsePackets(packetsJson?: string): [PacketSlot, PacketSlot, PacketSlot] {
  const empty: [PacketSlot, PacketSlot, PacketSlot] = [
    { pkg: "", pc: "" },
    { pkg: "", pc: "" },
    { pkg: "", pc: "" },
  ];
  if (!packetsJson || !packetsJson.trim()) return empty;
  try {
    const parsed = JSON.parse(packetsJson);
    if (Array.isArray(parsed)) {
      return [0, 1, 2].map((i) => ({
        pkg: parsed[i]?.pkg != null ? String(parsed[i].pkg) : "",
        pc: parsed[i]?.pc != null ? String(parsed[i].pc) : "",
      })) as [PacketSlot, PacketSlot, PacketSlot];
    }
  } catch {
    // ignore malformed json
  }
  return empty;
}

export function serializePackets(slots: PacketSlot[]): string {
  const hasAny = slots.some((s) => s.pkg.trim() !== "" || s.pc.trim() !== "");
  if (!hasAny) return "";
  return JSON.stringify(
    [0, 1, 2].map((i) => ({
      pkg: slots[i]?.pkg?.trim() || "",
      pc: slots[i]?.pc?.trim() || "",
    }))
  );
}

export function calcPacketsTotal(slots: PacketSlot[]): number {
  return slots.reduce((sum, s) => {
    const p = parseFloat(s.pkg);
    const q = parseFloat(s.pc);
    if (!Number.isNaN(p) && !Number.isNaN(q) && p > 0 && q > 0) {
      return sum + p * q;
    }
    return sum;
  }, 0);
}

/** Computes closing stock balance: opening + inward - issued */
export function calcClosingStock(opening: number, inward: number, issued: number): number {
  return (Number(opening) || 0) + (Number(inward) || 0) - (Number(issued) || 0);
}

/** Computes billable amount for an order: (finalSupply ?? reqQty) * supplyRate */
export function calcBillAmount(job: Pick<JobOrder, "finalSupply" | "reqQty" | "supplyRate">): number {
  const qty = job.finalSupply ?? job.reqQty ?? 0;
  return Number((qty * (Number(job.supplyRate) || 0)).toFixed(2));
}

export interface FyBillsSummary {
  totalOrders: number;
  billedCount: number;
  billedValue: number;
  pendingCount: number;
  pendingValue: number;
  onHoldCount: number;
  onHoldValue: number;
  totalProcessCost: number;
}

/** Aggregates counts and totals for FY Bills view */
export function summarizeFyBills(jobs: JobOrder[]): FyBillsSummary {
  let billedCount = 0;
  let billedValue = 0;
  let pendingCount = 0;
  let pendingValue = 0;
  let onHoldCount = 0;
  let onHoldValue = 0;
  let totalProcessCost = 0;

  for (const job of jobs) {
    const amt = calcBillAmount(job);
    totalProcessCost += jobProcessTotal(job);
    if (job.billStatus === "Billed") {
      billedCount += 1;
      billedValue += amt;
    } else if (job.billStatus === "On Hold") {
      onHoldCount += 1;
      onHoldValue += amt;
    } else {
      pendingCount += 1;
      pendingValue += amt;
    }
  }

  return {
    totalOrders: jobs.length,
    billedCount,
    billedValue: Number(billedValue.toFixed(2)),
    pendingCount,
    pendingValue: Number(pendingValue.toFixed(2)),
    onHoldCount,
    onHoldValue: Number(onHoldValue.toFixed(2)),
    totalProcessCost: Number(totalProcessCost.toFixed(2)),
  };
}
