import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Upload, AlertTriangle } from "lucide-react";
import pkg from "../package.json";
import type { JobOrder } from "./types";
import { api } from "./lib/api";
import { JobHistoryView } from "./components/JobHistoryView";
import { NewJobForm, type FormMode, type NewJobFormHandle } from "./components/NewJobForm";
import { FyBillsView } from "./components/FyBillsView";
import { StockLedgerView } from "./components/StockLedgerView";
import { JobDetailModal } from "./components/JobDetailModal";
import { PrintJobOrderModal } from "./components/PrintJobOrderModal";

type Tab = "history" | "stock-ledger" | "fy-bills" | "new-job";

export default function App() {
  const [tab, setTab] = useState<Tab>("history");
  const [formMode, setFormMode] = useState<FormMode>("new");
  const [refreshTick, setRefreshTick] = useState(0);
  const [jobs, setJobs] = useState<JobOrder[]>([]);
  const [clients, setClients] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState("ALL");
  const [billStatusFilter, setBillStatusFilter] = useState("ALL");

  const [selectedJob, setSelectedJob] = useState<JobOrder | null>(null);
  const [printJob, setPrintJob] = useState<JobOrder | null>(null);
  const [cloneSource, setCloneSource] = useState<JobOrder | null>(null);
  const [editingJob, setEditingJob] = useState<JobOrder | null>(null);
  const [pendingDelete, setPendingDelete] = useState<JobOrder[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const newJobFormRef = useRef<NewJobFormHandle | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  };

  async function navigateTab(nextTab: Tab, nextMode?: FormMode) {
    if (tab === "new-job" && newJobFormRef.current) {
      const res = await newJobFormRef.current.autoSaveIfDirty();
      if (res.saved) {
        await refreshData();
        setRefreshTick((t) => t + 1);
        showToast(
          res.isEdit
            ? `Auto-saved changes to Order Sr. #${res.serialNo}`
            : `Auto-saved draft Order Sr. #${res.serialNo}`
        );
      }
    }
    setCloneSource(null);
    setEditingJob(null);
    if (nextMode) setFormMode(nextMode);
    setTab(nextTab);
  }

  async function handleExportBackup() {
    const allJobs = await api.exportBackup();
    const payload = {
      app: "Mastermind Job Order Manager",
      exportedAt: new Date().toISOString(),
      count: allJobs.length,
      jobs: allJobs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mastermind-job-orders-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Backup downloaded (${allJobs.length} job orders)`);
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: JobOrder[] = Array.isArray(parsed) ? parsed : parsed?.jobs;
      if (!Array.isArray(list)) {
        showToast("Invalid backup file format");
        return;
      }
      const res = await api.importBackup(list);
      await refreshData();
      showToast(`Restored ${res.imported} order(s) (${res.skipped} skipped as duplicates)`);
    } catch {
      showToast("Could not read backup file — please select a valid JSON backup");
    }
  }

  const refreshData = useCallback(async () => {
    const [jobList, clientList] = await Promise.all([
      api.listJobs(search, jobStatusFilter, billStatusFilter),
      api.listClients(),
    ]);
    setJobs(jobList);
    setClients(clientList);
  }, [search, jobStatusFilter, billStatusFilter]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  function handleClone(job: JobOrder) {
    setSelectedJob(null);
    setEditingJob(null);
    setFormMode("new");
    setCloneSource(job);
    setTab("new-job");
    showToast(`Repeating Job #${job.jobNo} with new Serial No. & previous rates pre-filled`);
  }

  function handleEdit(job: JobOrder) {
    setSelectedJob(null);
    setCloneSource(null);
    setFormMode("new");
    setEditingJob(job);
    setTab("new-job");
  }

  async function handleUpdateStatus(
    id: number,
    jobStatus: string,
    billStatus: string,
    billNo: string,
    billDate: string,
    remarks: string,
    challanNo: string,
    challanDate: string
  ) {
    await api.updateJobStatus(id, jobStatus, billStatus, billNo, billDate, remarks, challanNo, challanDate);
    await refreshData();
    setRefreshTick((t) => t + 1);
    setSelectedJob((prev) =>
      prev && prev.id === id
        ? { ...prev, jobStatus, billStatus, billNo, billDate, remarks, challanNo, challanDate }
        : prev
    );
    showToast("Saved status & remarks");
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || pendingDelete.length === 0) return;
    const ids = pendingDelete.map((j) => j.id).filter((id): id is number => id != null);
    if (ids.length === 0) return;

    setDeleting(true);
    try {
      const count = await api.deleteJobs(ids);
      setSelectedJob((prev) => (prev && prev.id != null && ids.includes(prev.id) ? null : prev));
      setPendingDelete(null);
      await refreshData();
      setRefreshTick((t) => t + 1);
      showToast(`Deleted ${count} job ${count === 1 ? "order" : "orders"}`);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 print:min-h-0 print:bg-white">
      {/* Top Navigation */}
      <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1E2733] flex items-center justify-center font-bold text-sm tracking-tight">
              <span className="text-[#A6B0BD]">M</span>
              <span className="text-white">M</span>
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900">
                Job Order Manager{" "}
                <span className="text-xs font-mono font-semibold text-slate-500">v{pkg.version}</span>
              </h1>
              <p className="text-xs text-slate-500">Mastermind Offset Printing</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => navigateTab("history")}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "history"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Job History &amp; Search
              </button>
              <button
                onClick={() => navigateTab("stock-ledger")}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "stock-ledger"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Stock Ledger
              </button>
              <button
                onClick={() => navigateTab("fy-bills")}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "fy-bills"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                FY Bills
              </button>
              <button
                onClick={() => navigateTab("new-job", "new")}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "new-job" && formMode === "new" && !editingJob
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                + Add New Job
              </button>
              <button
                onClick={() => navigateTab("new-job", "backfill")}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "new-job" && formMode === "backfill" && !editingJob
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Digitize Past Job
              </button>
            </nav>

            <div className="flex items-center gap-1.5 pl-1 border-l border-slate-200">
              <button
                onClick={handleExportBackup}
                title="Download a JSON backup of all job orders"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Backup
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                title="Restore or merge orders from a JSON backup file"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Restore
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print max-w-7xl mx-auto px-6 py-6">
        {tab === "history" ? (
          <JobHistoryView
            jobs={jobs}
            clients={clients}
            search={search}
            jobStatusFilter={jobStatusFilter}
            billStatusFilter={billStatusFilter}
            onSearchChange={setSearch}
            onJobStatusFilterChange={setJobStatusFilter}
            onBillStatusFilterChange={setBillStatusFilter}
            onViewJob={setSelectedJob}
            onEditJob={handleEdit}
            onPrintJob={setPrintJob}
            onCloneJob={handleClone}
            onRequestDelete={setPendingDelete}
          />
        ) : tab === "stock-ledger" ? (
          <StockLedgerView
            refreshTrigger={refreshTick}
            onNotify={showToast}
            onOpenJob={async (jobId) => {
              const found = await api.getJob(jobId);
              if (found) setSelectedJob(found);
              else showToast("Could not find that job order");
            }}
          />
        ) : tab === "fy-bills" ? (
          <FyBillsView
            onViewJob={setSelectedJob}
            onPrintJob={setPrintJob}
            refreshTrigger={refreshTick}
          />
        ) : (
          <NewJobForm
            ref={newJobFormRef}
            mode={formMode}
            clients={clients}
            initialClone={cloneSource}
            editingJob={editingJob}
            onSaved={async (serialNo, jobNo, isEdit) => {
              setCloneSource(null);
              setEditingJob(null);
              setTab("history");
              await refreshData();
              setRefreshTick((t) => t + 1);
              showToast(
                isEdit
                  ? `Updated Order Sr. #${serialNo} (Job #${jobNo})`
                  : `Saved Order Sr. #${serialNo} (Job #${jobNo}) & updated stock ledger`
              );
            }}
            onCancel={() => {
              setCloneSource(null);
              setEditingJob(null);
              setTab("history");
            }}
          />
        )}
      </main>

      {/* Job Detail Modal */}
      {selectedJob && (
        <JobDetailModal
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
          onEdit={handleEdit}
          onPrint={(j) => {
            setSelectedJob(null);
            setPrintJob(j);
          }}
          onClone={handleClone}
          onUpdateStatus={handleUpdateStatus}
          onDelete={async () => setPendingDelete([selectedJob])}
        />
      )}

      {/* A4 Print Preview Modal */}
      {printJob && (
        <PrintJobOrderModal job={printJob} onClose={() => setPrintJob(null)} />
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && pendingDelete.length > 0 && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {pendingDelete.length === 1
                    ? `Delete Order Sr. #${pendingDelete[0].serialNo}?`
                    : `Delete ${pendingDelete.length} Job Orders?`}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {pendingDelete.length === 1
                    ? `This will permanently remove Job #${pendingDelete[0].jobNo} (${pendingDelete[0].partyName} — ${pendingDelete[0].jobName}) and its process ledger.`
                    : `This will permanently remove ${pendingDelete.length} selected job orders and their process ledgers. This action cannot be undone.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Deleting..." : pendingDelete.length === 1 ? "Delete Order" : `Delete ${pendingDelete.length} Orders`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
