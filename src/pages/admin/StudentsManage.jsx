import React, { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../../services/api/adminApi';
import { ACADEMIC_YEARS, DEFAULT_ACADEMIC_YEAR } from '../../utils/constants';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { Select } from '../../components/forms/Select';
import { Button } from '../../components/common/Button';
import { BaseModal } from '../../components/modals/BaseModal';
import { FormInput } from '../../components/forms/FormInput';
import { Textarea } from '../../components/forms/Textarea';
import { BulkStudentImportModal } from '../../components/admin/BulkStudentImportModal';
import { UserPlus, Upload, Edit, Eye, Trash2, AlertTriangle } from 'lucide-react';

export const StudentsManage = () => {
  const [students, setStudents] = useState([]);
  const [hostels, setHostels] = useState([]);
  const [search, setSearch] = useState('');
  const [hostelFilter, setHostelFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  // Add / Edit / View Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [formError, setFormError] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    studentId: '',
    email: '',
    mobile: '',
    hostel: '',
    room: '',
    parentName: '',
    parentPhone: '',
    academicYear: DEFAULT_ACADEMIC_YEAR,
  });

  // Single & Bulk Delete State
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteRemarks, setDeleteRemarks] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const [selectedIds, setSelectedIds] = useState([]);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [bulkDeleteResult, setBulkDeleteResult] = useState(null);

  const loadData = useCallback(() => {
    let ignore = false;
    Promise.all([adminApi.getUsers('student'), adminApi.getHostels()])
      .then(([studentList, hostelList]) => {
        if (!ignore) {
          setStudents(studentList);
          setHostels(hostelList);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) setLoading(false);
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
    setFormError(null);
    setFormData({
      name: '',
      studentId: `22BCE${Math.floor(1000 + Math.random() * 9000)}`,
      email: '',
      mobile: '',
      hostel: hostels[0]?.name || 'Aryabhata Boys Hostel',
      room: 'A-101',
      parentName: '',
      parentPhone: '',
      academicYear: DEFAULT_ACADEMIC_YEAR,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (student) => {
    setModalMode('edit');
    setFormError(null);
    setSelectedStudent(student);
    setFormData({ ...student, academicYear: student.academicYear || '' });
    setIsModalOpen(true);
  };

  const handleOpenView = (student) => {
    setModalMode('view');
    setFormError(null);
    setSelectedStudent(student);
    setFormData({ ...student, academicYear: student.academicYear || '' });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    try {
      await adminApi.saveUser({
        ...formData,
        id: modalMode === 'edit' ? selectedStudent.id : undefined,
        role: 'student',
      });
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Failed to save student record.');
    }
  };

  const handleOpenDelete = (student) => {
    setDeleteTarget(student);
    setDeleteRemarks('');
    setDeleteError(null);
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await adminApi.deleteStudent(deleteTarget.id, {
        reason: 'Deleted by Administrator',
        remarks: deleteRemarks,
      });
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      await loadData();
    } catch (err) {
      setDeleteError(err.response?.data?.message || err.message || 'Failed to delete student.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleConfirmBulkDelete = async (e) => {
    e.preventDefault();
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      const result = await adminApi.bulkDeleteStudents({
        studentIds: selectedIds,
        reason: 'Deleted by Administrator',
        remarks: deleteRemarks,
        confirmed: true,
      });
      setBulkDeleteResult(result);
      setSelectedIds([]);
      await loadData();
    } catch (err) {
      setDeleteError(err.response?.data?.message || err.message || 'Bulk deletion failed.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      s.name.toLowerCase().includes(q) ||
      s.studentId?.toLowerCase().includes(q) ||
      s.email?.toLowerCase().includes(q) ||
      s.room?.toLowerCase().includes(q);

    const matchesHostel = hostelFilter === 'All' || s.hostel === hostelFilter;
    return matchesSearch && matchesHostel;
  });

  const filteredIds = filtered.map((s) => s.id);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    setSelectedIds(allFilteredSelected ? [] : filteredIds);
  };

  const selectedStudentsList = students.filter((s) => selectedIds.includes(s.id));

  const columns = [
    {
      header: (
        <input
          type="checkbox"
          aria-label="Select all students on current page"
          checked={allFilteredSelected}
          onChange={toggleSelectAll}
          className="rounded border-slate-300"
        />
      ),
      key: 'select',
      render: (r) => (
        <input
          type="checkbox"
          checked={selectedIds.includes(r.id)}
          onChange={() => toggleSelect(r.id)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Select ${r.name}`}
          className="rounded border-slate-300"
        />
      ),
    },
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
        <div className="text-xs text-slate-800">
          <span>
            {r.hostel} • <strong>{r.room}</strong>
          </span>
          {r.academicYear && (
            <span className="block text-[11px] text-slate-400">Batch {r.academicYear}</span>
          )}
        </div>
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
            title="View Student"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleOpenEdit(r)}
            className="p-1.5 text-slate-400 hover:text-amber-600 rounded-lg hover:bg-slate-100"
            title="Edit Student"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleOpenDelete(r)}
            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100"
            title="Delete Student"
          >
            <Trash2 className="w-4 h-4" />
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
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="outline" icon={Upload} onClick={() => setIsBulkModalOpen(true)}>
              Bulk Import Students
            </Button>
            <Button variant="primary" icon={UserPlus} onClick={handleOpenAdd}>
              Add New Student
            </Button>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name, ID, email or room..."
          className="w-full sm:w-80"
        />

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl text-xs">
              <span className="font-semibold text-rose-800">{selectedIds.length} selected</span>
              <Button
                size="sm"
                variant="danger"
                icon={Trash2}
                onClick={() => {
                  setBulkDeleteResult(null);
                  setDeleteRemarks('');
                  setDeleteError(null);
                  setIsBulkDeleteOpen(true);
                }}
              >
                Delete Selected
              </Button>
            </div>
          )}

          <div className="w-full sm:w-64">
            <Select
              value={hostelFilter}
              onChange={(e) => setHostelFilter(e.target.value)}
              options={[
                { value: 'All', label: 'All Hostels' },
                ...hostels.map((h) => ({ value: h.name, label: h.name })),
              ]}
            />
          </div>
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
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {formError}
            </div>
          )}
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
            <Select
              label="Academic Year"
              required
              disabled={modalMode === 'view'}
              value={formData.academicYear || ''}
              onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
              options={[
                ...(formData.academicYear ? [] : [{ value: '', label: 'Select Academic Year' }]),
                ...ACADEMIC_YEARS.map((y) => ({ value: y, label: y })),
              ]}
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
              options={hostels.map((h) => ({ value: h.name, label: h.name }))}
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

      {/* Single Student Delete Confirmation Modal */}
      <BaseModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Student"
        subtitle="Are you sure you want to delete this student? Historical leave and QR records will be preserved."
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <form onSubmit={handleConfirmDelete} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                {deleteTarget.name}
              </p>
              <p>
                Student ID: <strong className="font-mono">{deleteTarget.studentId}</strong>
              </p>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {deleteError}
              </div>
            )}

            <Textarea
              label="Remarks (Optional)"
              rows={2}
              value={deleteRemarks}
              onChange={(e) => setDeleteRemarks(e.target.value)}
              placeholder="Optional reason for deleting student..."
            />

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={deleteLoading}>
                Confirm Delete
              </Button>
            </div>
          </form>
        )}
      </BaseModal>

      {/* Bulk Student Delete Confirmation Modal */}
      <BaseModal
        isOpen={isBulkDeleteOpen}
        onClose={() => setIsBulkDeleteOpen(false)}
        title="Delete Selected Students"
        subtitle="Explicit confirmation is required before deleting multiple students"
        maxWidth="max-w-lg"
      >
        {!bulkDeleteResult ? (
          <form onSubmit={handleConfirmBulkDelete} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-2">
              <p className="font-bold">
                Total selected students: {selectedStudentsList.length}
              </p>
              <ul className="max-h-36 overflow-y-auto space-y-1 list-disc list-inside">
                {selectedStudentsList.map((s) => (
                  <li key={s.id}>
                    {s.name} (<span className="font-mono">{s.studentId}</span>)
                  </li>
                ))}
              </ul>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {deleteError}
              </div>
            )}

            <Textarea
              label="Remarks (Optional)"
              rows={2}
              value={deleteRemarks}
              onChange={(e) => setDeleteRemarks(e.target.value)}
              placeholder="Optional reason for bulk deletion..."
            />

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setIsBulkDeleteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={deleteLoading}>
                Confirm Delete ({selectedStudentsList.length})
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 block">Successfully Deleted</span>
                <strong className="text-lg text-emerald-900">{bulkDeleteResult.successCount}</strong>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <span className="text-rose-700 block">Failed</span>
                <strong className="text-lg text-rose-900">{bulkDeleteResult.failedCount}</strong>
              </div>
            </div>
            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <Button variant="primary" onClick={() => setIsBulkDeleteOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </BaseModal>

      <BulkStudentImportModal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        onImportSuccess={loadData}
      />
    </div>
  );
};
