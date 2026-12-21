import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { useSettings } from '../../context/SettingsContext';
import { PageHeader, Card, CardHeader, Button, useToast, useConfirm } from './components/AdminUI';
import { Settings as SettingsIcon, Save, CheckCircle, Globe, Shield, DollarSign, Bell } from 'lucide-react';

export default function AdminSettings() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();
  const { refresh: refreshPublicSettings } = useSettings();

  const fetchData = async () => {
    try {
      const res = await adminApi.get('/settings');
      if (res.data.success) {
        setSettings(res.data.data || {});
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load platform settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleSave = async () => {
    try {
      const res = await adminApi.put('/settings', settings);
      if (res.data.success) {
        setSettings(res.data.data);
        setSaved(true);
        // Push the new values into the shared public-settings context so the
        // announcement banner, brand name, prices etc. update immediately.
        refreshPublicSettings();
        toast.success('Platform settings saved successfully!');
        setTimeout(() => setSaved(false), 2500);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Failed to save settings');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const update = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));

  const inputClass = "w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings"
        subtitle="Configure platform-wide settings, operational rules, MoMo numbers and announcements"
        action={
          <Button onClick={handleSave} size="md">
            <span className="flex items-center gap-1.5 font-bold">
              {saved ? <CheckCircle className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
              {saved ? 'Changes Saved!' : 'Save All Changes'}
            </span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* General Platform Settings */}
        <Card>
          <CardHeader title="General Settings" subtitle="Platform identity, support and contact information" />
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Platform Name</label>
              <input
                value={settings.platform_name || ''}
                onChange={(e) => update('platform_name', e.target.value)}
                placeholder="Student Hub Rwanda"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Support Email</label>
              <input
                type="email"
                value={settings.support_email || ''}
                onChange={(e) => update('support_email', e.target.value)}
                placeholder="support@studenthub.rw"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Support Phone / WhatsApp</label>
              <input
                value={settings.support_phone || ''}
                onChange={(e) => update('support_phone', e.target.value)}
                placeholder="+250 788 123 456"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Physical Address / City</label>
              <input
                value={settings.office_address || ''}
                onChange={(e) => update('office_address', e.target.value)}
                placeholder="KG 9 Ave, Nyarutarama, Kigali, Rwanda"
                className={inputClass}
              />
            </div>
          </div>
        </Card>

        {/* Pricing & Payments */}
        <Card>
          <CardHeader title="Pricing & Payment Gateway" subtitle="Premium plans and platform MoMo numbers" />
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Monthly Pass Price (RWF)</label>
              <input
                type="number"
                value={settings.monthly_price !== undefined ? settings.monthly_price : 5000}
                onChange={(e) => update('monthly_price', Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Annual Pass Price (RWF)</label>
              <input
                type="number"
                value={settings.yearly_price !== undefined ? settings.yearly_price : 50000}
                onChange={(e) => update('yearly_price', Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Platform MoMo Number</label>
              <input
                value={settings.momo_number || ''}
                onChange={(e) => update('momo_number', e.target.value)}
                placeholder="e.g. 0788 123 456"
                className={inputClass}
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Students send Premium payments to this MTN MoMo number and upload a payment screenshot. You review and approve each payment under Payments.
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Default Platform Currency</label>
              <input
                value={settings.currency || 'RWF'}
                onChange={(e) => update('currency', e.target.value.toUpperCase())}
                placeholder="RWF"
                className={inputClass}
              />
            </div>
          </div>
        </Card>

        {/* Platform Status & Operational Rules */}
        <Card>
          <CardHeader title="Operational Rules & Guardrails" subtitle="Access control, registrations, and moderation" />
          <div className="p-5 space-y-4">
            <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.maintenance_mode || false}
                onChange={(e) => update('maintenance_mode', e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Maintenance Mode</span>
                <p className="text-[11px] text-slate-500">Temporarily lock public student access for scheduled updates.</p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.allow_registrations !== false}
                onChange={(e) => update('allow_registrations', e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Allow New Student Registrations</span>
                <p className="text-[11px] text-slate-500">Enable or pause new student account signups.</p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.require_verification || false}
                onChange={(e) => update('require_verification', e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Require Student ID Verification</span>
                <p className="text-[11px] text-slate-500">Mandate university badge/passport upload before listing items.</p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.auto_approve_listings !== false}
                onChange={(e) => update('auto_approve_listings', e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Auto-Approve New Listings</span>
                <p className="text-[11px] text-slate-500">When enabled, housing, products, and opportunities publish immediately.</p>
              </div>
            </label>
          </div>
        </Card>

        {/* Global Announcement Banner */}
        <Card>
          <CardHeader title="Global Announcement Banner" subtitle="Display a prominent banner across the top of the site" />
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Announcement Message</label>
              <textarea
                value={settings.announcement || ''}
                onChange={(e) => update('announcement', e.target.value)}
                rows={4}
                placeholder="e.g. Welcome international students! Term 2 campus shuttle registration is now open."
                className={inputClass}
              />
            </div>
            <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.show_announcement || false}
                onChange={(e) => update('show_announcement', e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Show Announcement Banner</span>
                <p className="text-[11px] text-slate-500">Activate this banner for all students across the platform.</p>
              </div>
            </label>
          </div>
        </Card>
      </div>
    </div>
  );
}
