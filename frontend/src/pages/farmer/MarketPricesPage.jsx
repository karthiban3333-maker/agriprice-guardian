import React, { useEffect, useState } from "react";
import { Search, ArrowUpDown } from "lucide-react";
import api from "../../services/api";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState, DataSourceBanner } from "../../components/UI";
import FairPriceMeter from "../../components/FairPriceMeter";

export default function MarketPricesPage() {
  const [prices, setPrices] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [cropId, setCropId] = useState("");
  const [district, setDistrict] = useState("");
  const [mandiId, setMandiId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [sortOrder, setSortOrder] = useState("desc");

  useEffect(() => {
    Promise.all([api.get("/api/crops"), api.get("/api/mandis")]).then(([cRes, mRes]) => {
      setCrops(cRes.data);
      setMandis(mRes.data);
    });
  }, []);

  const fetchPrices = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/prices/latest", {
        params: {
          search: search || undefined,
          crop_id: cropId || undefined,
          district: district || undefined,
          mandi_id: mandiId || undefined,
          from_date: fromDate || undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          limit: 120,
        },
      });
      setPrices(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrices();
  }, [cropId, district, mandiId, fromDate, sortBy, sortOrder]);

  const districts = [...new Set(mandis.map((m) => m.district))];

  const badgeForCategory = (cat) => {
    if (cat === "official") return "bg-[#E8F3EA] text-[#174D35]";
    if (cat === "recent") return "bg-emerald-50 text-emerald-700";
    if (cat === "historical") return "bg-slate-100 text-slate-600";
    return "bg-amber-50 text-amber-800";
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">Market Prices (Normalized to INR / Quintal)</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Verified wholesale prices distinguishing official, recent, historical, and demonstration data.
        </p>
      </div>

      <DataSourceBanner />

      <Card className="p-4 space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchPrices()}
              placeholder="Search crop, mandi, variety..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <select
            value={cropId}
            onChange={(e) => setCropId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">All Crops</option>
            {crops.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            value={mandiId}
            onChange={(e) => setMandiId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">All Mandis</option>
            {mandis.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => {
                setSortBy("date");
                setSortOrder(sortOrder === "desc" ? "asc" : "desc");
              }}
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1 font-medium ${
                sortBy === "date" ? "bg-[#E8F3EA] border-[#238653] text-[#174D35]" : "border-slate-200"
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" /> Sort by Date ({sortBy === "date" ? sortOrder : "desc"})
            </button>
            <button
              onClick={() => {
                setSortBy("price");
                setSortOrder(sortOrder === "desc" ? "asc" : "desc");
              }}
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1 font-medium ${
                sortBy === "price" ? "bg-[#E8F3EA] border-[#238653] text-[#174D35]" : "border-slate-200"
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" /> Sort by Modal Price ({sortBy === "price" ? sortOrder : "desc"})
            </button>
          </div>
          <button
            onClick={fetchPrices}
            className="px-4 py-1.5 rounded-lg bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35]"
          >
            Apply Search
          </button>
        </div>
      </Card>

      {cropId && <FairPriceMeter cropId={cropId} mandiId={mandiId} />}

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchPrices} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F6F8F5] text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Crop / Variety</th>
                  <th className="px-4 py-3 font-semibold">Mandi / District</th>
                  <th className="px-4 py-3 font-semibold">Min / Max (₹/qtl)</th>
                  <th className="px-4 py-3 font-semibold">Modal Price</th>
                  <th className="px-4 py-3 font-semibold">Arrivals (qtl)</th>
                  <th className="px-4 py-3 font-semibold">Price Date</th>
                  <th className="px-4 py-3 font-semibold">Source &amp; Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prices.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F6F8F5]/60">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1D2B24]">{p.crop_name}</p>
                      <p className="text-xs text-slate-500">{p.variety}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#1D2B24]">{p.mandi_name}</p>
                      <p className="text-xs text-slate-500">{p.district}, {p.state}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatINR(p.min_price)} – {formatINR(p.max_price)}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#174D35] text-base">
                      {formatINR(p.modal_price)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {p.arrival_quantity !== null ? p.arrival_quantity : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{formatDate(p.price_date)}</p>
                      <p className="text-[10px] text-slate-400">Fetched {formatDate(p.fetched_at)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${badgeForCategory(p.data_category)}`}>
                        {p.data_category} • {p.verification_status}
                      </span>
                      <p className="text-[11px] text-slate-500 mt-1">{p.source}</p>
                    </td>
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
