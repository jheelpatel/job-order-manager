import type { JobOrder, JobProcess } from "../types";

export const DEFAULT_PROCESSES: JobProcess[] = [
  { processName: "CTP Plate", supplier: "Avision", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Offset Printing", supplier: "Uline Multi print", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Matt Lamination", supplier: "Amrut Lamination", sizeLw: "12.50x21.75", calcMode: "sqin", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Matt Thermal Lamination", supplier: "", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Blister Coating", supplier: "", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Corrugation Pasting", supplier: "", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Die Cutting / Punching", supplier: "Laxmi Punching", sizeLw: "", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
  { processName: "Folder Gluer / Side Pasting", supplier: "Shri Harsidhdhi", sizeLw: "", calcMode: "per1000", qty: null, rate: null, amount: 0, prevRate: "" },
];

export function calcProcessAmount(p: JobProcess): number {
  const qty = p.qty ?? 0;
  const rate = p.rate ?? 0;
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
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : isoDate;
}

export function splitDims(dimStr: string): [string, string] {
  const parts = (dimStr || "")
    .toLowerCase()
    .split("x")
    .map((s) => s.trim());
  return [parts[0] || "", parts[1] || ""];
}
