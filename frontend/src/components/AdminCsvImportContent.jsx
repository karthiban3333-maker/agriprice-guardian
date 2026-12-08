import React, { useEffect, useState } from "react";
import { Upload, FileSpreadsheet, RefreshCw } from "lucide-react";
import api from "../services/api";
import { useToast } from "../context/ToastContext";
import { formatDate, getErrorMessage } from "../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "./UI";

export default function AdminCsvImportContent({ onImported }) {
  const { showToast } = useToast();
  const [file, setFile] = useState(null);
  const [source, setSource] = useState("Admin CSV Import (Pilot)");
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [imports, setImports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncResult, setSyncResult] = useState(null);

  const loadImports = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/imports");
      setImports(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImports();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      showToast("Please select a .csv file first.", "error");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("source", source);
      const res = await api.post("/api/admin/prices/import", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSummary(res.data);
      showToast(`CSV processed: ${res.data.records_imported} imported, ${res.data.records_rejected} rejected.`);
      setFile(null);
      await loadImports();
      onImported?.();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setUploading(false);
    }
  };

  const handleAgmarknetSync = async () => {
    setSyncing(true);
    try {
      const res = await api.post("/api/admin/prices/sync-agmarknet");
      setSyncResult(res.data);
      showToast(res.data.message || "AGMARKNET sync completed.", "info");
      await loadImports();
      onImported?.();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Uses Pandas validation, commodity/mandi normalization, duplicate prevention, and outlier verification flagging.
        </p>
        <button
          type="button"
          disabled={syncing}
          onClick={handleAgmarknetSync}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc] disabled:opacity-60 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} /> Sync data.gov.in AGMARKNET
        </button>
      </div>

      {syncResult && (
        <Card className="p-4 bg-amber-50 border-amber-200 text-xs text-amber-900">
          <strong>AGMARKNET API Status ({syncResult.status}):</strong>{" "}
          {syncResult.message || `${syncResult.records_imported} records imported.`}
        </Card>
      )}

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] mb-2 flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4" /> Upload Market Price CSV
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Required columns: <code>crop, mandi, min_price, max_price, modal_price, price_date</code> (optional:{" "}
          <code>variety, district, state, arrival_quantity, source</code>). Max size 5 MB.
        </p>

        <form onSubmit={handleUpload} className="grid sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">CSV File (.csv)</label>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-[#E8F3EA] file:text-[#174D35] file:font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Source Label</label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={uploading}
            className="py-2.5 px-4 rounded-xl bg-[#238653] text-white text-sm font-semibold hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" /> {uploading ? "Processing CSV..." : "Import CSV"}
          </button>
        </form>
      </Card>

      {summary && (
        <Card className="p-5 border-[#238653]/30">
          <h3 className="text-sm font-bold text-[#174D35] mb-3">Latest Import Summary ({summary.file_name})</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F6F8F5]">
              <span className="text-slate-500 block">Total Rows</span>
              <span className="text-lg font-bold">{summary.total_rows}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#E8F3EA]">
              <span className="text-[#174D35] block">Successfully Imported</span>
              <span className="text-lg font-bold text-[#174D35]">{summary.records_imported}</span>
            </div>
            <div className="p-3 rounded-xl bg-red-50">
              <span className="text-red-700 block">Rejected</span>
              <span className="text-lg font-bold text-red-700">{summary.records_rejected}</span>
            </div>
            <div className="p-3 rounded-xl bg-amber-50">
              <span className="text-amber-800 block">Duplicate Records</span>
              <span className="text-lg font-bold text-amber-800">{summary.duplicate_records}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-100">
              <span className="text-slate-700 block">Verification Required</span>
              <span className="text-lg font-bold">{summary.verification_required}</span>
            </div>
          </div>

          {summary.rejected_details?.length > 0 && (
            <div className="mt-4 p-3 rounded-xl bg-red-50/70 text-xs text-red-800 space-y-1">
              <p className="font-bold">Rejected Row Details:</p>
              {summary.rejected_details.map((r, i) => (
                <p key={i}>
                  Row {r.row}: {r.reason}
                </p>
              ))}
            </div>
          )}
        </Card>
      )}

      {loading ? (
        <SkeletonDashboard />
      ) : error ? (
        <ErrorState message={error} onRetry={loadImports} />
      ) : (
        <Card className="p-5">
          <h3 className="text-sm font-bold text-[#174D35] mb-3">Import Audit History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F5] text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2">File Name</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Imported</th>
                  <th className="px-3 py-2">Rejected</th>
                  <th className="px-3 py-2">Duplicates</th>
                  <th className="px-3 py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {imports.map((imp) => (
                  <tr key={imp.id}>
                    <td className="px-3 py-2 font-semibold">{imp.file_name}</td>
                    <td className="px-3 py-2 text-slate-500">{imp.source}</td>
                    <td className="px-3 py-2">{imp.total_rows}</td>
                    <td className="px-3 py-2 font-bold text-[#238653]">{imp.records_imported}</td>
                    <td className="px-3 py-2 text-red-600">{imp.records_rejected}</td>
                    <td className="px-3 py-2 text-amber-700">{imp.duplicate_records}</td>
                    <td className="px-3 py-2 text-slate-500">{formatDate(imp.imported_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
