import { useCallback, useEffect, useState } from "react";
import { Plus, Search, Layers, Trash2, X, Pencil } from "lucide-react";
import type { StockBucket, StockEntry } from "../types";
import { api } from "../lib/api";
import { formatDisplayDate } from "../lib/calc";
import { DimInput } from "./DimInput";

interface Props {
  refreshTrigger: number;
  onNotify: (msg: string) => void;
  onOpenJob: (jobId: number) => void;
}

export function StockLedgerView({ refreshTrigger, onNotify, onOpenJob }: Props) {
  const [allBuckets, setAllBuckets] = useState<StockBucket[]>([]);
  const [filteredBuckets, setFilteredBuckets] = useState<StockBucket[]>([]);
  const [pressFilter, setPressFilter] = useState("ALL");
  const [sizeFilter, setSizeFilter] = useState("ALL");
  const [gsmFilter, setGsmFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string>("");

  // Add / Edit Stock Entry modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<StockEntry | null>(null);
  const [mType, setMType] = useState<"Purchase / Inward" | "Opening Stock" | "Issued to Machine">("Purchase / Inward");
  const [mPress, setMPress] = useState("");
  const [mMaterial, setMMaterial] = useState("");
  const [mSize, setMSize] = useState("605 x 745");
  const [mGsm, setMGsm] = useState(350);
  const [mSheets, setMSheets] = useState(5000);
  const [mDate, setMDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mRef, setMRef] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const [all, filtered] = await Promise.all([
      api.listStockBuckets("ALL", "ALL", null, ""),
      api.listStockBuckets(
        pressFilter,
        sizeFilter,
        gsmFilter === "ALL" ? null : Number(gsmFilter),
        search
      ),
    ]);
    setAllBuckets(all);
    setFilteredBuckets(filtered);
    setSelectedKey((prev) => {
      if (filtered.some((b) => b.key === prev)) return prev;
      return filtered[0]?.key ?? "";
    });
  }, [pressFilter, sizeFilter, gsmFilter, search, refreshTrigger]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const presses = [...new Set(allBuckets.map((b) => b.printingPlace))].sort();
  const sizes = [...new Set(allBuckets.map((b) => b.sizeLw))].sort();
  const gsms = [...new Set(allBuckets.map((b) => b.gsm))].sort((a, b) => b - a);
  const materials = [...new Set(allBuckets.map((b) => b.materialName))].sort();

  const totalClosing = filteredBuckets.reduce((s, b) => s + b.closing, 0);
  const lowCount = filteredBuckets.filter((b) => b.closing <= 1000).length;
  const activePressCount = new Set(filteredBuckets.map((b) => b.printingPlace)).size;
  const selectedBucket = filteredBuckets.find((b) => b.key === selectedKey) ?? null;

  function openModal(prefill?: StockBucket | null) {
    setEditingEntry(null);
    if (prefill) {
      setMPress(prefill.printingPlace);
      setMMaterial(prefill.materialName);
      setMSize(prefill.sizeLw);
      setMGsm(prefill.gsm);
    } else {
      setMPress("");
      setMMaterial("");
      setMSize("605 x 745");
      setMGsm(0);
    }
    setMType("Purchase / Inward");
    setMSheets(0);
    setMDate(new Date().toISOString().slice(0, 10));
    setMRef("");
    setModalOpen(true);
  }

  function openEditModal(entry: StockEntry) {
    setEditingEntry(entry);
    const t =
      entry.entryType === "Opening Stock" || entry.entryType === "Issued to Machine"
        ? entry.entryType
        : "Purchase / Inward";
    setMType(t);
    setMPress(entry.printingPlace);
    setMMaterial(entry.materialName);
    setMSize(entry.sizeLw);
    setMGsm(entry.gsm);
    setMSheets(t === "Issued to Machine" ? entry.sheetsOut : entry.sheetsIn);
    setMDate(entry.entryDate);
    setMRef(entry.referenceNote);
    setModalOpen(true);
  }

  async function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!mPress.trim() || !mMaterial.trim() || !mSize.trim() || mSheets <= 0) return;
    setSaving(true);
    try {
      const isIssued = mType === "Issued to Machine";
      const payload: StockEntry = {
        id: editingEntry?.id,
        jobOrderId: editingEntry?.jobOrderId ?? null,
        printingPlace: mPress.trim(),
        materialName: mMaterial.trim(),
        sizeLw: mSize.trim(),
        gsm: Number(mGsm) || 0,
        entryType: mType,
        sheetsIn: isIssued ? 0 : Number(mSheets) || 0,
        sheetsOut: isIssued ? Number(mSheets) || 0 : 0,
        entryDate: mDate,
        referenceNote: mRef.trim() || (mType === "Opening Stock" ? "Opening balance" : isIssued ? "Issued to machine" : "Direct Purchase"),
      };
      if (editingEntry?.id != null) {
        await api.updateStockEntry(payload);
        onNotify(`Updated stock entry at ${mPress.trim()}`);
      } else {
        await api.addStockEntry(payload);
        onNotify(`Added ${isIssued ? "-" : "+"}${Number(mSheets).toLocaleString("en-IN")} sheets at ${mPress.trim()}`);
      }
      setModalOpen(false);
      setEditingEntry(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteManualEntry(id: number) {
    await api.deleteStockEntry(id);
    await loadData();
    onNotify("Deleted manual stock entry");
  }

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Total Closing Stock</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-emerald-600">
            {totalClosing.toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">sheets across filtered rows</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Offsite Printing Places</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-slate-900">{activePressCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">active stock locations</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Size × GSM Buckets</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-indigo-600">{filteredBuckets.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">distinct paper specs</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500">Low / Zero Stock</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-rose-600">{lowCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">≤ 1,000 sheets remaining</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">Offsite Printing Place</label>
            <select
              value={pressFilter}
              onChange={(e) => setPressFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Printing Places ({presses.length})</option>
              {presses.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="w-40">
            <label className="block text-xs font-medium text-slate-600 mb-1">Sheet Size (L × W)</label>
            <select
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Sizes</option>
              {sizes.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="w-36">
            <label className="block text-xs font-medium text-slate-600 mb-1">GSM / KG</label>
            <select
              value={gsmFilter}
              onChange={(e) => setGsmFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All GSM</option>
              {gsms.map((g) => (
                <option key={g} value={String(g)}>{g} GSM</option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">Search Material / Press</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g. SBS, Cyber XL, Uline..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <button
            onClick={() => openModal(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Purchase / Stock
          </button>
        </div>

        {/* Quick Press Pills */}
        {presses.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs text-slate-500 mr-1">Quick jump by press:</span>
            <button
              onClick={() => setPressFilter("ALL")}
              className={`px-2.5 py-1 rounded-full text-[11px] border transition cursor-pointer ${
                pressFilter === "ALL"
                  ? "bg-indigo-50 border-indigo-300 text-indigo-700 font-medium"
                  : "border-slate-200 text-slate-600 hover:border-slate-400"
              }`}
            >
              All
            </button>
            {presses.map((p) => (
              <button
                key={p}
                onClick={() => setPressFilter(p)}
                className={`px-2.5 py-1 rounded-full text-[11px] border transition cursor-pointer ${
                  pressFilter === p
                    ? "bg-indigo-50 border-indigo-300 text-indigo-700 font-medium"
                    : "border-slate-200 text-slate-600 hover:border-slate-400"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stock Balance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <Layers className="w-4 h-4 text-indigo-600" />
            Paper Stock Balances by Offsite Printing Place, Size &amp; GSM
          </div>
          <span className="text-[11px] text-slate-400">Click any row to inspect its chronological ledger</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-2.5 px-4 font-semibold">Offsite Printing Place</th>
                <th className="py-2.5 px-4 font-semibold">Material</th>
                <th className="py-2.5 px-4 font-semibold">Size (L × W)</th>
                <th className="py-2.5 px-4 font-semibold text-right">GSM/KG</th>
                <th className="py-2.5 px-4 font-semibold text-right">Opening</th>
                <th className="py-2.5 px-4 font-semibold text-right">Purchase / Inward</th>
                <th className="py-2.5 px-4 font-semibold text-right">Issued to Machine</th>
                <th className="py-2.5 px-4 font-semibold text-right">Closing Stock</th>
                <th className="py-2.5 px-4 font-semibold">Last Used In Job</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBuckets.map((b) => {
                const isSel = b.key === selectedKey;
                const lu = b.lastUsedJob;
                return (
                  <tr
                    key={b.key}
                    onClick={() => setSelectedKey(b.key)}
                    className={`cursor-pointer transition ${
                      isSel ? "bg-indigo-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900">{b.printingPlace}</td>
                    <td className="py-3 px-4 text-slate-700">{b.materialName}</td>
                    <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">{b.sizeLw}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">{b.gsm}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-500">
                      {b.opening.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-emerald-600 font-medium">
                      +{b.inward.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-rose-600 font-medium">
                      -{b.issued.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {b.closing.toLocaleString("en-IN")}
                      {b.closing <= 1000 && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Low
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                      {lu ? (
                        <button
                          type="button"
                          onClick={() => onOpenJob(lu.jobId)}
                          className="text-left group inline-flex flex-col gap-0.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:border-indigo-400 transition cursor-pointer"
                        >
                          <span className="font-semibold text-indigo-600 group-hover:underline font-mono">
                            Sr. #{lu.serialNo} • Job #{lu.jobNo}
                          </span>
                          <span className="text-[11px] text-slate-600">
                            {lu.partyName} — {lu.jobName}
                          </span>
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {lu.sheetsUsed.toLocaleString("en-IN")} sheets on {formatDisplayDate(lu.usedDate)}
                          </span>
                        </button>
                      ) : (
                        <span className="text-slate-400 italic">Not used yet</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredBuckets.length === 0 && (
          <div className="py-12 text-center text-xs text-slate-500">
            No stock entries found. Save a Job Order with an Offset Printing supplier or click &ldquo;+ Add Purchase / Stock&rdquo;.
          </div>
        )}
      </div>

      {/* Selected Bucket Running Passbook */}
      {selectedBucket && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Passbook Ledger — {selectedBucket.printingPlace} • {selectedBucket.materialName} ({selectedBucket.sizeLw}, {selectedBucket.gsm} GSM)
              </h3>
              <p className="text-[11px] text-slate-500">
                Chronological stock movements &amp; running balance
              </p>
            </div>
            <button
              onClick={() => openModal(selectedBucket)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Record Inward Here
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-4 font-semibold">Date</th>
                  <th className="py-2.5 px-4 font-semibold">Particulars</th>
                  <th className="py-2.5 px-4 font-semibold">Reference (Job / Supplier)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Inward (+)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Issued (-)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Running Balance</th>
                  <th className="py-2.5 px-3 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(() => {
                  let running = 0;
                  return selectedBucket.entries.map((e, i) => {
                    running += (e.sheetsIn || 0) - (e.sheetsOut || 0);
                    return (
                      <tr key={e.id ?? i}>
                        <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap text-slate-600">
                          {formatDisplayDate(e.entryDate)}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800">{e.entryType}</td>
                        <td className="py-2.5 px-4 text-slate-500">{e.referenceNote || "—"}</td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-emerald-600 font-medium">
                          {e.sheetsIn ? `+${e.sheetsIn.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-rose-600 font-medium">
                          {e.sheetsOut ? `-${e.sheetsOut.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums font-bold text-slate-900">
                          {running.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {e.id != null && (
                              <button
                                onClick={() => openEditModal(e)}
                                title="Edit stock entry"
                                className="p-1 rounded text-slate-400 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {e.jobOrderId == null && e.id != null && (
                              <button
                                onClick={() => handleDeleteManualEntry(e.id!)}
                                title="Delete manual entry"
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Purchase / Opening Stock Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEntry}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingEntry ? "Edit Stock Entry" : "Add Stock Entry"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Entry Type</label>
                <select
                  value={mType}
                  onChange={(e) =>
                    setMType(e.target.value as "Purchase / Inward" | "Opening Stock" | "Issued to Machine")
                  }
                  className="w-full px-2.5 py-2 rounded-md border border-slate-300 bg-white"
                >
                  <option value="Purchase / Inward">Purchase / Inward (+)</option>
                  <option value="Opening Stock">Opening Stock (+)</option>
                  <option value="Issued to Machine">Issued to Machine (-)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Offsite Printing Place *</label>
                <input
                  required
                  list="stock-press-list"
                  value={mPress}
                  onChange={(e) => setMPress(e.target.value)}
                  placeholder="e.g. Uline Multi print"
                  className="w-full px-2.5 py-2 rounded-md border border-slate-300"
                />
                <datalist id="stock-press-list">
                  {presses.map((p) => <option key={p} value={p} />)}
                </datalist>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Material *</label>
                <input
                  required
                  list="stock-mat-list"
                  value={mMaterial}
                  onChange={(e) => setMMaterial(e.target.value)}
                  placeholder="e.g. SBS (Solid Bleached Sulfate)"
                  className="w-full px-2.5 py-2 rounded-md border border-slate-300"
                />
                <datalist id="stock-mat-list">
                  {materials.map((m) => <option key={m} value={m} />)}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 mb-1">Sheet Size (L × W) *</label>
                  <DimInput required value={mSize} onChange={setMSize} />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">GSM / KG *</label>
                  <input
                    required
                    type="number"
                    value={mGsm || ""}
                    onChange={(e) => setMGsm(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 rounded-md border border-slate-300 tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 mb-1">Sheets *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={mSheets || ""}
                    onChange={(e) => setMSheets(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 rounded-md border border-slate-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Date *</label>
                  <input
                    required
                    type="date"
                    value={mDate}
                    onChange={(e) => setMDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-md border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Supplier / Challan Reference</label>
                <input
                  value={mRef}
                  onChange={(e) => setMRef(e.target.value)}
                  placeholder="e.g. JK@Yashvi Challan #412"
                  className="w-full px-2.5 py-2 rounded-md border border-slate-300"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Saving..." : "Save Stock Entry"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
