import React, { useState, useEffect } from 'react';
import { BaseModal } from '../modals/BaseModal';
import { Button } from '../common/Button';
import { Select } from '../forms/Select';
import { adminApi } from '../../services/api/adminApi';
import { ACADEMIC_YEARS, DEFAULT_ACADEMIC_YEAR } from '../../utils/constants';
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Download,
  History,
  RefreshCw,
} from 'lucide-react';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BulkStudentImportModal = ({ isOpen, onClose, onImportSuccess }) => {
  const [step, setStep] = useState(1); // 1: Hostel/Year, 2: Upload PDF, 3: Preview, 4: Confirm/Result
  const [showHistory, setShowHistory] = useState(false);

  const [hostels, setHostels] = useState([]);
  const [hostelsLoading, setHostelsLoading] = useState(false);
  const [selectedHostelId, setSelectedHostelId] = useState('');
  const [academicYear, setAcademicYear] = useState(DEFAULT_ACADEMIC_YEAR);

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [numPages, setNumPages] = useState(0);

  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({ totalExtracted: 0, validCount: 0, invalidCount: 0, duplicateCount: 0 });
  const [filterTab, setFilterTab] = useState('all'); // all | valid | invalid | duplicate
  const [hasEdits, setHasEdits] = useState(false);
  const [validating, setValidating] = useState(false);

  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const selectedHostel = hostels.find((h) => h.id === selectedHostelId || h._id === selectedHostelId);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setShowHistory(false);
    setSelectedFile(null);
    setUploadProgress(0);
    setParseError(null);
    setRecords([]);
    setCounts({ totalExtracted: 0, validCount: 0, invalidCount: 0, duplicateCount: 0 });
    setFilterTab('all');
    setHasEdits(false);
    setImportError(null);
    setImportResult(null);
    setIdempotencyKey(`bulk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

    setHostelsLoading(true);
    adminApi
      .getHostels()
      .then((list) => {
        setHostels(list);
        if (list.length > 0) setSelectedHostelId(list[0].id || list[0]._id);
      })
      .catch(() => setHostels([]))
      .finally(() => setHostelsLoading(false));
  }, [isOpen]);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const data = await adminApi.getImportHistory();
      setHistoryList(data);
    } catch {
      setHistoryList([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleToggleHistory = () => {
    const next = !showHistory;
    setShowHistory(next);
    if (next) loadHistory();
  };

  const handleCloseWithConfirm = () => {
    if (step === 3 && hasEdits && !importResult) {
      if (!window.confirm('You have unsaved edits in the import preview. Discard and close?')) {
        return;
      }
    }
    onClose();
  };

  const handleFileSelect = (file) => {
    setParseError(null);
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setParseError('Only PDF files (.pdf) are supported.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setParseError('File size exceeds the 10 MB limit.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadAndParse = async () => {
    if (!selectedFile || !selectedHostelId) return;
    setParsing(true);
    setParseError(null);
    setUploadProgress(10);
    try {
      const data = await adminApi.parseBulkStudentPdf({
        file: selectedFile,
        hostelId: selectedHostelId,
        academicYear,
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      });
      setUploadProgress(100);
      setNumPages(data.numPages || 1);
      setRecords(data.records || []);
      setCounts({
        totalExtracted: data.totalExtracted || 0,
        validCount: data.validCount || 0,
        invalidCount: data.invalidCount || 0,
        duplicateCount: data.duplicateCount || 0,
      });
      setHasEdits(false);
      setStep(3);
    } catch (err) {
      setParseError(err.response?.data?.message || err.message || 'Failed to extract student records from PDF.');
    } finally {
      setParsing(false);
    }
  };

  const handleFieldChange = (rowNumber, field, value) => {
    setHasEdits(true);
    setRecords((prev) =>
      prev.map((r) => (r.rowNumber === rowNumber ? { ...r, [field]: value } : r))
    );
  };

  const handleRemoveRow = async (rowNumber) => {
    const remaining = records.filter((r) => r.rowNumber !== rowNumber);
    setHasEdits(true);
    await revalidateRecords(remaining);
  };

  const revalidateRecords = async (targetRecords = records) => {
    setValidating(true);
    try {
      const data = await adminApi.validateBulkStudents({
        records: targetRecords,
        hostelId: selectedHostelId,
        academicYear,
      });
      setRecords(data.records || []);
      setCounts({
        totalExtracted: data.totalExtracted || 0,
        validCount: data.validCount || 0,
        invalidCount: data.invalidCount || 0,
        duplicateCount: data.duplicateCount || 0,
      });
      setHasEdits(false);
      return data;
    } finally {
      setValidating(false);
    }
  };

  const handleProceedToConfirm = async () => {
    if (hasEdits) {
      await revalidateRecords();
    }
    setStep(4);
  };

  const handleConfirmImport = async () => {
    setImporting(true);
    setImportError(null);
    try {
      const result = await adminApi.confirmBulkStudentImport({
        records,
        hostelId: selectedHostelId,
        academicYear,
        originalFilename: selectedFile?.name || 'student-roster.pdf',
        idempotencyKey,
      });
      setImportResult(result);
      onImportSuccess?.();
    } catch (err) {
      setImportError(err.response?.data?.message || err.message || 'Bulk import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadErrorReport = () => {
    if (!importResult?.errors?.length) return;
    const header = 'Row,Student ID,Name,Email,Reason\n';
    const rows = importResult.errors
      .map((e) =>
        [e.rowNumber, e.studentId, e.name, e.email, `"${String(e.reason || '').replace(/"/g, '""')}"`].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bulk-import-errors-${importResult.batch?.batchId || 'report'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredRecords = records.filter((r) => {
    if (filterTab === 'all') return true;
    return r.validationStatus === filterTab;
  });

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleCloseWithConfirm}
      title="Bulk Import Students (PDF)"
      subtitle="Select hostel & academic year, upload a student roster PDF, review extracted records, and import"
      maxWidth={step === 3 ? 'max-w-6xl' : 'max-w-2xl'}
    >
      <div className="space-y-5">
        {/* Top bar: Stepper + Import History toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {[
              { num: 1, label: 'Hostel & Year' },
              { num: 2, label: 'Upload PDF' },
              { num: 3, label: 'Preview & Edit' },
              { num: 4, label: 'Confirm' },
            ].map((s) => (
              <span
                key={s.num}
                className={`px-2.5 py-1 rounded-full border ${
                  !showHistory && step === s.num
                    ? 'bg-blue-600 text-white border-blue-600'
                    : !showHistory && step > s.num
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                {s.num}. {s.label}
              </span>
            ))}
          </div>
          <Button size="sm" variant="outline" icon={History} onClick={handleToggleHistory}>
            {showHistory ? 'Back to Import' : 'Import History'}
          </Button>
        </div>

        {showHistory ? (
          <div className="space-y-3 max-h-[420px] overflow-y-auto">
            {historyLoading ? (
              <p className="text-sm text-slate-500 py-8 text-center">Loading import history...</p>
            ) : historyList.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No bulk import batches recorded yet.</p>
            ) : (
              historyList.map((b) => (
                <div
                  key={b.batchId}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      <span className="font-mono text-blue-600 mr-2">{b.batchId}</span>
                      {b.hostelName} ({b.academicYear})
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      File: {b.originalFilename} • By: {b.adminName} •{' '}
                      {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-semibold">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Imported: {b.importedCount}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                      Duplicates: {b.duplicateCount}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                      Failed: {b.failedCount}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : step === 1 ? (
          <div className="space-y-4">
            <Select
              label="Select Hostel"
              required
              disabled={hostelsLoading}
              value={selectedHostelId}
              onChange={(e) => setSelectedHostelId(e.target.value)}
              options={hostels.map((h) => ({
                value: h.id || h._id,
                label: `${h.name} (${h.code})`,
              }))}
            />
            <Select
              label="Select Academic Year"
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              options={ACADEMIC_YEARS.map((y) => ({ value: y, label: y }))}
            />
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
              The selected hostel (<strong>{selectedHostel?.name || '—'}</strong>) and academic year (
              <strong>{academicYear}</strong>) will be applied to all imported students unless overridden in the preview.
            </div>
            <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
              <Button variant="secondary" onClick={handleCloseWithConfirm}>
                Cancel
              </Button>
              <Button
                variant="primary"
                icon={ArrowRight}
                disabled={!selectedHostelId}
                onClick={() => setStep(2)}
              >
                Next: Upload PDF
              </Button>
            </div>
          </div>
        ) : step === 2 ? (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center bg-slate-50/70">
              <Upload className="w-10 h-10 text-blue-600 mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-800">Upload Student Roster PDF</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Multi-page text-based PDFs supported (max 10 MB). Processed locally — never sent to external services.
              </p>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
                className="block mx-auto text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
              />
            </div>

            {selectedFile && (
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-blue-600" />
                  <div>
                    <p className="font-bold text-slate-900">{selectedFile.name}</p>
                    <p className="text-slate-500">{formatBytes(selectedFile.size)}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">PDF Ready</span>
              </div>
            )}

            {parsing && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600 font-medium">
                  <span>Extracting student records across all pages...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {parseError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{parseError}</span>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-between gap-3">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(1)}>
                Back
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={handleCloseWithConfirm}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  icon={ArrowRight}
                  loading={parsing}
                  disabled={!selectedFile || parsing}
                  onClick={handleUploadAndParse}
                >
                  Extract & Preview
                </Button>
              </div>
            </div>
          </div>
        ) : step === 3 ? (
          <div className="space-y-4">
            {/* Summary Metrics & Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                {[
                  { key: 'all', label: `All (${counts.totalExtracted})`, cls: 'bg-slate-100 text-slate-800' },
                  { key: 'valid', label: `Valid (${counts.validCount})`, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                  { key: 'invalid', label: `Invalid (${counts.invalidCount})`, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
                  { key: 'duplicate', label: `Duplicates (${counts.duplicateCount})`, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFilterTab(t.key)}
                    className={`px-3 py-1.5 rounded-xl border transition-all ${t.cls} ${
                      filterTab === t.key ? 'ring-2 ring-blue-500' : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Pages parsed: {numPages}</span>
                <Button
                  size="sm"
                  variant="outline"
                  icon={RefreshCw}
                  loading={validating}
                  onClick={() => revalidateRecords()}
                >
                  Re-validate
                </Button>
              </div>
            </div>

            {/* Editable Preview Table */}
            <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-[360px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="p-2.5">Name</th>
                    <th className="p-2.5">Student ID</th>
                    <th className="p-2.5">College Email</th>
                    <th className="p-2.5">Mobile</th>
                    <th className="p-2.5">Hostel</th>
                    <th className="p-2.5">Room</th>
                    <th className="p-2.5">Guardian Name</th>
                    <th className="p-2.5">Guardian Contact</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((r) => (
                    <tr
                      key={r.rowNumber}
                      className={
                        r.validationStatus === 'invalid'
                          ? 'bg-rose-50/40'
                          : r.validationStatus === 'duplicate'
                          ? 'bg-amber-50/40'
                          : 'bg-white'
                      }
                    >
                      {[
                        ['name', 'w-32'],
                        ['studentId', 'w-24 font-mono'],
                        ['email', 'w-44'],
                        ['mobile', 'w-28 font-mono'],
                        ['hostel', 'w-36'],
                        ['room', 'w-20'],
                        ['parentName', 'w-32'],
                        ['parentPhone', 'w-28 font-mono'],
                      ].map(([field, widthCls]) => (
                        <td key={field} className="p-1.5">
                          <input
                            type="text"
                            value={r[field] || ''}
                            onChange={(e) => handleFieldChange(r.rowNumber, field, e.target.value)}
                            className={`${widthCls} px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500`}
                          />
                        </td>
                      ))}
                      <td className="p-2 min-w-[160px]">
                        {r.validationStatus === 'valid' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Valid
                          </span>
                        ) : r.validationStatus === 'duplicate' ? (
                          <div className="text-amber-800">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 font-semibold">
                              <AlertTriangle className="w-3 h-3" /> Duplicate
                            </span>
                            <p className="text-[10px] mt-0.5">{r.duplicateReason}</p>
                          </div>
                        ) : (
                          <div className="text-rose-800">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 font-semibold">
                              <XCircle className="w-3 h-3" /> Invalid
                            </span>
                            <p className="text-[10px] mt-0.5">{r.errors?.join('; ')}</p>
                          </div>
                        )}
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(r.rowNumber)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          title="Remove row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-between gap-3">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(2)}>
                Back
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={handleCloseWithConfirm}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  icon={ArrowRight}
                  disabled={records.length === 0 || validating}
                  onClick={handleProceedToConfirm}
                >
                  Continue to Confirmation
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {!importResult ? (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 block">Selected Hostel</span>
                    <strong className="text-slate-900">{selectedHostel?.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Academic Year</span>
                    <strong className="text-slate-900">{academicYear}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Total Extracted</span>
                    <strong className="text-slate-900">{counts.totalExtracted}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Students Ready for Import</span>
                    <strong className="text-emerald-700 text-sm">{counts.validCount}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Skipped Duplicates</span>
                    <strong className="text-amber-700">{counts.duplicateCount}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Invalid Records (Skipped)</span>
                    <strong className="text-rose-700">{counts.invalidCount}</strong>
                  </div>
                </div>

                {importError && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    {importError}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex justify-between gap-3">
                  <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(3)}>
                    Back to Preview
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={handleCloseWithConfirm}>
                      Cancel
                    </Button>
                    <Button
                      variant="success"
                      loading={importing}
                      disabled={counts.validCount === 0 || importing}
                      onClick={handleConfirmImport}
                    >
                      Import Valid Students ({counts.validCount})
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h4 className="text-base font-bold text-emerald-900">Bulk Import Complete</h4>
                  <p className="text-xs text-emerald-800">
                    Batch ID: <strong className="font-mono">{importResult.batch?.batchId}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <span className="text-emerald-700 block">Successfully Imported</span>
                    <strong className="text-lg text-emerald-900">{importResult.importedCount}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <span className="text-amber-700 block">Skipped Duplicates</span>
                    <strong className="text-lg text-amber-900">{importResult.duplicateCount}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                    <span className="text-rose-700 block">Failed Records</span>
                    <strong className="text-lg text-rose-900">{importResult.failedCount}</strong>
                  </div>
                </div>

                {importResult.errors?.length > 0 && (
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" icon={Download} onClick={handleDownloadErrorReport}>
                      Download Error Report (CSV)
                    </Button>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <Button variant="primary" onClick={onClose}>
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </BaseModal>
  );
};
