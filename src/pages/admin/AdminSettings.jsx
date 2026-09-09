import React, { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { FormInput } from '../../components/forms/FormInput';
import { Button } from '../../components/common/Button';
import { useNotification } from '../../context/NotificationContext';
import { Sliders, Save, Bell, Shield, Clock } from 'lucide-react';

export const AdminSettings = () => {
  const { showToast } = useNotification();
  const [settings, setSettings] = useState({
    collegeName: 'Indian Institute of Information Technology, Una (IIITU)',
    curfewHour: '21:30',
    morningExitHour: '06:00',
    tokenValidityDays: 7,
    enableSmsGateways: true,
    emergencyHelpline: '01975-257903',
    chiefWardenOffice: 'Dean (Student Affairs) Office, Admin Block, Saloh Campus',
  });

  const handleSave = (e) => {
    e.preventDefault();
    showToast({
      type: 'success',
      title: 'Settings Saved',
      message: 'Institutional parameters and gate timings updated successfully.',
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Institutional System Settings"
        subtitle="Global curfew rules, security thresholds, and gate operating policies"
      />

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Clock className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Hostel Curfew & Gate Timing Policy
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Standard Evening Curfew Hour"
              type="time"
              value={settings.curfewHour}
              onChange={(e) => setSettings({ ...settings, curfewHour: e.target.value })}
              hint="Deadline for return"
            />
            <FormInput
              label="Earliest Morning Exit Allowed"
              type="time"
              value={settings.morningExitHour}
              onChange={(e) => setSettings({ ...settings, morningExitHour: e.target.value })}
              hint="Gate open time"
            />
            <FormInput
              label="Pass Token Expiry Duration (Days)"
              type="number"
              value={settings.tokenValidityDays}
              onChange={(e) => setSettings({ ...settings, tokenValidityDays: e.target.value })}
              hint="Default: 7 days"
            />
            <FormInput
              label="Campus Emergency Security Helpline"
              value={settings.emergencyHelpline}
              onChange={(e) => setSettings({ ...settings, emergencyHelpline: e.target.value })}
            />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Shield className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Institution Info
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Institution / University Name"
              value={settings.collegeName}
              onChange={(e) => setSettings({ ...settings, collegeName: e.target.value })}
            />
            <FormInput
              label="Chief Warden Secretariat Office"
              value={settings.chiefWardenOffice}
              onChange={(e) => setSettings({ ...settings, chiefWardenOffice: e.target.value })}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" variant="primary" icon={Save} className="px-6 shadow-md shadow-blue-500/20">
            Save Configuration
          </Button>
        </div>
      </form>
    </div>
  );
};
