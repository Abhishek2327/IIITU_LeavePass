import React, { useState, useEffect } from 'react';
import { wardenApi } from '../../services/api/wardenApi';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { Phone, Mail } from 'lucide-react';

export const HostelStudents = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    wardenApi.getStudents(user?.hostelAssigned || 'All').then((data) => {
      if (!ignore) {
        setStudents(data);
        setLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
  }, [user]);

  const filtered = students.filter(
    (s) =>
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId?.toLowerCase().includes(search.toLowerCase()) ||
      s.room?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      header: 'Student',
      key: 'name',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
            {r.name?.[0]}
          </div>
          <div>
            <span className="font-bold text-slate-900 block">{r.name}</span>
            <span className="font-mono text-xs text-blue-600 font-semibold">{r.studentId}</span>
          </div>
        </div>
      ),
    },
    {
      header: 'Room & Hostel',
      key: 'room',
      render: (r) => (
        <span className="text-xs text-slate-700">
          Room <strong>{r.room}</strong> • {r.hostel}
        </span>
      ),
    },
    {
      header: 'Contact',
      key: 'contact',
      render: (r) => (
        <div className="text-xs text-slate-700">
          <span className="flex items-center gap-1">
            <Phone className="w-3 h-3 text-slate-400" />
            +91 {r.mobile}
          </span>
          <span className="text-slate-400 flex items-center gap-1 mt-0.5">
            <Mail className="w-3 h-3 text-slate-400" />
            {r.email}
          </span>
        </div>
      ),
    },
    {
      header: 'Parent / Emergency Contact',
      key: 'parent',
      render: (r) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-800 block">{r.parentName}</span>
          <span className="text-emerald-700 font-mono">+91 {r.parentPhone}</span>
        </div>
      ),
    },
    {
      header: 'Status',
      key: 'status',
      render: (r) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          {r.status || 'Active'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel Resident Roster"
        subtitle={`Registered students under ${user?.hostelAssigned || 'College Hostels'}`}
      />

      <div className="flex items-center justify-between bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search student by name, roll number, room..."
          className="w-full sm:w-80"
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        emptyTitle="No students found"
        emptyDescription="No registered students match your search criteria."
      />
    </div>
  );
};
