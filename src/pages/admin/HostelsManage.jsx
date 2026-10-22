import React, { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../../services/api/adminApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Button } from '../../components/common/Button';
import { BaseModal } from '../../components/modals/BaseModal';
import { FormInput } from '../../components/forms/FormInput';
import { Select } from '../../components/forms/Select';
import { Building2, Plus, Edit } from 'lucide-react';

export const HostelsManage = () => {
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHostel, setEditingHostel] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    type: 'Boys',
    rooms: 100,
    capacity: 200,
    occupied: 180,
    wardenName: 'Rajesh Kumar',
  });

  const loadData = useCallback(() => {
    let ignore = false;
    adminApi.getHostels().then((data) => {
      if (!ignore) {
        setHostels(data);
        setLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadData();
    return () => cleanup?.();
  }, [loadData]);

  const handleOpenAdd = () => {
    setEditingHostel(null);
    setFormData({
      name: '',
      code: '',
      type: 'Boys',
      rooms: 100,
      capacity: 200,
      occupied: 150,
      wardenName: 'Rajesh Kumar',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (hostel) => {
    setEditingHostel(hostel);
    setFormData({
      ...hostel,
      wardenName: hostel.wardenName || 'Rajesh Kumar',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await adminApi.saveHostel({
      ...formData,
      id: editingHostel?.id,
      rooms: Number(formData.rooms),
      capacity: Number(formData.capacity),
      occupied: Number(formData.occupied),
    });
    setIsModalOpen(false);
    await loadData();
  };

  const columns = [
    {
      header: 'Hostel Name',
      key: 'name',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0 border border-blue-100">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 block">{r.name}</span>
            <span className="text-xs text-slate-400">Code: {r.code || 'HST'} • Type: {r.type}</span>
          </div>
        </div>
      ),
    },
    {
      header: 'Assigned Warden',
      key: 'warden',
      render: (r) => (
        <span className="text-xs font-semibold text-slate-800">
          {r.wardenName || 'Rajesh Kumar (Resident Warden)'}
        </span>
      ),
    },
    {
      header: 'Total Rooms',
      key: 'rooms',
      render: (r) => (
        <span className="text-xs font-mono font-medium text-slate-700">{r.rooms} Rooms</span>
      ),
    },
    {
      header: 'Occupancy & Capacity',
      key: 'capacity',
      render: (r) => {
        const pct = Math.round((r.occupied / r.capacity) * 100);
        return (
          <div className="w-44">
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-slate-700">{r.occupied} / {r.capacity}</span>
              <span className="text-slate-400 font-semibold">{pct}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div
                className={`h-2 rounded-full ${
                  pct > 90 ? 'bg-amber-500' : 'bg-blue-600'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      header: 'Available Slots',
      key: 'available',
      render: (r) => (
        <span className="text-xs font-bold text-emerald-600">
          {Math.max(0, r.capacity - r.occupied)} Vacant
        </span>
      ),
    },
    {
      header: 'Action',
      key: 'action',
      align: 'right',
      render: (r) => (
        <Button
          size="sm"
          variant="outline"
          icon={Edit}
          onClick={() => handleOpenEdit(r)}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel Facilities Management"
        subtitle="Manage residential buildings, room capacity, warden assignments, and occupancy"
        actions={
          <Button variant="primary" icon={Plus} onClick={handleOpenAdd}>
            Add Hostel Facility
          </Button>
        }
      />

      <DataTable columns={columns} data={hostels} loading={loading} />

      <BaseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingHostel ? 'Edit Hostel Facility' : 'Add New Hostel Facility'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormInput
            label="Hostel Name"
            required
            placeholder="E.g., Aryabhata Boys Hostel"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <FormInput
              label="Hostel Code"
              required
              placeholder="E.g., ABH"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
            />
            <Select
              label="Hostel Type"
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              options={['Boys', 'Girls', 'Co-ed', 'Postgrad']}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <FormInput
              label="Total Rooms"
              type="number"
              required
              value={formData.rooms}
              onChange={(e) => setFormData({ ...formData, rooms: e.target.value })}
            />
            <FormInput
              label="Total Capacity"
              type="number"
              required
              value={formData.capacity}
              onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
            />
            <FormInput
              label="Current Occupancy"
              type="number"
              required
              value={formData.occupied}
              onChange={(e) => setFormData({ ...formData, occupied: e.target.value })}
            />
          </div>

          <FormInput
            label="Assign Warden Name"
            required
            value={formData.wardenName}
            onChange={(e) => setFormData({ ...formData, wardenName: e.target.value })}
          />

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Hostel Facility
            </Button>
          </div>
        </form>
      </BaseModal>
    </div>
  );
};
