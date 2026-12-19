import { invoke } from "@tauri-apps/api/core";
import type { FormSuggestions, ImportResult, JobOrder, NextNumbers, StockBucket, StockEntry } from "../types";
import { canonicalizeSizeStr } from "./calc.ts";

const STORAGE_KEY = "job_order_manager_fallback_v2";
const STOCK_STORAGE_KEY = "job_order_manager_stock_v1";

function normSize(s: string): string {
  return (s || "").toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

const SEED_STOCK: StockEntry[] = [
  {
    id: 1,
    jobOrderId: 2,
    printingPlace: "Uline Multi print",
    materialName: "SBS (Solid Bleached Sulfate)",
    sizeLw: "22 x 28",
    gsm: 350,
    entryType: "Purchase / Inward",
    sheetsIn: 5000,
    sheetsOut: 0,
    entryDate: "2026-11-25",
    referenceNote: "Sr. #6079 • Job #458 (JK@Yashvi)",
  },
  {
    id: 2,
    jobOrderId: 2,
    printingPlace: "Uline Multi print",
    materialName: "SBS (Solid Bleached Sulfate)",
    sizeLw: "22 x 28",
    gsm: 350,
    entryType: "Issued to Machine",
    sheetsIn: 0,
    sheetsOut: 5000,
    entryDate: "2026-11-28",
    referenceNote: "Sr. #6079 • Job #458 (Plain Slicer Box)",
  },
];

function readLocalStock(): StockEntry[] {
  const raw = localStorage.getItem(STOCK_STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STOCK_STORAGE_KEY, JSON.stringify(SEED_STOCK));
    return SEED_STOCK;
  }
  return JSON.parse(raw) as StockEntry[];
}

function writeLocalStock(entries: StockEntry[]): void {
  localStorage.setItem(STOCK_STORAGE_KEY, JSON.stringify(entries));
}

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

const SEED_JOBS: JobOrder[] = [
  {
    id: 2,
    jobNo: "458",
    orderDate: "2026-11-25",
    month: "11/2026",
    serialNo: "6079",
    proCode: "304",
    reqQty: 20000,
    partyName: "Royal Kitchenwares LLP",
    jobName: "Plain Slicer Box",
    colorSpec: "4 Color (CMYK)",
    spColor: "",
    materialName: "SBS (Solid Bleached Sulfate)",
    gsm: 350,
    paperRate: 81.5,
    prevPaperRate: "77.50 (10/08/26)",
    paperSupplier: "JK@Yashvi",
    sheets: 5000,
    part: 2,
    printQty: 10000,
    ups: 2,
    materialSizeLw: "22 x 28",
    jobSizeLw: "14 x 22",
    corrugationSize: "",
    corrugationGsm: "",
    reelDecal: "",
    remarks: "",
    jobStatus: "In Progress",
    billStatus: "Bill Pending",
    billNo: "",
    billDate: "",
    finalSupply: 19900,
    supplyRate: 5.7,
    prevSupplyRate: "5.70 (10/08/26)",
    processes: [
      { processName: "CTP Plate", supplier: "Avision", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "350 (10/08/26)" },
      { processName: "Offset Printing", supplier: "Uline Multi print", sizeLw: "14 x 22", calcMode: "unit", qty: 4, rate: 1400, amount: 5600, prevRate: "1400 (10/08/26)" },
      { processName: "Matt Lamination", supplier: "Amrut Lamination", sizeLw: "12.50x21.75", calcMode: "sqin", qty: 9950, rate: 0.4, amount: 10820.63, prevRate: "0.40 (10/08/26)" },
      { processName: "Matt Thermal Lamination", supplier: "", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
      { processName: "Blister Coating", supplier: "", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
      { processName: "Corrugation Pasting", supplier: "", sizeLw: "14 x 22", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
      { processName: "Die Cutting / Punching", supplier: "Laxmi Punching", sizeLw: "", calcMode: "unit", qty: 9950, rate: 0.35, amount: 3482.5, prevRate: "0.35 (10/08/26)" },
      { processName: "Folder Gluer / Side Pasting", supplier: "Shri Harsidhdhi", sizeLw: "", calcMode: "per1000", qty: 9950, rate: 140, amount: 1393, prevRate: "0.14 (10/08/26)" },
    ],
  },
  {
    id: 1,
    jobNo: "458",
    orderDate: "2026-08-10",
    month: "08/2026",
    serialNo: "5910",
    proCode: "304",
    reqQty: 20000,
    partyName: "Royal Kitchenwares LLP",
    jobName: "Plain Slicer Box",
    colorSpec: "4 Color (CMYK)",
    spColor: "",
    materialName: "SBS (Solid Bleached Sulfate)",
    gsm: 350,
    paperRate: 77.5,
    prevPaperRate: "75.00 (02/03/26)",
    paperSupplier: "JK@Yashvi",
    sheets: 5000,
    part: 2,
    printQty: 10000,
    ups: 2,
    materialSizeLw: "22 x 28",
    jobSizeLw: "14 x 22",
    corrugationSize: "",
    corrugationGsm: "",
    reelDecal: "",
    remarks: "",
    jobStatus: "Completed",
    billStatus: "Billed",
    billNo: "INV-2026-612",
    billDate: "2026-08-15",
    finalSupply: 19950,
    supplyRate: 5.7,
    prevSupplyRate: "5.50 (02/03/26)",
    processes: [
      { processName: "CTP Plate", supplier: "Avision", sizeLw: "14 x 22", calcMode: "unit", qty: 4, rate: 350, amount: 1400, prevRate: "" },
      { processName: "Offset Printing", supplier: "Uline Multi print", sizeLw: "14 x 22", calcMode: "unit", qty: 4, rate: 1400, amount: 5600, prevRate: "" },
      { processName: "Matt Lamination", supplier: "Amrut Lamination", sizeLw: "12.50x21.75", calcMode: "sqin", qty: 9950, rate: 0.4, amount: 10820.63, prevRate: "" },
      { processName: "Die Cutting / Punching", supplier: "Laxmi Punching", sizeLw: "", calcMode: "unit", qty: 9950, rate: 0.35, amount: 3482.5, prevRate: "" },
      { processName: "Folder Gluer / Side Pasting", supplier: "Shri Harsidhdhi", sizeLw: "", calcMode: "per1000", qty: 9950, rate: 140, amount: 1393, prevRate: "" },
    ],
  },
];

function readLocalJobs(): JobOrder[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_JOBS));
    return SEED_JOBS;
  }
  return JSON.parse(raw) as JobOrder[];
}

function writeLocalJobs(jobs: JobOrder[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

export const api = {
  isDesktop: isTauriRuntime,

  async listJobs(search = "", jobStatus = "ALL", billStatus = "ALL"): Promise<JobOrder[]> {
    if (isTauriRuntime()) {
      return invoke<JobOrder[]>("list_jobs", { search, jobStatus, billStatus });
    }
    const q = search.trim().toLowerCase();
    return readLocalJobs()
      .filter((j) => {
        const matchQ =
          !q ||
          j.partyName.toLowerCase().includes(q) ||
          j.proCode.toLowerCase().includes(q) ||
          j.jobNo.toLowerCase().includes(q) ||
          j.serialNo.toLowerCase().includes(q) ||
          j.jobName.toLowerCase().includes(q);
        const matchStatus = jobStatus === "ALL" || j.jobStatus === jobStatus;
        const matchBill = billStatus === "ALL" || j.billStatus === billStatus;
        return matchQ && matchStatus && matchBill;
      })
      .sort((a, b) => b.orderDate.localeCompare(a.orderDate) || (parseInt(b.serialNo, 10) || 0) - (parseInt(a.serialNo, 10) || 0));
  },

  async getJob(id: number): Promise<JobOrder | null> {
    if (isTauriRuntime()) {
      return invoke<JobOrder | null>("get_job", { id });
    }
    return readLocalJobs().find((j) => j.id === id) ?? null;
  },

  async createJob(job: JobOrder): Promise<number> {
    if (isTauriRuntime()) {
      return invoke<number>("create_job", { job });
    }
    const all = readLocalJobs();
    if (all.some((existing) => existing.serialNo.trim() === job.serialNo.trim())) {
      throw new Error(`Serial No. "${job.serialNo}" already exists. Serial Number must be unique.`);
    }
    const nextId = all.reduce((m, j) => Math.max(m, j.id ?? 0), 0) + 1;
    writeLocalJobs([{ ...job, id: nextId }, ...all]);

    // Mirror SQLite auto-posting to stock_ledger
    const printingPlace =
      (job.stockPrintingPlace || "").trim() ||
      (job.processes.find((p) => p.processName.toLowerCase() === "offset printing")?.supplier || "").trim();
    if (printingPlace && job.materialName.trim() && job.materialSizeLw.trim()) {
      const stock = readLocalStock();
      let nextStockId = stock.reduce((m, s) => Math.max(m, s.id ?? 0), 0);
      if ((job.stockInward || 0) > 0) {
        nextStockId += 1;
        stock.push({
          id: nextStockId,
          jobOrderId: nextId,
          printingPlace,
          materialName: job.materialName.trim(),
          sizeLw: job.materialSizeLw.trim(),
          gsm: job.gsm,
          entryType: "Purchase / Inward",
          sheetsIn: job.stockInward || 0,
          sheetsOut: 0,
          entryDate: job.stockInwardDate || job.orderDate,
          referenceNote: `Sr. #${job.serialNo} • Job #${job.jobNo} (${job.paperSupplier})`,
        });
      }
      if ((job.sheets || 0) > 0) {
        nextStockId += 1;
        stock.push({
          id: nextStockId,
          jobOrderId: nextId,
          printingPlace,
          materialName: job.materialName.trim(),
          sizeLw: job.materialSizeLw.trim(),
          gsm: job.gsm,
          entryType: "Issued to Machine",
          sheetsIn: 0,
          sheetsOut: job.sheets,
          entryDate: job.stockIssuedDate || job.orderDate,
          referenceNote: `Sr. #${job.serialNo} • Job #${job.jobNo} (${job.jobName})`,
        });
      }
      writeLocalStock(stock);
    }

    return nextId;
  },

  async updateJob(job: JobOrder): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("update_job", { job });
    }
    const all = readLocalJobs();
    if (all.some((existing) => existing.id !== job.id && existing.serialNo.trim() === job.serialNo.trim())) {
      throw new Error(`Serial No. "${job.serialNo}" already exists. Serial Number must be unique.`);
    }
    writeLocalJobs(all.map((j) => (j.id === job.id ? { ...job } : j)));

    // Refresh linked stock entries in localStorage
    const stock = readLocalStock().filter((s) => s.jobOrderId !== job.id);
    const printingPlace =
      (job.stockPrintingPlace || "").trim() ||
      (job.processes.find((p) => p.processName.toLowerCase() === "offset printing")?.supplier || "").trim();
    if (job.id && printingPlace && job.materialName.trim() && job.materialSizeLw.trim()) {
      let nextStockId = stock.reduce((m, s) => Math.max(m, s.id ?? 0), 0);
      if ((job.stockInward || 0) > 0) {
        nextStockId += 1;
        stock.push({
          id: nextStockId,
          jobOrderId: job.id,
          printingPlace,
          materialName: job.materialName.trim(),
          sizeLw: job.materialSizeLw.trim(),
          gsm: job.gsm,
          entryType: "Purchase / Inward",
          sheetsIn: job.stockInward || 0,
          sheetsOut: 0,
          entryDate: job.stockInwardDate || job.orderDate,
          referenceNote: `Sr. #${job.serialNo} • Job #${job.jobNo} (${job.paperSupplier})`,
        });
      }
      if ((job.sheets || 0) > 0) {
        nextStockId += 1;
        stock.push({
          id: nextStockId,
          jobOrderId: job.id,
          printingPlace,
          materialName: job.materialName.trim(),
          sizeLw: job.materialSizeLw.trim(),
          gsm: job.gsm,
          entryType: "Issued to Machine",
          sheetsIn: 0,
          sheetsOut: job.sheets,
          entryDate: job.stockIssuedDate || job.orderDate,
          referenceNote: `Sr. #${job.serialNo} • Job #${job.jobNo} (${job.jobName})`,
        });
      }
    }
    writeLocalStock(stock);
  },

  async updateJobStatus(
    id: number,
    jobStatus: string,
    billStatus: string,
    billNo: string,
    billDate: string,
    remarks: string,
    challanNo = "",
    challanDate = ""
  ): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("update_job_status", {
        id,
        jobStatus,
        billStatus,
        billNo,
        billDate,
        remarks,
        challanNo,
        challanDate,
      });
    }
    const all = readLocalJobs().map((j) =>
      j.id === id
        ? { ...j, jobStatus, billStatus, billNo, billDate, remarks, challanNo, challanDate }
        : j
    );
    writeLocalJobs(all);
  },

  async listJobsByFy(
    fyStartYear: number,
    billStatus = "ALL",
    partyFilter = ""
  ): Promise<JobOrder[]> {
    if (isTauriRuntime()) {
      return invoke<JobOrder[]>("list_jobs_by_fy", { fyStartYear, billStatus, partyFilter });
    }
    const startDate = `${String(fyStartYear).padStart(4, "0")}-04-01`;
    const endDate = `${String(fyStartYear + 1).padStart(4, "0")}-03-31`;
    const q = partyFilter.trim().toLowerCase();

    return readLocalJobs()
      .filter((j) => {
        const effectiveDate = j.billDate?.trim() || j.orderDate;
        const inFy = effectiveDate >= startDate && effectiveDate <= endDate;
        const matchBill = billStatus === "ALL" || j.billStatus === billStatus;
        const matchQ =
          !q ||
          j.partyName.toLowerCase().includes(q) ||
          j.billNo.toLowerCase().includes(q);
        return inFy && matchBill && matchQ;
      })
      .sort((a, b) => {
        const da = a.billDate?.trim() || a.orderDate;
        const db = b.billDate?.trim() || b.orderDate;
        return db.localeCompare(da);
      });
  },

  async deleteJob(id: number): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("delete_job", { id });
    }
    writeLocalJobs(readLocalJobs().filter((j) => j.id !== id));
  },

  async deleteJobs(ids: number[]): Promise<number> {
    if (ids.length === 0) return 0;
    if (isTauriRuntime()) {
      return invoke<number>("delete_jobs", { ids });
    }
    const idSet = new Set(ids);
    const current = readLocalJobs();
    const remaining = current.filter((j) => !j.id || !idSet.has(j.id));
    writeLocalJobs(remaining);
    return current.length - remaining.length;
  },

  async listClients(): Promise<string[]> {
    if (isTauriRuntime()) {
      return invoke<string[]>("list_clients");
    }
    return [...new Set(readLocalJobs().map((j) => j.partyName))].sort();
  },

  async findPreviousJob(
    jobNo: string,
    proCode: string,
    partyName: string,
    jobName: string,
    beforeDate = ""
  ): Promise<JobOrder | null> {
    if (isTauriRuntime()) {
      return invoke<JobOrder | null>("find_previous_job", {
        jobNo,
        proCode,
        partyName,
        jobName,
        beforeDate,
      });
    }
    const jno = jobNo.trim().toLowerCase();
    const pcode = proCode.trim().toLowerCase();
    const party = partyName.trim().toLowerCase();
    const jname = jobName.trim().toLowerCase();
    const cutoff = beforeDate.trim() || "9999-12-31";

    const eligible = readLocalJobs()
      .filter((j) => j.orderDate <= cutoff)
      .sort((a, b) => b.orderDate.localeCompare(a.orderDate) || (b.id ?? 0) - (a.id ?? 0));

    if (jno) {
      const m = eligible.find((j) => j.jobNo.trim().toLowerCase() === jno);
      if (m) return m;
    }
    if (pcode) {
      const m = eligible.find((j) => j.proCode.trim().toLowerCase() === pcode);
      if (m) return m;
    }
    if (party) {
      const m = eligible.find(
        (j) =>
          j.partyName.trim().toLowerCase() === party &&
          (!jname || j.jobName.trim().toLowerCase().includes(jname))
      );
      if (m) return m;
    }
    return null;
  },

  async getNextNumbers(): Promise<NextNumbers> {
    if (isTauriRuntime()) {
      return invoke<NextNumbers>("get_next_numbers");
    }
    const all = readLocalJobs();
    const maxJob = all.reduce((m, j) => Math.max(m, parseInt(j.jobNo, 10) || 0), 458);
    const maxSerial = all.reduce((m, j) => Math.max(m, parseInt(j.serialNo, 10) || 0), 6079);
    return { nextJobNo: String(maxJob + 1), nextSerialNo: String(maxSerial + 1) };
  },

  async exportBackup(): Promise<JobOrder[]> {
    return this.listJobs("", "ALL", "ALL");
  },

  async importBackup(jobs: JobOrder[]): Promise<ImportResult> {
    if (isTauriRuntime()) {
      return invoke<ImportResult>("import_backup", { jobs });
    }
    const existing = readLocalJobs();
    const existingSerials = new Set(existing.map((j) => j.serialNo.trim()));
    let nextId = existing.reduce((m, j) => Math.max(m, j.id ?? 0), 0);
    let imported = 0;
    let skipped = 0;
    const merged = [...existing];

    for (const job of jobs) {
      const serial = (job.serialNo || "").trim();
      if (!serial || existingSerials.has(serial)) {
        skipped += 1;
        continue;
      }
      nextId += 1;
      merged.push({ ...job, id: nextId });
      existingSerials.add(serial);
      imported += 1;
    }

    writeLocalJobs(merged);
    return { imported, skipped };
  },

  async getStockBalance(
    printingPlace: string,
    materialName: string,
    sizeLw: string,
    gsm: number
  ): Promise<number> {
    if (isTauriRuntime()) {
      return invoke<number>("get_stock_balance", { printingPlace, materialName, sizeLw, gsm });
    }
    const p = printingPlace.trim().toLowerCase();
    const m = materialName.trim().toLowerCase();
    const sz = normSize(sizeLw);
    if (!p || !m || !sz) return 0;
    return readLocalStock()
      .filter(
        (e) =>
          e.printingPlace.trim().toLowerCase() === p &&
          e.materialName.trim().toLowerCase() === m &&
          normSize(e.sizeLw) === sz &&
          Number(e.gsm) === Number(gsm)
      )
      .reduce((acc, e) => acc + e.sheetsIn - e.sheetsOut, 0);
  },

  async listStockBuckets(
    printingPlace = "ALL",
    sizeLw = "ALL",
    gsm: number | null = null,
    search = ""
  ): Promise<StockBucket[]> {
    if (isTauriRuntime()) {
      return invoke<StockBucket[]>("list_stock_buckets", { printingPlace, sizeLw, gsm, search });
    }
    const entries = [...readLocalStock()].sort(
      (a, b) => a.entryDate.localeCompare(b.entryDate) || (a.id ?? 0) - (b.id ?? 0)
    );
    const localJobs = readLocalJobs();
    const map = new Map<string, StockBucket>();
    for (const rawEntry of entries) {
      const e: StockEntry = { ...rawEntry, sizeLw: canonicalizeSizeStr(rawEntry.sizeLw) };
      const key = `${e.printingPlace.trim().toLowerCase()}|${e.materialName.trim().toLowerCase()}|${normSize(e.sizeLw)}|${e.gsm}`;
      let b = map.get(key);
      if (!b) {
        b = {
          key,
          printingPlace: e.printingPlace.trim(),
          materialName: e.materialName.trim(),
          sizeLw: e.sizeLw,
          gsm: e.gsm,
          opening: 0,
          inward: 0,
          issued: 0,
          closing: 0,
          lastUsedJob: null,
          entries: [],
        };
        map.set(key, b);
      }
      if (e.entryType.toLowerCase() === "opening stock") b.opening += e.sheetsIn;
      else b.inward += e.sheetsIn;
      b.issued += e.sheetsOut;
      b.closing = b.opening + b.inward - b.issued;
      if (e.sheetsOut > 0 && e.jobOrderId != null) {
        const matched = localJobs.find((j) => j.id === e.jobOrderId);
        if (matched && matched.id != null) {
          b.lastUsedJob = {
            jobId: matched.id,
            serialNo: matched.serialNo,
            jobNo: matched.jobNo,
            partyName: matched.partyName,
            jobName: matched.jobName,
            usedDate: e.entryDate,
            sheetsUsed: e.sheetsOut,
          };
        }
      }
      b.entries.push(e);
    }

    const q = search.trim().toLowerCase();
    return [...map.values()].filter((b) => {
      const okP = printingPlace === "ALL" || b.printingPlace.toLowerCase() === printingPlace.toLowerCase();
      const okS = sizeLw === "ALL" || normSize(b.sizeLw) === normSize(sizeLw);
      const okG = gsm == null || b.gsm === gsm;
      const okQ =
        !q ||
        b.materialName.toLowerCase().includes(q) ||
        b.printingPlace.toLowerCase().includes(q);
      return okP && okS && okG && okQ;
    });
  },

  async addStockEntry(entry: StockEntry): Promise<number> {
    if (isTauriRuntime()) {
      return invoke<number>("add_stock_entry", { entry });
    }
    const stock = readLocalStock();
    const nextId = stock.reduce((m, s) => Math.max(m, s.id ?? 0), 0) + 1;
    stock.push({ ...entry, id: nextId });
    writeLocalStock(stock);
    return nextId;
  },

  async updateStockEntry(entry: StockEntry): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("update_stock_entry", { entry });
    }
    writeLocalStock(readLocalStock().map((e) => (e.id === entry.id ? { ...entry } : e)));
  },

  async deleteStockEntry(id: number): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("delete_stock_entry", { id });
    }
    writeLocalStock(readLocalStock().filter((e) => e.id !== id));
  },

  async getFormSuggestions(): Promise<FormSuggestions> {
    if (isTauriRuntime()) {
      return invoke<FormSuggestions>("get_form_suggestions");
    }
    return buildFormSuggestions(readLocalJobs(), readLocalStock());
  },

  async printWindow(title?: string): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("print_window", { title: title || null });
    }
    window.print();
  },

  async setWindowTitle(title: string): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("set_window_title", { title });
    }
    document.title = title;
  },
};

export function buildFormSuggestions(jobs: JobOrder[], stock: StockEntry[]): FormSuggestions {
  const dedupSort = (items: string[]): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of items) {
      const trimmed = (item || "").trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(trimmed);
      }
    }
    return out.sort((a, b) => a.localeCompare(b));
  };

  const byProc: Record<string, string[]> = {};
  const standardNames = new Set([
    "ctp plate",
    "offset printing",
    "matt lamination",
    "matt thermal lamination",
    "gloss lamination",
    "gloss thermal lamination",
    "blister coating",
    "corrugation pasting",
    "die cutting / punching",
    "folder gluer / side pasting",
    "freight",
  ]);

  for (const j of jobs) {
    for (const p of j.processes) {
      const pname = (p.processName || "").trim();
      const sname = (p.supplier || "").trim();
      if (!pname || !sname) continue;
      const key = pname.toLowerCase().includes("lamination") ? "lamination" : pname.toLowerCase();
      byProc[key] = dedupSort([...(byProc[key] || []), sname]);
    }
  }

  return {
    parties: dedupSort(jobs.map((j) => j.partyName)),
    jobNames: dedupSort(jobs.map((j) => j.jobName)),
    colors: dedupSort(jobs.map((j) => j.colorSpec)),
    specialColors: dedupSort(jobs.map((j) => j.spColor)),
    materials: dedupSort(jobs.map((j) => j.materialName)),
    paperSuppliers: dedupSort(jobs.map((j) => j.paperSupplier)),
    processSuppliers: dedupSort(jobs.flatMap((j) => j.processes.map((p) => p.supplier))),
    processSuppliersByName: byProc,
    printingPlaces: dedupSort([
      ...stock.map((s) => s.printingPlace),
      ...jobs.map((j) => j.stockPrintingPlace || ""),
      ...jobs.flatMap((j) =>
        j.processes
          .filter((p) => p.processName.toLowerCase() === "offset printing")
          .map((p) => p.supplier)
      ),
    ]),
    materialSizes: dedupSort(jobs.map((j) => j.materialSizeLw)),
    jobSizes: dedupSort(jobs.map((j) => j.jobSizeLw)),
    customProcesses: dedupSort(
      jobs
        .flatMap((j) => j.processes.map((p) => p.processName))
        .filter((n) => n && !standardNames.has(n.trim().toLowerCase()))
    ),
  };
}
