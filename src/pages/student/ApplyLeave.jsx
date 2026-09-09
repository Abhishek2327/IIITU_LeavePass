import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLeaves } from '../../context/LeaveContext';
import { LEAVE_TYPES } from '../../utils/constants';
import { PageHeader } from '../../components/layout/PageHeader';
import { FormInput } from '../../components/forms/FormInput';
import { Select } from '../../components/forms/Select';
import { Textarea } from '../../components/forms/Textarea';
import { Button } from '../../components/common/Button';
import {
  User,
  Calendar,
  Clock,
  MapPin,
  Phone,
  FileText,
  UploadCloud,
  Send,
  Save,
  AlertCircle,
  Building2,
} from 'lucide-react';

export const ApplyLeave = () => {
  const { user } = useAuth();
  const { createApplication } = useLeaves();
  const navigate = useNavigate();

  // Form State
  const [formData, setFormData] = useState({
    studentName: user?.name || '',
    studentId: user?.studentId || '',
    hostel: user?.hostel || '',
    room: user?.room || '',
    leaveType: 'Home Visit',
    startDate: '',
    startTime: '08:00',
    endDate: '',
    expectedReturnTime: '20:00',
    destination: '',
    reason: '',
    parentName: user?.parentName || '',
    parentPhone: user?.parentPhone || '',
    supportingDocName: '',
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.startDate) errs.startDate = 'Start date is required';
    if (!formData.endDate) errs.endDate = 'End date is required';
    if (formData.startDate && formData.endDate && formData.startDate > formData.endDate) {
      errs.endDate = 'Return date cannot be earlier than start date';
    }
    if (!formData.destination?.trim()) errs.destination = 'Destination is required';
    if (!formData.reason?.trim() || formData.reason.length < 10) {
      errs.reason = 'Reason must be at least 10 characters long';
    }
    if (!formData.parentName?.trim()) errs.parentName = 'Parent / Guardian name is required';
    if (!formData.parentPhone?.trim() || formData.parentPhone.length < 10) {
      errs.parentPhone = 'Valid 10-digit mobile number required';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (isDraft = false) => {
    if (!isDraft && !validate()) return;

    setSubmitting(true);
    try {
      await createApplication({ ...formData, isDraft });
      navigate('/student/applications');
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Apply for Hostel Leave"
        subtitle="Fill out the travel request details for parent verification and warden sign-off"
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(false);
        }}
        className="space-y-6"
      >
        {/* Section 1: Student Information (Read-Only/Pre-filled) */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100">
            <User className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              1. Student Identification
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormInput
              label="Student Name"
              name="studentName"
              value={formData.studentName}
              disabled
              hint="Official Record"
            />
            <FormInput
              label="Student Roll ID"
              name="studentId"
              value={formData.studentId}
              disabled
              hint="Roll Number"
            />
            <FormInput
              label="Hostel"
              name="hostel"
              value={formData.hostel}
              disabled
              icon={Building2}
            />
            <FormInput
              label="Room Number"
              name="room"
              value={formData.room}
              disabled
            />
          </div>
        </div>

        {/* Section 2: Leave & Travel Details */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100">
            <Calendar className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              2. Leave & Travel Schedule
            </h3>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Leave Category / Type"
                name="leaveType"
                required
                value={formData.leaveType}
                onChange={handleChange}
                options={LEAVE_TYPES}
              />
              <FormInput
                label="Destination City / Address"
                name="destination"
                required
                placeholder="E.g., Jaipur, Rajasthan / City Hospital"
                value={formData.destination}
                onChange={handleChange}
                error={errors.destination}
                icon={MapPin}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <FormInput
                label="Start Date"
                name="startDate"
                type="date"
                required
                value={formData.startDate}
                onChange={handleChange}
                error={errors.startDate}
              />
              <FormInput
                label="Departure Time"
                name="startTime"
                type="time"
                value={formData.startTime}
                onChange={handleChange}
              />
              <FormInput
                label="Return Date"
                name="endDate"
                type="date"
                required
                value={formData.endDate}
                onChange={handleChange}
                error={errors.endDate}
              />
              <FormInput
                label="Expected Return Time"
                name="expectedReturnTime"
                type="time"
                value={formData.expectedReturnTime}
                onChange={handleChange}
              />
            </div>

            <Textarea
              label="Detailed Reason for Leave"
              name="reason"
              required
              rows={3}
              placeholder="State the specific purpose of travel (e.g. Sister wedding, medical appointment, hackathon competition)..."
              value={formData.reason}
              onChange={handleChange}
              error={errors.reason}
            />
          </div>
        </div>

        {/* Section 3: Parent/Guardian Verification Info */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100">
            <Phone className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              3. Parent / Guardian Verification Info
            </h3>
          </div>

          <div className="p-3 mb-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Your parent or guardian will be contacted via telephone or SMS OTP by the hostel warden before this leave is authorized. Ensure the contact number is accurate.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Parent / Guardian Name"
              name="parentName"
              required
              placeholder="Full name of father, mother or guardian"
              value={formData.parentName}
              onChange={handleChange}
              error={errors.parentName}
            />
            <FormInput
              label="Guardian Contact Number"
              name="parentPhone"
              type="tel"
              required
              placeholder="10-digit mobile number"
              value={formData.parentPhone}
              onChange={handleChange}
              error={errors.parentPhone}
              icon={Phone}
            />
          </div>
        </div>

        {/* Section 4: Optional Supporting Document */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100">
            <FileText className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              4. Supporting Document (Optional)
            </h3>
          </div>

          <div className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-2xl p-6 text-center transition-colors">
            <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs text-slate-600 font-medium">
              Click to upload medical certificate, invitation card, or academic permission slip
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Supported formats: PDF, JPG, PNG (Max 5MB)</p>
            <input
              type="file"
              id="file-upload"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  setFormData((prev) => ({
                    ...prev,
                    supportingDocName: e.target.files[0].name,
                  }));
                }
              }}
            />
            <label
              htmlFor="file-upload"
              className="mt-3 inline-block px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer transition-colors"
            >
              {formData.supportingDocName ? `Selected: ${formData.supportingDocName}` : 'Browse Files'}
            </label>
          </div>
        </div>

        {/* Actions Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            icon={Save}
            onClick={() => handleSave(true)}
            disabled={submitting}
          >
            Save Draft
          </Button>

          <Button
            type="submit"
            variant="primary"
            icon={Send}
            loading={submitting}
            className="shadow-lg shadow-blue-600/20 px-6 py-2.5"
          >
            Submit Application
          </Button>
        </div>
      </form>
    </div>
  );
};
