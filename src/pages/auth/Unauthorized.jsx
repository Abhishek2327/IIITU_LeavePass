import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/common/Button';

export const Unauthorized = () => {
  const navigate = useNavigate();
  const { role } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xl max-w-md w-full text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 font-display">Access Restricted</h2>
        <p className="text-sm text-slate-500 mt-2 mb-6">
          Your current account role (<strong>{role}</strong>) does not have authorization to view this resource.
        </p>
        <Button variant="primary" icon={ArrowLeft} onClick={() => navigate(-1)} className="w-full">
          Return to Previous Page
        </Button>
      </div>
    </div>
  );
};
