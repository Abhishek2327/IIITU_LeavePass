import React, { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../../services/api/adminApi';
import { HOSTELS } from '../../utils/constants';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { Select } from '../../components/forms/Select';
import { Button } from '../../components/common/Button';
import { BaseModal } from '../../components/modals/BaseModal';
import { FormInput } from '../../components/forms/FormInput';
import { UserPlus, Edit, Eye, UserX, UserCheck } from 'lucide-react';

export const StudentsManage = () => {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [hostelFilter, setHostelFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' | 'edit' | 'view'
  const [selectedStudent, setSelectedStudent] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    studentId: '',
    email: '',
    mobile: '',
    hostel: HOSTELS[0].name,
    room: '',
    parentName: '',
    parentPhone: '',
    branch: 'Computer Science',
    year: '3rd Year',
  });

  const loadData = useCallback(() => {
    let ignore = false;
    adminApi.getUsers('student').then((data) => {
      if (!ignore) {
        setStudents(data);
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
    setModalMode('add');
    setFormData({
      name: '',
      studentId: `22BCE${Math.floor(1000 + Math.random() * 9000)}`,
      email: '',
      mobile: '',
      hostel: HOSTELS[0].name,
      room: 'A-101',
      parentName: '',
      parentPhone: '',
      branch: 'Computer Science',
      year: '3rd Year',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (student) => {
    setModalMode('edit');
    setSelectedStudent(student);
    setFormData({ ...student });
    setIsModalOpen(true);
  };

  const handleOpenView = (student) => {
    setModalMode('view');
    setSelectedStudent(student);
    setFormData({ ...student });
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (student) => {
    await adminApi.toggleUserStatus(student.id);
    await loadData();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await adminApi.saveUser({
      ...formData,
      id: modalMode === 'edit' ? selectedStudent.id : undefined,
      role: 'student',
    });
    setIsModalOpen(false);
    await loadData();
  };

  const filtered = students.filter((s) => {
    const matchesSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId?.toLowerCase().includes(search.toLowerCase()) ||
      s.email?.toLowerCase().includes(search.toLowerCase()) ||
      s.room?.toLowerCase().includes(search.toLowerCase());

    const matchesHostel = hostelFilter === 'All' || s.hostel === hostelFilter;
    return matchesSearch && matchesHostel;
  });

  const columns = [
    {
      header: 'Student ID',
      key: 'studentId',
      render: (r) => (
        <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
          {r.studentId}
        </span>
      ),
    },
    {
      header: 'Name',
      key: 'name',
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
            {r.avatar ? <img src={r.avatar} alt={r.name} className="w-full h-full object-cover" /> : r.name[0]}
          </div>
          <span className="font-bold text-slate-900">{r.name}</span>
        </div>
      ),
    },
    {
      header: 'Email & Phone',
      key: 'contact',
      render: (r) => (
        <div className="text-xs text-slate-700">
          <span className="block">{r.email}</span>
          <span className="text-slate-400 font-mono">+91 {r.mobile}</span>
        </div>
      ),
    },
    {
      header: 'Hostel & Room',
      key: 'hostel',
      render: (r) => (
        <span className="text-xs text-slate-800">
          {r.hostel} • <strong>{r.room}</strong>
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
            onClick={() => handleOpenView(r)}
            className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100"
            title="View details"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleOpenEdit(r)}
            className="p-1.5 text-slate-400 hover:text-amber-600 rounded-lg hover:bg-slate-100"
            title="Edit student"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleToggleStatus(r)}
            className={`p-1.5 rounded-lg hover:bg-slate-100 transition-colors ${
              r.status === 'Active'
                ? 'text-slate-400 hover:text-rose-600'
                : 'text-slate-400 hover:text-emerald-600'
            }`}
            title={r.status === 'Active' ? 'Deactivate Student' : 'Activate Student'}
          >
            {r.status === 'Active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Directory"
        subtitle="Manage registered hostel students, room allocations, and residency statuses"
        actions={
          <Button variant="primary" icon={UserPlus} onClick={handleOpenAdd}>
            Add New Student
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name, ID, email or room..."
          className="w-full sm:w-80"
        />

        <div className="w-full sm:w-64">
          <Select
            value={hostelFilter}
            onChange={(e) => setHostelFilter(e.target.value)}
            options={[
              { value: 'All', label: 'All Hostels' },
              ...HOSTELS.map((h) => ({ value: h.name, label: h.name })),
            ]}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        onRowClick={handleOpenView}
        emptyTitle="No students found"
      />

      {/* Add / Edit / View Modal */}
      <BaseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          modalMode === 'add'
            ? 'Register New Student'
            : modalMode === 'edit'
            ? 'Edit Student Information'
            : 'Student Profile Record'
        }
        subtitle={modalMode !== 'add' ? `Student Roll ID: ${formData.studentId}` : ''}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormInput
              label="Full Name"
              required
              disabled={modalMode === 'view'}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            <FormInput
              label="Student ID / Roll"
              required
              disabled={modalMode === 'view' || modalMode === 'edit'}
              value={formData.studentId}
              onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
            />
            <FormInput
              label="College Email"
              type="email"
              required
              disabled={modalMode === 'view'}
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
            <FormInput
              label="Mobile Number"
              type="tel"
              required
              disabled={modalMode === 'view'}
              value={formData.mobile}
              onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
            />
            <Select
              label="Assigned Hostel"
              required
              disabled={modalMode === 'view'}
              value={formData.hostel}
              onChange={(e) => setFormData({ ...formData, hostel: e.target.value })}
              options={HOSTELS.map((h) => ({ value: h.name, label: h.name }))}
            />
            <FormInput
              label="Room Number"
              required
              disabled={modalMode === 'view'}
              value={formData.room}
              onChange={(e) => setFormData({ ...formData, room: e.target.value })}
            />
            <FormInput
              label="Parent / Guardian Name"
              required
              disabled={modalMode === 'view'}
              value={formData.parentName}
              onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
            />
            <FormInput
              label="Guardian Contact Number"
              type="tel"
              required
              disabled={modalMode === 'view'}
              value={formData.parentPhone}
              onChange={(e) => setFormData({ ...formData, parentPhone: e.target.value })}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              {modalMode === 'view' ? 'Close' : 'Cancel'}
            </Button>
            {modalMode !== 'view' && (
              <Button type="submit" variant="primary">
                {modalMode === 'add' ? 'Create Student' : 'Save Changes'}
              </Button>
            )}
          </div>
        </form>
      </BaseModal>
    </div>
  );
};
