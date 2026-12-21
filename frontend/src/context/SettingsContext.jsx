import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../utils/api';

// Values the public settings endpoint may return. These defaults keep the app
// rendering sensibly before the request resolves (or if it fails).
const DEFAULTS = {
  siteName: 'Student Hub Rwanda',
  supportEmail: '',
  supportPhone: '',
  maintenanceMode: false,
  allowRegistrations: true,
  announcement: '',
  showAnnouncement: false,
  premiumMonthlyPrice: 5000,
  premiumYearlyPrice: 50000,
  momoNumber: '',
  announcements: [],
  marketplaceCategories: ['Electronics', 'Books', 'Furniture', 'Clothing', 'Stationery', 'Appliances', 'Other'],
};

const SettingsContext = createContext(null);

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(DEFAULTS);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get('/settings/public');
      if (res.data?.success && res.data.data) {
        setSettings({ ...DEFAULTS, ...res.data.data });
      }
    } catch (err) {
      // Public settings are best-effort; keep the defaults on failure.
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <SettingsContext.Provider value={{ ...settings, refresh }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext) || DEFAULTS;
