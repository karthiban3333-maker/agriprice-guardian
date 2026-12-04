import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Save, Sprout } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOffline } from "../../context/OfflineContext";
import { usePreferences } from "../../context/PreferencesContext";
import { getT } from "../../utils/i18n";
import { DISTRICT_COORDS, getErrorMessage } from "../../utils/format";
import { Card } from "../../components/UI";

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const { isOnline } = useOffline();
  const { darkMode, setDarkMode, reduceEffects, setReduceEffects } = usePreferences();
  const t = getT(user?.preferred_language);

  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    phone: user?.phone || "",
    district: user?.district || "Coimbatore",
    village: user?.village || "",
    preferred_language: user?.preferred_language || "en",
    latitude: user?.latitude || 11.0168,
    longitude: user?.longitude || 76.9558,
  });
  const [saving, setSaving] = useState(false);

  const handleDistrictChange = (d) => {
    const coords = DISTRICT_COORDS[d];
    setForm((f) => ({
      ...f,
      district: d,
      latitude: coords ? coords.lat : f.latitude,
      longitude: coords ? coords.lng : f.longitude,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        full_name: form.full_name,
        phone: form.phone,
        district: form.district,
        village: form.village,
        preferred_language: form.preferred_language,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      });
      showToast("Profile & language settings updated.");
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">{t.profileSettings}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Update your farm location, contact details, and preferred display language (English / தமிழ்).
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
              <select
                value={form.district}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {Object.keys(DISTRICT_COORDS).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Village / Town</label>
              <input
                type="text"
                value={form.village}
                onChange={(e) => setForm({ ...form, village: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
              <select
                value={form.preferred_language}
                onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
              <input
                type="number"
                step="0.0001"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
              <input
                type="number"
                step="0.0001"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/farmer/crops"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#238653] hover:underline"
            >
              <Sprout className="w-4 h-4" /> Manage Selected Crops
            </Link>
            <button
              type="submit"
              disabled={saving || !isOnline}
              title={!isOnline ? "Saving profile is disabled while offline" : t.saveProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#238653] text-white text-sm font-semibold hover:bg-[#174D35] disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {isOnline ? t.saveProfile : "Offline (Read-Only)"}
            </button>
          </div>
        </form>
      </Card>

      <Card className="p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-300">Display Preferences</h3>
        <label className="flex items-center justify-between gap-4 cursor-pointer text-sm">
          <span>{t.darkMode}</span>
          <input
            type="checkbox"
            checked={darkMode}
            onChange={(e) => setDarkMode(e.target.checked)}
            className="w-4 h-4 accent-[#238653]"
          />
        </label>
        <label className="flex items-center justify-between gap-4 cursor-pointer text-sm">
          <span>{t.reduceEffects} (Disable animations)</span>
          <input
            type="checkbox"
            checked={reduceEffects}
            onChange={(e) => setReduceEffects(e.target.checked)}
            className="w-4 h-4 accent-[#238653]"
          />
        </label>
      </Card>
    </div>
  );
}
