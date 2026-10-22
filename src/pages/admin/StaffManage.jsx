import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { adminApi } from '../../services/api/adminApi';
import { HOSTELS, ROLES } from '../../utils/constants';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { Button } from '../../components/common/Button';
import { BaseModal } from '../../components/modals/BaseModal';
import { FormInput } from '../../components/forms/FormInput';
import { Select } from '../../components/forms/Select';
import { UserPlus, Edit, UserX, UserCheck } from 'lucide-react';

export const StaffManage = ({ defaultCategory = 'warden' }) => {
  const location = useLocation();
  const isSecurity = location.pathname.includes('/guards') || defaultCategory === 'security';

  const [staffList, setStaffList] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    mobile: '',
    role: isSecurity ? ROLES.SECURITY : ROLES.WARDEN,
    hostelAssigned: HOSTELS[0].name,
    assignedGate: 'Gate #1 (Main Entrance)',
    designation: isSecurity ? 'Gate Security Officer' : 'Resident Hostel Warden',
  });

  const loadData = useCallback(() => {
    let ignore = false;
    adminApi.getUsers().then((users) => {
      if (!ignore) {
        const filtered = users.filter((u) =>
          isSecurity
            ? u.role === ROLES.SECURITY
            : u.role === ROLES.WARDEN || u.role === ROLES.HEAD_WARDEN
        );
        setStaffList(filtered);
        setLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
  }, [isSecurity]);

  useEffect(() => {
    const cleanup = loadData();
    return () => cleanup?.();
  }, [loadData]);

  const handleOpenAdd = () => {
    setEditingStaff(null);
    setFormData({
      name: '',
      email: '',
      mobile: '',
      role: isSecurity ? ROLES.SECURITY : ROLES.WARDEN,
      hostelAssigned: HOSTELS[0].name,
      assignedGate: 'Gate #1 (Main Entrance)',
      designation: isSecurity ? 'Gate Security Officer' : 'Resident Hostel Warden',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (staff) => {
    setEditingStaff(staff);
    setFormData({ ...staff });
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (staff) => {
    await adminApi.toggleUserStatus(staff.id);
    await loadData();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await adminApi.saveUser({
      ...formData,
      id: editingStaff?.id,
    });
    setIsModalOpen(false);
    await loadData();
  };

  const filtered = staffList.filter(
    (s) =>
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.email?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      header: 'Staff Member',
      key: 'name',
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
            {r.avatar ? <img src={r.avatar} alt={r.name} className="w-full h-full object-cover" /> : r.name[0]}
          </div>
          <div>
            <span className="font-bold text-slate-900 block">{r.name}</span>
            <span className="text-xs text-slate-400">{r.designation || r.role}</span>
          </div>
        </div>
      ),
    },
    {
      header: 'Email & Contact',
      key: 'contact',
      render: (r) => (
        <div className="text-xs text-slate-700">
          <span className="block font-medium">{r.email}</span>
          <span className="text-slate-400 font-mono">+91 {r.mobile}</span>
        </div>
      ),
    },
    {
      header: isSecurity ? 'Assigned Gate' : 'Assigned Hostel Facility',
      key: 'assignment',
      render: (r) => (
        <span className="text-xs font-semibold text-slate-800">
          {isSecurity ? r.assignedGate || 'Gate #1' : r.hostelAssigned || 'All Hostels'}
        </span>
      ),
    },
    {
      header: 'Status',
      key: 'status',
      render: (r) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
            r.status === 'Active'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-300'
          }`}
        >
          {r.status || 'Active'}
        </span>
      ),
    },
    {
      header: 'Actions',
      key: 'actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleOpenEdit(r)}
            className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100"
            title="Edit"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleToggleStatus(r)}
            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100"
            title="Toggle active status"
          >
            {r.status === 'Active' ? <UserX className="w-4 h-4 text-rose-500" /> : <UserCheck className="w-4 h-4 text-emerald-600" />}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isSecurity ? 'Security Guard Management' : 'Wardens & Attendants'}
        subtitle={
          isSecurity
            ? 'Configure gate posts and security personnel authorized for QR scanning'
            : 'Manage residential wardens, attendants, and hostel allocations'
        }
        actions={
          <Button variant="primary" icon={UserPlus} onClick={handleOpenAdd}>
            {isSecurity ? 'Add Security Guard' : 'Add Warden / Staff'}
          </Button>
        }
      />

      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by staff name or email..."
          className="w-full sm:w-80"
        />
      </div>

      <DataTable columns={columns} data={filtered} loading={loading} />

      <BaseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStaff ? 'Edit Staff Member' : isSecurity ? 'Add Security Guard' : 'Add Warden'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormInput
            label="Full Name"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />
          <FormInput
            label="Official Email"
            type="email"
            required
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
          <FormInput
            label="Contact Mobile"
            type="tel"
            required
            value={formData.mobile}
            onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
          />

          {isSecurity ? (
            <FormInput
              label="Assigned Gate"
              required
              value={formData.assignedGate}
              onChange={(e) => setFormData({ ...formData, assignedGate: e.target.value })}
            />
          ) : (
            <Select
              label="Assign Hostel"
              required
              value={formData.hostelAssigned}
              onChange={(e) => setFormData({ ...formData, hostelAssigned: e.target.value })}
              options={HOSTELS.map((h) => ({ value: h.name, label: h.name }))}
            />
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Staff
            </Button>
          </div>
        </form>
      </BaseModal>
    </div>
  );
};
