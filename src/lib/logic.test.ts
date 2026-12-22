import test from "node:test";
import assert from "node:assert/strict";
import {
  calcBillAmount,
  calcClosingStock,
  calcPacketsTotal,
  calcProcessAmount,
  canonicalizeSizeStr,
  DEFAULT_PROCESSES,
  formatDisplayDate,
  JOB_SIZE_LINKED_INDICES,
  jobProcessTotal,
  orderProcessesFreightLast,
  parsePackets,
  serializePackets,
  summarizeFyBills,
} from "./calc.ts";
import { buildFormSuggestions } from "./api.ts";
import type { JobOrder, StockEntry } from "../types.ts";

function makeJob(overrides: Partial<JobOrder>): JobOrder {
  return {
    id: 1,
    jobNo: "100",
    orderDate: "2026-12-01",
    month: "12/2026",
    serialNo: "1001",
    proCode: "P1",
    batchNo: "B1",
    orderRate: 12.5,
    prevOrderRate: "",
    reqQty: 10000,
    partyName: "Client Alpha",
    jobName: "Box Alpha",
    colorSpec: "4 Color CMYK",
    spColor: "Pantone Red",
    materialName: "SBS 350",
    gsm: 350,
    paperRate: 80,
    prevPaperRate: "",
    paperSupplier: "PaperVendorOne",
    sheets: 2500,
    part: 2,
    printQty: 5000,
    ups: 2,
    materialSizeLw: "605 x 745",
    jobSizeLw: "14 x 22",
    corrugationSize: "",
    corrugationGsm: "",
    reelDecal: "",
    remarks: "",
    jobStatus: "In Progress",
    billStatus: "Bill Pending",
    billNo: "",
    billDate: "",
    finalSupply: null,
    supplyRate: 5.5,
    prevSupplyRate: "",
    stockPrintingPlace: "OffsetPressOne",
    processes: [
      { processName: "CTP Plate", supplier: "CTPVendorOne", sizeLw: "605 x 745", calcMode: "unit", qty: 4, rate: 350, amount: 1400, prevRate: "" },
      { processName: "Offset Printing", supplier: "OffsetPressOne", sizeLw: "605 x 745", calcMode: "unit", qty: 4, rate: 1400, amount: 5600, prevRate: "" },
      { processName: "Gloss Thermal Lamination", supplier: "LamVendorOne", sizeLw: "14 x 22", calcMode: "sqin", qty: 5000, rate: 0.4, amount: 6160, prevRate: "" },
      { processName: "Die Cutting / Punching", supplier: "PunchVendorOne", sizeLw: "14 x 22", calcMode: "unit", qty: 5000, rate: 0.3, amount: 1500, prevRate: "" },
      { processName: "Freight", supplier: "FreightCarrierOne", sizeLw: "", calcMode: "fixed", qty: null, rate: 850, amount: 850, prevRate: "" },
      { processName: "Spot UV", supplier: "UVVendorOne", sizeLw: "14 x 22", calcMode: "unit", qty: 5000, rate: 0.25, amount: 1250, prevRate: "" },
    ],
    ...overrides,
  };
}

test("Dropdown suggestions have zero cross-contamination between fields and processes", () => {
  const jobs: JobOrder[] = [makeJob({})];
  const stock: StockEntry[] = [];
  const s = buildFormSuggestions(jobs, stock);

  // Strict per-field isolation
  assert.deepEqual(s.parties, ["Client Alpha"]);
  assert.deepEqual(s.jobNames, ["Box Alpha"]);
  assert.deepEqual(s.colors, ["4 Color CMYK"]);
  assert.deepEqual(s.specialColors, ["Pantone Red"]);
  assert.deepEqual(s.materials, ["SBS 350"]);
  assert.deepEqual(s.paperSuppliers, ["PaperVendorOne"]);
  assert.deepEqual(s.materialSizes, ["605 x 745"]);
  assert.deepEqual(s.jobSizes, ["14 x 22"]);
  assert.deepEqual(s.customProcesses, ["Spot UV"]);

  // Strict per-process supplier isolation
  assert.deepEqual(s.processSuppliersByName["ctp plate"], ["CTPVendorOne"]);
  assert.deepEqual(s.processSuppliersByName["offset printing"], ["OffsetPressOne"]);
  assert.deepEqual(s.processSuppliersByName["lamination"], ["LamVendorOne"]);
  assert.deepEqual(s.processSuppliersByName["die cutting / punching"], ["PunchVendorOne"]);
  assert.deepEqual(s.processSuppliersByName["freight"], ["FreightCarrierOne"]);
  assert.deepEqual(s.processSuppliersByName["spot uv"], ["UVVendorOne"]);

  // No leakage of paper supplier or other process suppliers into CTP Plate
  assert.equal(s.processSuppliersByName["ctp plate"].includes("PaperVendorOne"), false);
  assert.equal(s.processSuppliersByName["ctp plate"].includes("LamVendorOne"), false);
  assert.equal(s.processSuppliersByName["ctp plate"].includes("FreightCarrierOne"), false);

  // Deleting all jobs leaves every suggestion list completely empty (no hardcoded starters)
  const empty = buildFormSuggestions([], []);
  assert.deepEqual(empty.parties, []);
  assert.deepEqual(empty.colors, []);
  assert.deepEqual(empty.materials, []);
  assert.deepEqual(empty.materialSizes, []);
  assert.deepEqual(empty.jobSizes, []);
  assert.deepEqual(empty.customProcesses, []);
  assert.deepEqual(empty.processSuppliersByName, {});
});

test("Process calculations handle unit, sqin, per1000, and fixed Freight accurately", () => {
  assert.equal(
    calcProcessAmount({ processName: "Offset Printing", supplier: "", sizeLw: "", calcMode: "unit", qty: 4, rate: 1400, amount: 0, prevRate: "" }),
    5600
  );
  assert.equal(
    calcProcessAmount({ processName: "Matt Lamination", supplier: "", sizeLw: "12.50x21.75", calcMode: "sqin", qty: 9950, rate: 0.4, amount: 0, prevRate: "" }),
    10820.63
  );
  assert.equal(
    calcProcessAmount({ processName: "Folder Gluer / Side Pasting", supplier: "", sizeLw: "", calcMode: "per1000", qty: 9950, rate: 140, amount: 0, prevRate: "" }),
    1393
  );
  // Freight: fixed cost independent of qty (null, 0, or large qty)
  assert.equal(
    calcProcessAmount({ processName: "Freight", supplier: "", sizeLw: "", calcMode: "fixed", qty: null, rate: 1250.5, amount: 0, prevRate: "" }),
    1250.5
  );
  assert.equal(
    calcProcessAmount({ processName: "Freight", supplier: "", sizeLw: "", calcMode: "fixed", qty: 50000, rate: 1250.5, amount: 0, prevRate: "" }),
    1250.5
  );
});

test("Default processes include Freight as fixed cost and link 4 processes to Job Size", () => {
  assert.equal(DEFAULT_PROCESSES[0].sizeLw, "605 x 745");
  assert.equal(DEFAULT_PROCESSES[1].sizeLw, "605 x 745");
  for (const idx of JOB_SIZE_LINKED_INDICES) {
    assert.equal(DEFAULT_PROCESSES[idx].sizeLw, "");
  }
  const freight = DEFAULT_PROCESSES.find((p) => p.processName === "Freight");
  assert.ok(freight);
  assert.equal(freight.calcMode, "fixed");
});

test("Dimensions canonicalize uniformly and dates format as dd/mm/yyyy", () => {
  assert.equal(canonicalizeSizeStr("605x745"), "605 x 745");
  assert.equal(canonicalizeSizeStr("605 x 745"), "605 x 745");
  assert.equal(canonicalizeSizeStr("605 × 745"), "605 x 745");
  assert.equal(canonicalizeSizeStr("  22  x   28 "), "22 x 28");
  assert.equal(formatDisplayDate("2026-11-25"), "25/11/2026");
  assert.equal(formatDisplayDate("2026-04-01"), "01/04/2026");
});

test("orderProcessesFreightLast always keeps Freight as the final row", () => {
  const ordered = orderProcessesFreightLast([
    { processName: "CTP Plate", supplier: "", sizeLw: "605 x 745", calcMode: "unit", qty: null, rate: null, amount: 0, prevRate: "" },
    { processName: "Freight", supplier: "Maruti", sizeLw: "", calcMode: "fixed", qty: null, rate: 850, amount: 850, prevRate: "" },
    { processName: "Spot UV", supplier: "Shreeji", sizeLw: "14 x 22", calcMode: "unit", qty: 1000, rate: 0.25, amount: 250, prevRate: "" },
  ]);
  assert.deepEqual(
    ordered.map((p) => p.processName),
    ["CTP Plate", "Spot UV", "Freight"]
  );
});

test("Packets 2x3 breakdown parses, serializes, and calculates total with partial blanks", () => {
  const json = serializePackets([
    { pkg: "19", pc: "1000" },
    { pkg: "1", pc: "900" },
    { pkg: "", pc: "" },
  ]);
  const parsed = parsePackets(json);
  assert.equal(parsed[0].pkg, "19");
  assert.equal(parsed[0].pc, "1000");
  assert.equal(parsed[1].pkg, "1");
  assert.equal(parsed[1].pc, "900");
  assert.equal(parsed[2].pkg, "");
  assert.equal(parsed[2].pc, "");
  assert.equal(calcPacketsTotal(parsed), 19900);
  assert.equal(serializePackets([{ pkg: "", pc: "" }, { pkg: "", pc: "" }, { pkg: "", pc: "" }]), "");
});

test("Stock ledger closing balance math handles normal orders, shortages, and historical backfill orders", () => {
  // Normal order: Opening + Inward - Issued
  assert.equal(calcClosingStock(1500, 5000, 5000), 1500);
  assert.equal(calcClosingStock(1000, 2500, 3000), 500);
  // Shortage (negative closing balance)
  assert.equal(calcClosingStock(200, 0, 500), -300);
  // Historical backfill order: opening = 0, inward == issued -> nets to 0
  assert.equal(calcClosingStock(0, 4200, 4200), 0);
});

test("Job process total sums all process rows accurately", () => {
  const job = makeJob({});
  // 1400 + 5600 + 6160 + 1500 + 850 + 1250 = 16760
  assert.equal(jobProcessTotal(job), 16760);
  assert.equal(jobProcessTotal({ processes: [] }), 0);
});

test("Bill amounts and FY Bills summary accurately group Billed, Bill Pending, and On Hold", () => {
  const jBilled = makeJob({
    id: 1,
    reqQty: 20000,
    finalSupply: 19900,
    supplyRate: 5.5,
    billStatus: "Billed",
  });
  const jPending = makeJob({
    id: 2,
    reqQty: 10000,
    finalSupply: null, // falls back to reqQty
    supplyRate: 4.0,
    billStatus: "Bill Pending",
  });
  const jOnHold = makeJob({
    id: 3,
    reqQty: 5000,
    finalSupply: 4800,
    supplyRate: 3.25,
    billStatus: "On Hold",
  });

  assert.equal(calcBillAmount(jBilled), 109450);
  assert.equal(calcBillAmount(jPending), 40000);
  assert.equal(calcBillAmount(jOnHold), 15600);

  const summary = summarizeFyBills([jBilled, jPending, jOnHold]);
  assert.equal(summary.totalOrders, 3);
  assert.equal(summary.billedCount, 1);
  assert.equal(summary.billedValue, 109450);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.pendingValue, 40000);
  assert.equal(summary.onHoldCount, 1);
  assert.equal(summary.onHoldValue, 15600);
  assert.equal(summary.totalProcessCost, 16760 * 3);
});
