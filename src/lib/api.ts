import { invoke } from "@tauri-apps/api/core";
import type { ImportResult, JobOrder, NextNumbers } from "../types";

const STORAGE_KEY = "job_order_manager_fallback_v2";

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
    return nextId;
  },

  async updateJobStatus(
    id: number,
    jobStatus: string,
    billStatus: string,
    billNo: string,
    billDate: string
  ): Promise<void> {
    if (isTauriRuntime()) {
      return invoke<void>("update_job_status", { id, jobStatus, billStatus, billNo, billDate });
    }
    const all = readLocalJobs().map((j) =>
      j.id === id ? { ...j, jobStatus, billStatus, billNo, billDate } : j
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
};
