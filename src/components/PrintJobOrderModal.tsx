import { useEffect } from "react";
import { Printer, X } from "lucide-react";
import pkg from "../../package.json";
import type { JobOrder } from "../types";
import { api } from "../lib/api";
import {
  calcPacketsTotal,
  DEFAULT_PROCESSES,
  formatDisplayDate,
  isFreightProcess,
  isLaminationProcess,
  jobProcessTotal,
  LAMINATION_INDEX,
  parsePackets,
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
  const weightUnit = job.gsmUnit === "KG" ? "KG" : "GSM";
  const packetSlots = parsePackets(job.packetsJson);
  const packetTotal = calcPacketsTotal(packetSlots);
  const pdfTitle = job.serialNo?.trim() || "JobOrder";
  const defaultAppTitle = `Job Order Manager v${pkg.version} — Mastermind Offset Printing`;

  useEffect(() => {
    const prevDocTitle = document.title;
    document.title = pdfTitle;
    return () => {
      document.title = prevDocTitle;
      api.setWindowTitle(defaultAppTitle).catch(() => {});
    };
  }, [pdfTitle, defaultAppTitle]);

  return (
    <div className="print-only-container fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="print-only-container bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Toolbar (hidden during printing) */}
        <div className="no-print sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Printable Job Order Preview (A4)</h3>
            <p className="text-xs text-slate-500">
              Click Print to send directly to your office printer or choose &ldquo;Save as PDF&rdquo; (defaults to{" "}
              <span className="font-mono font-semibold text-slate-700">{pdfTitle}.pdf</span>).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                document.title = pdfTitle;
                api.printWindow(pdfTitle).catch(() => window.print());
              }}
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

            {/* 1. Borderless Top Header (Red Serial No. right before JOB ORDER) */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "0 2px",
                marginBottom: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                <div style={{ fontSize: "21px", fontWeight: 800, letterSpacing: "0.06em", color: "#374151", lineHeight: 1 }}>
                  MASTER<span style={{ color: "#111827" }}>MIND</span>
                </div>
                <div
                  style={{
                    borderLeft: "1.5px solid #9ca3af",
                    paddingLeft: "9px",
                    fontSize: "9.5px",
                    fontWeight: 700,
                    color: "#6b7280",
                    lineHeight: 1.15,
                  }}
                >
                  OFFSET
                  <br />
                  PRINTING
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-meta-label" style={{ fontSize: "10px", fontWeight: 600, color: "#374151" }}>
                    SERIAL NO.:
                  </span>
                  <span style={{ fontWeight: 800, fontSize: "15px", color: "#dc2626", fontFamily: "monospace" }}>
                    {job.serialNo}
                  </span>
                </div>
                <div
                  className="print-job-order-badge"
                  style={{
                    backgroundColor: "#1f2937",
                    color: "#ffffff",
                    border: "1.5px solid #1f2937",
                    fontSize: "17px",
                    fontWeight: 800,
                    letterSpacing: "0.09em",
                    padding: "5px 16px",
                    borderRadius: "4px",
                    lineHeight: 1.1,
                    WebkitPrintColorAdjust: "exact",
                    printColorAdjust: "exact",
                  }}
                >
                  JOB ORDER
                </div>
              </div>
            </div>

            {/* 2. Top Metadata Grid (6 Cells: Row 1 = Job No, Month, Date | Row 2 = Pro Code, Rate, Req Qty) */}
            <div className="print-box">
              <table>
                <tbody>
                  <tr>
                    <td style={{ borderRight: "1px solid #374151", borderBottom: "1px solid #374151", padding: "6px 10px", width: "34%" }}>
                      <span className="print-meta-label">JOB NO.:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>{job.jobNo}</span>
                    </td>
                    <td style={{ borderRight: "1px solid #374151", borderBottom: "1px solid #374151", padding: "6px 10px", width: "33%" }}>
                      <span className="print-meta-label">MONTH:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>{job.month}</span>
                    </td>
                    <td style={{ borderBottom: "1px solid #374151", padding: "6px 10px", width: "33%" }}>
                      <span className="print-meta-label">DATE:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>
                        {formatDisplayDate(job.orderDate)}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ borderRight: "1px solid #374151", padding: "6px 10px" }}>
                      <span className="print-meta-label">PRO. CODE:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>{job.proCode}</span>
                    </td>
                    <td style={{ borderRight: "1px solid #374151", padding: "6px 10px" }}>
                      <span className="print-meta-label">RATE:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>
                        {job.orderRate ? `₹${Number(job.orderRate).toFixed(2)}` : ""}
                      </span>
                    </td>
                    <td style={{ padding: "6px 10px" }}>
                      <span className="print-meta-label">REQ. QTY.:</span>
                      <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "6px", color: "#111827" }}>
                        {Number(job.reqQty).toLocaleString("en-IN")}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 3. Client, Job & Material Specs Box */}
            <div className="print-box" style={{ padding: "9px 11px", fontSize: "11px" }}>
              {/* Row 1: Party Name & Job Name */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "8.5px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">PARTY NAME:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>{job.partyName}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">JOB NAME:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>{job.jobName}</div>
                </div>
              </div>

              {/* Row 2: Color, Sp. Col., Wide Supplier */}
              <div style={{ display: "grid", gridTemplateColumns: "0.72fr 0.78fr 1.5fr", gap: "8px", marginBottom: "8.5px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">COLOR:</span>
                  <div className="print-val" style={{ flex: 1, whiteSpace: "nowrap" }}>{job.colorSpec}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">SP. COL.:</span>
                  <div className="print-val" style={{ flex: 1, whiteSpace: "nowrap" }}>{job.spColor}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">SUPPLIER:</span>
                  <div
                    className="print-val"
                    style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                  >
                    {job.paperSupplier}
                  </div>
                </div>
              </div>

              {/* Row 3: Material, GSM/KG, Rate, Prev */}
              <div style={{ display: "grid", gridTemplateColumns: "1.6fr 0.65fr 0.65fr 1.1fr", gap: "8px", marginBottom: "8.5px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">MATERIAL:</span>
                  <div className="print-val" style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {job.materialName}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">{weightUnit}:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center", whiteSpace: "nowrap" }}>
                    {job.gsm ? `${job.gsm} ${weightUnit}` : ""}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">RATE:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>
                    {job.paperRate ? Number(job.paperRate).toFixed(2) : ""}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">PREV.:</span>
                  <div className="print-val" style={{ flex: 1, fontSize: "10.5px", color: "#4b5563" }}>{job.prevPaperRate}</div>
                </div>
              </div>

              {/* Row 4: Sheet, Part, Print Qty, Counter, UPS, Final Cnt */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 0.65fr 1fr 1fr 0.65fr 1fr", gap: "8px", marginBottom: "9px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">SHEET:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.sheets || ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">PART:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.part || ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">PRINT QTY:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.printQty || ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">COUNTER:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.printQty || ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">UPS:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center" }}>{job.ups || ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span className="print-label">FINAL CNT:</span>
                  <div className="print-val" style={{ flex: 1, textAlign: "center", fontWeight: 600 }}>
                    {job.finalCnt != null ? job.finalCnt : ""}
                  </div>
                </div>
              </div>

              {/* Row 5: 3 Centered Size Boxes */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.35fr", gap: "8px" }}>
                <div style={{ border: "1px solid #9ca3af", padding: "4px 6px" }}>
                  <div className="print-label" style={{ fontSize: "8.5px", textAlign: "center", marginBottom: "2px" }}>
                    MATERIAL SIZE (L × W)
                  </div>
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "11.5px", fontFamily: "monospace" }}>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{matL || "\u00A0"}</span>
                    <span>×</span>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{matW || "\u00A0"}</span>
                  </div>
                </div>

                <div style={{ border: "1px solid #9ca3af", padding: "4px 6px" }}>
                  <div className="print-label" style={{ fontSize: "8.5px", textAlign: "center", marginBottom: "2px" }}>
                    JOB SIZE (L × W)
                  </div>
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "11.5px", fontFamily: "monospace" }}>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{jobL || "\u00A0"}</span>
                    <span>×</span>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "34px", textAlign: "center" }}>{jobW || "\u00A0"}</span>
                  </div>
                </div>

                <div style={{ border: "1px solid #9ca3af", padding: "4px 6px" }}>
                  <div className="print-label" style={{ fontSize: "8.5px", textAlign: "center", marginBottom: "2px" }}>
                    CORRUGATION (L × W &amp; GSM)
                  </div>
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "11.5px", fontFamily: "monospace" }}>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "30px", textAlign: "center" }}>{corrL || "\u00A0"}</span>
                    <span>×</span>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "30px", textAlign: "center" }}>{corrW || "\u00A0"}</span>
                    <span style={{ color: "#6b7280", fontFamily: "sans-serif", fontSize: "9px", fontWeight: 700, marginLeft: "4px" }}>GSM:</span>
                    <span style={{ borderBottom: "1px solid #6b7280", minWidth: "28px", textAlign: "center" }}>{job.corrugationGsm || "\u00A0"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Remarks Bar (Red Label & Red Text, NO Underline) */}
            <div className="print-box" style={{ padding: "6px 10px" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span className="print-label" style={{ color: "#dc2626" }}>REMARKS:</span>
                <div style={{ flex: 1, fontSize: "11.5px", color: "#dc2626", fontWeight: 600, lineHeight: 1.35, minHeight: "16px" }}>
                  {job.remarks}
                </div>
              </div>
            </div>

            {/* 5. Production Process & Outsource Rate Ledger (Freight Always Last) */}
            <div className="print-box">
              <div
                style={{
                  background: "#f3f4f6",
                  borderBottom: "1.4px solid #1f2937",
                  padding: "5px 8px",
                  fontSize: "9.5px",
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
                    <th style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "left", fontSize: "9.5px", width: "21%" }}>PROCESS</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "left", fontSize: "9.5px", width: "22%" }}>SUPPLIER</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "center", fontSize: "9.5px", width: "13%" }}>SIZE</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "right", fontSize: "9.5px", width: "7.5%" }}>QTY.</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "right", fontSize: "9.5px", width: "8%" }}>RATE</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "right", fontSize: "9.5px", width: "10.5%" }}>AMOUNT</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "right", fontSize: "9.5px", width: "18%" }}>PREV. RATE &amp; DATE</th>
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

                    const stdRows = DEFAULT_PROCESSES.map((def, idx) => {
                      if (idx === LAMINATION_INDEX) {
                        return {
                          key: "lamination-slot",
                          processName: lamMatch?.processName || "Lamination",
                          supplier: lamMatch?.supplier ?? "",
                          sizeLw: lamMatch?.sizeLw ?? "",
                          calcMode: lamMatch?.calcMode ?? def.calcMode,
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
                        calcMode: match?.calcMode ?? def.calcMode,
                        qty: match?.qty ?? null,
                        rate: match?.rate ?? null,
                        amount: match?.amount ?? 0,
                        prevRate: match?.prevRate ?? "",
                      };
                    });

                    const customRows = job.processes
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
                        calcMode: p.calcMode ?? "unit",
                        qty: p.qty ?? null,
                        rate: p.rate ?? null,
                        amount: p.amount ?? 0,
                        prevRate: p.prevRate ?? "",
                      }));

                    const nonFreight = [
                      ...stdRows.filter((r) => !isFreightProcess(r.processName)),
                      ...customRows.filter((r) => !isFreightProcess(r.processName)),
                    ];
                    const freightRows = stdRows.filter((r) => isFreightProcess(r.processName));
                    const rows = [...nonFreight, ...freightRows];

                    return rows.map((row) => (
                      <tr key={row.key}>
                        <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontWeight: 600, fontSize: "10.5px" }}>
                          {row.processName}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontSize: "10.5px" }}>
                          {row.supplier}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5.5px 4px", fontSize: "10px", textAlign: "center", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                          {row.sizeLw}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5.5px 5px", fontSize: "10.5px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                          {row.calcMode === "fixed" ? "—" : (row.qty ?? "")}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5.5px 5px", fontSize: "10.5px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                          {row.rate != null ? Number(row.rate).toFixed(2) : ""}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5.5px 5px", fontSize: "10.5px", textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                          {row.amount ? Number(row.amount).toFixed(2) : ""}
                        </td>
                        <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontSize: "9.5px", textAlign: "right", color: "#4b5563", whiteSpace: "nowrap" }}>
                          {row.prevRate}
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
                <tfoot>
                  <tr style={{ background: "#fafafa" }}>
                    <td colSpan={5} style={{ border: "1px solid #374151", padding: "6px 8px", textAlign: "right", fontSize: "10.5px", fontWeight: 800 }}>
                      TOTAL PROCESS AMOUNT:
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "6px 5px", textAlign: "right", fontSize: "11.5px", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                      {totalProc.toFixed(2)}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "6px 6px" }} />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* 6. Merged Final Supply + Challan + Packets + Bill + Status Box */}
            <div className="print-box" style={{ padding: "8px 10px" }}>
              {/* Row 1: Final Supply, Supply Rate, Prev Rate */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr", gap: "12px", marginBottom: "7px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">FINAL SUPPLY:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>{job.finalSupply ?? ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">SUPPLY RATE:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 700 }}>
                    {job.supplyRate ? `₹${Number(job.supplyRate).toFixed(2)}` : ""}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">PREV. RATE &amp; DT:</span>
                  <div className="print-val" style={{ flex: 1, fontSize: "10.5px", color: "#4b5563" }}>{job.prevSupplyRate}</div>
                </div>
              </div>

              {/* Row 2: Challan No., Challan Date, Job Status */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr", gap: "12px", marginBottom: "7px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">CHALLAN NO.:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 600, whiteSpace: "nowrap" }}>{job.challanNo || ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">CHALLAN DATE:</span>
                  <div className="print-val" style={{ flex: 1, whiteSpace: "nowrap" }}>{formatDisplayDate(job.challanDate || "")}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">JOB STATUS:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 600 }}>{job.jobStatus}</div>
                </div>
              </div>

              {/* Row 3: Packets 2 x 3 Breakdown */}
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginBottom: "7px", fontSize: "10px" }}>
                <span className="print-label">PACKETS:</span>
                <div style={{ flex: 1, display: "flex", alignItems: "baseline", gap: "3px", flexWrap: "wrap" }}>
                  {packetSlots.map((slot, idx) => (
                    <span key={idx} style={{ display: "inline-flex", alignItems: "baseline", gap: "3px" }}>
                      {idx > 0 && <span style={{ fontWeight: 700, color: "#374151", margin: "0 2px" }}>+</span>}
                      <span className="print-pkt-blank">{slot.pkg || "\u00A0"}</span>
                      <span style={{ fontSize: "9px", color: "#4b5563" }}>pkg ×</span>
                      <span className="print-pkt-blank">{slot.pc || "\u00A0"}</span>
                      <span style={{ fontSize: "9px", color: "#4b5563" }}>pc</span>
                    </span>
                  ))}
                  <span style={{ fontWeight: 700, color: "#111827", margin: "0 3px" }}>=</span>
                  <span className="print-pkt-blank" style={{ minWidth: "46px", fontSize: "11px" }}>
                    {packetTotal > 0 ? packetTotal.toLocaleString("en-IN") : "\u00A0"}
                  </span>
                </div>
              </div>

              {/* Row 4: Bill No., Bill Date, Bill Status */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">BILL NO.:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 600, whiteSpace: "nowrap" }}>{job.billNo}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">BILL DATE:</span>
                  <div className="print-val" style={{ flex: 1, whiteSpace: "nowrap" }}>{formatDisplayDate(job.billDate)}</div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "5px" }}>
                  <span className="print-label">BILL STATUS:</span>
                  <div className="print-val" style={{ flex: 1, fontWeight: 600 }}>{job.billStatus}</div>
                </div>
              </div>
            </div>

            {/* 7. Material & Stock Ledger (Particulars) */}
            <div className="print-box">
              <div
                style={{
                  background: "#f3f4f6",
                  borderBottom: "1.4px solid #1f2937",
                  padding: "5px 8px",
                  fontSize: "9.5px",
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
                    <th style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "left", fontSize: "9.5px", width: "22%" }}>PARTICULARS</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "right", fontSize: "9.5px", width: "12%" }}>SHEETS</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "left", fontSize: "9.5px", width: "30%" }}>MATERIAL / TYPE</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "center", fontSize: "9.5px", width: "12%" }}>SIZE</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "right", fontSize: "9.5px", width: "10%" }}>{weightUnit}</th>
                    <th style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "center", fontSize: "9.5px", width: "14%" }}>DATE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontWeight: 600, fontSize: "10.5px" }}>Opening Stock</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "right", fontSize: "10.5px", fontVariantNumeric: "tabular-nums" }}>
                      {job.stockOpening ? job.stockOpening : ""}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontSize: "10.5px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "center", fontSize: "10px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "right", fontSize: "10.5px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "center", fontSize: "10px", color: "#6b7280" }}></td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontWeight: 600, fontSize: "10.5px" }}>Purchase / Inward</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "right", fontSize: "10.5px", fontVariantNumeric: "tabular-nums" }}>
                      {job.stockInward ? job.stockInward : ""}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontSize: "10.5px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "center", fontSize: "10px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "right", fontSize: "10.5px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "center", fontSize: "10.5px" }}>{formatDisplayDate(job.stockInwardDate || "")}</td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontWeight: 600, fontSize: "10.5px" }}>Issued to Machine</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "right", fontSize: "10.5px", fontVariantNumeric: "tabular-nums" }}>
                      {job.sheets ? job.sheets : ""}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", fontSize: "10.5px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "center", fontSize: "10px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 5px", textAlign: "right", fontSize: "10.5px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "5.5px 6px", textAlign: "center", fontSize: "10.5px" }}>{formatDisplayDate(job.stockIssuedDate || job.orderDate)}</td>
                  </tr>
                  <tr style={{ background: "#fafafa", fontWeight: 700 }}>
                    <td style={{ border: "1px solid #374151", padding: "6px 6px", fontSize: "10.5px" }}>Closing Stock</td>
                    <td style={{ border: "1px solid #374151", padding: "6px 6px", textAlign: "right", fontSize: "10.5px", fontVariantNumeric: "tabular-nums" }}>
                      {(job.stockOpening || 0) + (job.stockInward || 0) - (job.sheets || 0)}
                    </td>
                    <td style={{ border: "1px solid #374151", padding: "6px 6px", fontSize: "10.5px" }}>{job.materialName}</td>
                    <td style={{ border: "1px solid #374151", padding: "6px 5px", textAlign: "center", fontSize: "10px", fontFamily: "monospace" }}>{job.materialSizeLw}</td>
                    <td style={{ border: "1px solid #374151", padding: "6px 5px", textAlign: "right", fontSize: "10.5px" }}>{job.gsm || ""}</td>
                    <td style={{ border: "1px solid #374151", padding: "6px 6px", textAlign: "center", fontSize: "10.5px" }}></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 8. Signatory Footer */}
            <div style={{ marginTop: "50px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "28px", textAlign: "center" }}>
              <div style={{ borderTop: "1px solid #374151", paddingTop: "4px", fontSize: "9.5px", fontWeight: 700, color: "#4b5563" }}>
                PREPARED BY (JOB CLERK)
              </div>
              <div style={{ borderTop: "1px solid #374151", paddingTop: "4px", fontSize: "9.5px", fontWeight: 700, color: "#4b5563" }}>
                PRODUCTION IN-CHARGE
              </div>
              <div style={{ borderTop: "1px solid #374151", paddingTop: "4px", fontSize: "9.5px", fontWeight: 700, color: "#4b5563" }}>
                AUTHORIZED SIGNATORY
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
