import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Save, Sprout } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOffline } from "../../context/OfflineContext";
import { usePreferences } from "../../context/PreferencesContext";
import { DISTRICT_COORDS, getErrorMessage } from "../../utils/format";
import { localizeDistrict } from "../../utils/i18n";
import { Card } from "../../components/UI";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";
import GuestSignInPrompt from "../../components/GuestSignInPrompt";
import LanguageToggleButton from "../../components/LanguageToggleButton";

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const { isOnline } = useOffline();
  const { language, setLanguage, darkMode, setDarkMode, reduceEffects, setReduceEffects, t } =
    usePreferences();

  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    phone: user?.phone || "",
    district: user?.district || "Coimbatore",
    village: user?.village || "",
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
        preferred_language: language,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      });
      showToast(t("profileUpdatedToast"));
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <FarmerSubpageHeader
        title={t("profileSettings")}
        subtitle={t("profileSubtitle")}
        rightSlot={<LanguageToggleButton />}
      />

      {!user ? (
        <GuestSignInPrompt />
      ) : (
        <Card className="p-5 sm:p-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t("fullNameLabel")}
                </label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t("mobileLabel")}
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t("districtLabel")}
                </label>
                <select
                  value={form.district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
                >
                  {Object.keys(DISTRICT_COORDS).map((d) => (
                    <option key={d} value={d}>
                      {localizeDistrict(d, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t("villageLabel")}
                </label>
                <input
                  type="text"
                  value={form.village}
                  onChange={(e) => setForm({ ...form, village: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t("languageLabel")}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setLanguage("ta", { explicit: true })}
                  className={`min-h-[48px] rounded-xl font-bold text-sm border ${language === "ta"
                    ? "bg-[#174D35] text-white border-[#174D35]"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                    }`}
                >
                  {t("langTamilLabel")}
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("en", { explicit: true })}
                  className={`min-h-[48px] rounded-xl font-bold text-sm border ${language === "en"
                    ? "bg-[#174D35] text-white border-[#174D35]"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                    }`}
                >
                  {t("langEnglishLabel")}
                </button>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/farmer/crops"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#238653] hover:underline"
              >
                <Sprout className="w-4 h-4" /> {t("myCrops")}
              </Link>
              <button
                type="submit"
                disabled={saving || !isOnline}
                className="min-h-[52px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#238653] text-white text-sm font-extrabold hover:bg-[#174D35] disabled:opacity-50"
              >
                <Save className="w-4 h-4" /> {t("saveProfile")}
              </button>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-5 sm:p-6 space-y-4">
        <label className="flex items-center justify-between gap-4 cursor-pointer text-sm font-semibold">
          <span>{t("darkMode")}</span>
          <input
            type="checkbox"
            checked={darkMode}
            onChange={(e) => setDarkMode(e.target.checked)}
            className="w-5 h-5 accent-[#238653]"
          />
        </label>
        <label className="flex items-center justify-between gap-4 cursor-pointer text-sm font-semibold">
          <span>{t("reduceEffects")}</span>
          <input
            type="checkbox"
            checked={reduceEffects}
            onChange={(e) => setReduceEffects(e.target.checked)}
            className="w-5 h-5 accent-[#238653]"
          />
        </label>
      </Card>
    </div>
  );
}
