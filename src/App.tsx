import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import type { JobOrder } from "./types";
import { api } from "./lib/api";
import { JobHistoryView } from "./components/JobHistoryView";
import { NewJobForm, type FormMode } from "./components/NewJobForm";
import { FyBillsView } from "./components/FyBillsView";
import { JobDetailModal } from "./components/JobDetailModal";
import { PrintJobOrderModal } from "./components/PrintJobOrderModal";

type Tab = "history" | "fy-bills" | "new-job";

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
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  };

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
    setFormMode("new");
    setCloneSource(job);
    setTab("new-job");
    showToast(`Repeating Job #${job.jobNo} with new Serial No. & previous rates pre-filled`);
  }

  async function handleUpdateStatus(
    id: number,
    jobStatus: string,
    billStatus: string,
    billNo: string,
    billDate: string
  ) {
    await api.updateJobStatus(id, jobStatus, billStatus, billNo, billDate);
    await refreshData();
    setRefreshTick((t) => t + 1);
    setSelectedJob((prev) =>
      prev && prev.id === id ? { ...prev, jobStatus, billStatus, billNo, billDate } : prev
    );
    showToast("Updated job & billing status");
  }

  async function handleDelete(id: number) {
    await api.deleteJob(id);
    setSelectedJob(null);
    await refreshData();
    setRefreshTick((t) => t + 1);
    showToast("Deleted job order");
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1E2733] flex items-center justify-center font-bold text-sm tracking-tight">
              <span className="text-[#A6B0BD]">M</span>
              <span className="text-white">M</span>
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900">Job Order Manager</h1>
              <p className="text-xs text-slate-500">Mastermind Offset Printing</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => {
                  setCloneSource(null);
                  setTab("history");
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "history"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Job History &amp; Search
              </button>
              <button
                onClick={() => {
                  setCloneSource(null);
                  setTab("fy-bills");
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "fy-bills"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                FY Bills
              </button>
              <button
                onClick={() => {
                  setCloneSource(null);
                  setFormMode("new");
                  setTab("new-job");
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "new-job" && formMode === "new"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                + Add New Job
              </button>
              <button
                onClick={() => {
                  setCloneSource(null);
                  setFormMode("backfill");
                  setTab("new-job");
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  tab === "new-job" && formMode === "backfill"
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
            onNewJob={() => {
              setCloneSource(null);
              setFormMode("new");
              setTab("new-job");
            }}
            onBackfillJob={() => {
              setCloneSource(null);
              setFormMode("backfill");
              setTab("new-job");
            }}
            onViewJob={setSelectedJob}
            onPrintJob={setPrintJob}
            onCloneJob={handleClone}
          />
        ) : tab === "fy-bills" ? (
          <FyBillsView
            onViewJob={setSelectedJob}
            onPrintJob={setPrintJob}
            refreshTrigger={refreshTick}
          />
        ) : (
          <NewJobForm
            mode={formMode}
            clients={clients}
            initialClone={cloneSource}
            onModeChange={(nextMode) => {
              setCloneSource(null);
              setFormMode(nextMode);
            }}
            onSaved={async (serialNo, jobNo) => {
              setCloneSource(null);
              setTab("history");
              await refreshData();
              showToast(`Saved Order Sr. #${serialNo} (Job #${jobNo})`);
            }}
            onCancel={() => {
              setCloneSource(null);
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
          onPrint={(j) => {
            setSelectedJob(null);
            setPrintJob(j);
          }}
          onClone={handleClone}
          onUpdateStatus={handleUpdateStatus}
          onDelete={handleDelete}
        />
      )}

      {/* A4 Print Preview Modal */}
      {printJob && (
        <PrintJobOrderModal job={printJob} onClose={() => setPrintJob(null)} />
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
