import { Printer, X } from "lucide-react";
import type { JobOrder } from "../types";
import {
  DEFAULT_PROCESSES,
  formatDisplayDate,
  isLaminationProcess,
  jobProcessTotal,
  LAMINATION_INDEX,
  splitDims,
} from "../lib/calc";

interface Props {
  job: JobOrder;
  onClose: () => void;
}

export function PrintJobOrderModal({ job, onClose }: Props) {
  const [matL, matW] = splitDims(job.materialSizeLw);
  const [jobL, jobW] = splitDims(job.jobSizeLw);
  const [corrL, corrW] = splitDims(job.corrugationSize);
  const totalProc = jobProcessTotal(job);

  return (
    <div className="print-only-container fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="print-only-container bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Toolbar (hidden during printing) */}
        <div className="no-print sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Printable Job Order Preview (A4)</h3>
            <p className="text-xs text-slate-500">
              Click Print to send directly to your office printer or choose &ldquo;Save as PDF&rdquo;.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save as PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <div className="p-6 bg-slate-100 print:p-0 print:bg-white">
          <div className="print-sheet">
            {/* Left-edge Center Punch Marker */}
            <div className="print-punch-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <circle cx="9" cy="9" r="3.2" stroke="#374151" strokeWidth="1" />
                <line x1="9" y1="1" x2="9" y2="17" stroke="#374151" strokeWidth="0.9" />
                <line x1="1" y1="9" x2="17" y2="9" stroke="#374151" strokeWidth="0.9" />
              </svg>
            </div>

            {/* Header Box */}
            <div
              className="print-box"
              style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ fontSize: "22px", fontWeight: 800, letterSpacing: "0.06em", color: "#374151" }}>
                  MASTER<span style={{ color: "#111827" }}>MIND</span>
                </div>
                <div
                  style={{
                    borderLeft: "1.5px solid #9ca3af",
                    paddingLeft: "10px",
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#6b7280",
                    lineHeight: 1.25,
                  }}
                >
                  OFFSET
                  <br />
                  PRINTING
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div
                  style={{
                    display: "inline-block",
                    background: "#1f2937",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    padding: "4px 12px",
                    borderRadius: "4px",
                  }}
                >
                  JOB ORDER
                </div>
                <div style={{ fontSize: "9px", fontWeight: 600, color: "#4b5563", letterSpacing: "0.06em", marginTop: "4px" }}>
                  COMMERCIAL PRINTING • BOXES • LABELS • CORRUGATION
                </div>
              </div>
            </div>

            {/* Top Metadata Grid (regular headings, bold values) */}
            <div className="print-box">
              <table>
                <tbody>
                  <tr>
                    <td style={{ borderRight: "1px solid #374151", borderBottom: "1px solid #374151", padding: "6px 10px", width: "33.3%" }}>
                      <span className="print-meta-label">JOB NO.:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>{job.jobNo}</span>
                    </td>
                    <td style={{ borderRight: "1px solid #374151", borderBottom: "1px solid #374151", padding: "6px 10px", width: "33.3%" }}>
                      <span className="print-meta-label">MONTH:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>{job.month}</span>
                    </td>
                    <td style={{ borderBottom: "1px solid #374151", padding: "6px 10px", width: "33.3%" }}>
                      <span className="print-meta-label">SERIAL NO.:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>{job.serialNo}</span>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ borderRight: "1px solid #374151", padding: "6px 10px" }}>
                      <span className="print-meta-label">PRO. CODE:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>{job.proCode}</span>
                      {job.batchNo && (
                        <span style={{ marginLeft: "10px", fontSize: "12px" }}>
                          <span className="print-meta-label">BATCH:</span>{" "}
                          <strong style={{ fontWeight: 700, color: "#111827" }}>{job.batchNo}</strong>
                        </span>
                      )}
                    </td>
                    <td style={{ borderRight: "1px solid #374151", padding: "6px 10px" }}>
                      <span className="print-meta-label">REQ. QTY.:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>
                        {Number(job.reqQty).toLocaleString("en-IN")}
                      </span>
                      {job.orderRate ? (
                        <span style={{ marginLeft: "10px", fontSize: "12px" }}>
                          <span className="print-meta-label">RATE:</span>{" "}
                          <strong style={{ fontWeight: 700, color: "#111827" }}>₹{Number(job.orderRate).toFixed(2)}</strong>
                        </span>
                      ) : null}
                    </td>
                    <td style={{ padding: "6px 10px" }}>
                      <span className="print-meta-label">DATE:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>
                        {formatDisplayDate(job.orderDate)}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Client, Job & Material Specs Box */}
            <div className="print-box" style={{ padding: "10px 12px", fontSize: "11px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "8px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                  <span className="print-label" style={{ whiteSpace: "nowrap" }}>PARTY NAME:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>{job.partyName}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                  <span className="print-label" style={{ whiteSpace: "nowrap" }}>JOB NAME:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>{job.jobName}</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1.3fr 0.7fr 1fr", gap: "10px", marginBottom: "8px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                  <span className="print-label">COLOR:</span>
                  <div className="print-val" style={{ flex: 1 }}>{job.colorSpec}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                  <span className="print-label">SP. COL.:</span>
                  <div className="print-val" style={{ flex: 1 }}>{job.spColor ? "Yes" : ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                  <span className="print-label">SP. COL. NAME:</span>
                  <div className="print-val" style={{ flex: 1 }}>{job.spColor}</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1.3fr 0.7fr 0.7fr 0.9fr 1fr", gap: "8px", marginBottom: "8px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">MATERIAL:</span>
                  <div className="print-val" style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {job.materialName}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">KG/GSM:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.gsm}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">RATE:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{Number(job.paperRate || 0).toFixed(2)}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">PREV.:</span>
                  <div className="print-val" style={{ flex: 1, fontSize: "10px", color: "#4b5563" }}>{job.prevPaperRate}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">SUPPLIER:</span>
                  <div className="print-val" style={{ flex: 1 }}>{job.paperSupplier}</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 0.7fr 1fr 1fr 0.7fr 0.9fr", gap: "8px", marginBottom: "10px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">SHEET:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.sheets}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">PART:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.part}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">PRINT QTY:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.printQty}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">COUNTER:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.printQty}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">UPS:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.ups}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">FINAL CNT:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>
                    {job.finalCnt != null ? job.finalCnt : ""}
                  </div>
                </div>
              </div>

              {/* 4 Size Boxes */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr 0.6fr", gap: "8px" }}>
                <div style={{ border: "1px solid #9ca3af", padding: "5px 8px" }}>
                  <div className="print-label" style={{ fontSize: "9px", marginBottom: "3px" }}>MATERIAL SIZE (L × W)</div>
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "12px" }}>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{matL}</span>
                    <span>×</span>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{matW}</span>
                  </div>
                </div>
                <div style={{ border: "1px solid #9ca3af", padding: "5px 8px" }}>
                  <div className="print-label" style={{ fontSize: "9px", marginBottom: "3px" }}>JOB SIZE (L × W)</div>
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "12px" }}>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{jobL}</span>
                    <span>×</span>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{jobW}</span>
                  </div>
                </div>
                <div style={{ border: "1px solid #9ca3af", padding: "5px 8px" }}>
                  <div className="print-label" style={{ fontSize: "9px", marginBottom: "3px" }}>CORRUGATION SIZE (L × W)</div>
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "12px" }}>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{corrL || "\u00A0"}</span>
                    <span>×</span>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{corrW || "\u00A0"}</span>
                  </div>
                </div>
                <div style={{ border: "1px solid #9ca3af", padding: "5px 8px" }}>
                  <div className="print-label" style={{ fontSize: "9px", marginBottom: "3px" }}>GSM</div>
                  <div style={{ borderBottom: "1px solid #6b7280", minHeight: "18px", textAlign: "center", fontWeight: 600 }}>
                    {job.corrugationGsm}
                  </div>
                </div>
              </div>
            </div>

            {/* Remarks */}
            <div className="print-box" style={{ padding: "7px 12px" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">REMARKS / NOTE:</span>
                <div className="print-val" style={{ flex: 1 }}>{job.remarks}</div>
              </div>
            </div>

            <div className="print-box" style={{ padding: "7px 12px", display: "grid", gridTemplateColumns: "1.1fr 1.1fr 1fr 0.9fr", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">JOB STATUS:</span>
                <div className="print-val" style={{ flex: 1, fontWeight: 600 }}>{job.jobStatus}</div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">BILL STATUS:</span>
                <div className="print-val" style={{ flex: 1, fontWeight: 600 }}>{job.billStatus}</div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">BILL NO.:</span>
                <div className="print-val" style={{ flex: 1 }}>{job.billNo}</div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">DATE:</span>
                <div className="print-val" style={{ flex: 1 }}>{formatDisplayDate(job.billDate)}</div>
              </div>
            </div>

            {/* Production Process & Outsource Rate Ledger */}
            <div className="print-box">
              <div
                style={{
                  background: "#f3f4f6",
                  borderBottom: "1.5px solid #1f2937",
                  padding: "5px 10px",
                  fontSize: "10px",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                  color: "#1f2937",
                }}
              >
                PRODUCTION PROCESS &amp; OUTSOURCE RATE LEDGER
              </div>
              <table>
                <thead>
                  <tr style={{ background: "#fafafa" }}>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "left", fontSize: "10px", width: "24%" }}>PROCESS</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "left", fontSize: "10px", width: "19%" }}>SUPPLIER</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "center", fontSize: "10px", width: "13%" }}>SIZE</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "10px", width: "9%" }}>QTY.</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "10px", width: "9%" }}>RATE</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "10px", width: "12%" }}>AMOUNT</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "10px", width: "14%" }}>PREV. RATE &amp; DATE</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const lamMatch =
                      job.processes.find(
                        (p) =>
                          isLaminationProcess(p.processName) &&
                          ((p.amount || 0) > 0 || p.supplier.trim() !== "" || p.qty != null || p.rate != null)
                      ) ?? job.processes.find((p) => isLaminationProcess(p.processName));

                    const rows = [
                      ...DEFAULT_PROCESSES.map((def, idx) => {
                        if (idx === LAMINATION_INDEX) {
                          return {
                            key: "lamination-slot",
                            processName: lamMatch?.processName || "Lamination",
                            supplier: lamMatch?.supplier ?? "",
                            sizeLw: lamMatch?.sizeLw ?? "",
                            qty: lamMatch?.qty ?? null,
                            rate: lamMatch?.rate ?? null,
                            amount: lamMatch?.amount ?? 0,
                            prevRate: lamMatch?.prevRate ?? "",
                          };
                        }
                        const match = job.processes.find((p) => p.processName === def.processName);
                        return {
                          key: def.processName,
                          processName: def.processName,
                          supplier: match?.supplier ?? "",
                          sizeLw: match?.sizeLw ?? "",
                          qty: match?.qty ?? null,
                          rate: match?.rate ?? null,
                          amount: match?.amount ?? 0,
                          prevRate: match?.prevRate ?? "",
                        };
                      }),
                      ...job.processes
                        .filter(
                          (p) =>
                            p.processName.trim() !== "" &&
                            !isLaminationProcess(p.processName) &&
                            !DEFAULT_PROCESSES.some((d) => d.processName === p.processName)
                        )
                        .map((p, idx) => ({
                          key: `custom-${idx}-${p.processName}`,
                          processName: p.processName,
                          supplier: p.supplier ?? "",
                          sizeLw: p.sizeLw ?? "",
                          qty: p.qty ?? null,
                          rate: p.rate ?? null,
                          amount: p.amount ?? 0,
                          prevRate: p.prevRate ?? "",
                        })),
                    ];

                    return rows.map((row) => (
                      <tr key={row.key}>
                        <td style={{ border: "1px solid #374151", padding: "5px 7px", fontWeight: 600, fontSize: "11px" }}>
                          {row.processName}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "11px" }}>
                          {row.supplier}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "11px", textAlign: "center", fontFamily: "monospace" }}>
                          {row.sizeLw}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "11px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                          {row.qty ?? ""}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "11px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                          {row.rate != null ? Number(row.rate).toFixed(2) : ""}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "11px", textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                          {row.amount ? Number(row.amount).toFixed(2) : ""}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "10px", textAlign: "right", color: "#4b5563" }}>
                          {row.prevRate}
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={5} style={{ border: "1px solid #374151", padding: "6px 10px", textAlign: "right", fontSize: "11px", fontWeight: 800 }}>
                      TOTAL PROCESS AMOUNT:
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "6px 7px", textAlign: "right", fontSize: "12px", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                      {totalProc.toFixed(2)}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "6px 7px" }} />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Final Supply Bar */}
            <div className="print-box" style={{ padding: "8px 12px", display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr", gap: "14px" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">FINAL SUPPLY:</span>
                <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>{job.finalSupply ?? ""}</div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">SUPPLY RATE:</span>
                <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>{Number(job.supplyRate || 0).toFixed(2)}</div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label">PREV. RATE &amp; DT:</span>
                <div className="print-val" style={{ flex: 1, fontSize: "11px", color: "#4b5563" }}>{job.prevSupplyRate}</div>
              </div>
            </div>

            {/* Material & Stock Ledger (Particulars) */}
            <div className="print-box">
              <div
                style={{
                  background: "#f3f4f6",
                  borderBottom: "1.5px solid #1f2937",
                  padding: "5px 10px",
                  fontSize: "10px",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                  color: "#1f2937",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>MATERIAL &amp; STOCK LEDGER (PARTICULARS)</span>
                {job.stockPrintingPlace && <span style={{ fontWeight: 600 }}>PRESS: {job.stockPrintingPlace}</span>}
              </div>
              <table>
                <thead>
                  <tr style={{ background: "#fafafa" }}>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "left", fontSize: "10px", width: "24%" }}>PARTICULARS</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "10px", width: "13%" }}>SHEETS</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "left", fontSize: "10px", width: "27%" }}>MATERIAL / TYPE</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "center", fontSize: "10px", width: "12%" }}>SIZE</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "10px", width: "10%" }}>GSM/KG</th>
                    <th style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "center", fontSize: "10px", width: "14%" }}>DATE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", fontWeight: 600, fontSize: "11px" }}>Opening Stock</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "right", fontSize: "11px", fontVariantNumeric: "tabular-nums" }}>
                      {job.stockOpening ? job.stockOpening : ""}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", fontSize: "11px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "center", fontSize: "11px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "right", fontSize: "11px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "center", fontSize: "10px", color: "#6b7280" }}></td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", fontWeight: 600, fontSize: "11px" }}>Purchase / Inward</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "right", fontSize: "11px", fontVariantNumeric: "tabular-nums" }}>
                      {job.stockInward ? job.stockInward : ""}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", fontSize: "11px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "center", fontSize: "11px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "right", fontSize: "11px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "center", fontSize: "11px" }}>{formatDisplayDate(job.stockInwardDate || "")}</td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", fontWeight: 600, fontSize: "11px" }}>Issued to Machine</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "right", fontSize: "11px", fontVariantNumeric: "tabular-nums" }}>
                      {job.sheets ? job.sheets : ""}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", fontSize: "11px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "center", fontSize: "11px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "right", fontSize: "11px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "4px 7px", textAlign: "center", fontSize: "11px" }}>{formatDisplayDate(job.stockIssuedDate || job.orderDate)}</td>
                  </tr>
                  <tr style={{ background: "#fafafa", fontWeight: 700 }}>
                    <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "11px" }}>Closing Stock</td>
                    <td style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "11px", fontVariantNumeric: "tabular-nums" }}>
                      {(job.stockOpening || 0) + (job.stockInward || 0) - (job.sheets || 0)}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "5px 7px", fontSize: "11px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "center", fontSize: "11px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "right", fontSize: "11px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "5px 7px", textAlign: "center", fontSize: "11px" }}></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Signatory Footer */}
            <div style={{ marginTop: "52px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "24px", textAlign: "center" }}>
              <div style={{ borderTop: "1px solid #374151", paddingTop: "5px", fontSize: "10px", fontWeight: 700, color: "#4b5563" }}>
                PREPARED BY (JOB CLERK)
              </div>
              <div style={{ borderTop: "1px solid #374151", paddingTop: "5px", fontSize: "10px", fontWeight: 700, color: "#4b5563" }}>
                PRODUCTION IN-CHARGE
              </div>
              <div style={{ borderTop: "1px solid #374151", paddingTop: "5px", fontSize: "10px", fontWeight: 700, color: "#4b5563" }}>
                AUTHORIZED SIGNATORY
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
