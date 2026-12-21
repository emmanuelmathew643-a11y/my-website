import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import uploadImages from '../utils/upload';
import {
  GraduationCap,
  Tag,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Clock,
  Loader2,
  AlertCircle,
  Upload,
  X,
  XCircle,
  RefreshCw
} from 'lucide-react';

const verificationTypes = [
  {
    type: 'student',
    title: 'Student / Normal User',
    icon: GraduationCap,
    color: 'text-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-900/30',
    border: 'border-blue-200 dark:border-blue-800',
    ring: 'ring-blue-200 dark:ring-blue-800',
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    desc: 'For students and regular users. Browse housing, marketplace, and connect with the community.',
    features: ['Browse & save listings', 'Join communities', 'Use budgeting & payment tools', 'Access services'],
  },
  {
    type: 'seller',
    title: 'Verified Seller',
    icon: Tag,
    color: 'text-orange-600',
    bg: 'bg-orange-50 dark:bg-orange-900/30',
    border: 'border-orange-200 dark:border-orange-800',
    ring: 'ring-orange-200 dark:ring-orange-800',
    badge: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
    desc: 'For users who want to sell products in the Marketplace. Get a verified badge buyers can trust.',
    features: ['List products for sale', 'Verified seller badge', 'Manage your listings', 'Contact buyers directly'],
  },
  {
    type: 'agent',
    title: 'Verified Agent',
    icon: Building2,
    color: 'text-purple-600',
    bg: 'bg-purple-50 dark:bg-purple-900/30',
    border: 'border-purple-200 dark:border-purple-800',
    ring: 'ring-purple-200 dark:ring-purple-800',
    badge: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
    desc: 'For housing agents and property owners. List houses and get a trusted verified agent badge.',
    features: ['List houses & properties', 'Verified agent badge', 'Manage your listings', 'Receive tenant inquiries'],
  },
];

// The real-life information a reviewer needs for each type
const TYPE_FIELDS = {
  student: [
    { name: 'full_name', label: 'Full name (as on your ID)', required: true, placeholder: 'e.g. Alice Uwimana' },
    { name: 'university', label: 'University / Institution', required: true, placeholder: 'e.g. University of Rwanda' },
    { name: 'student_id', label: 'Student ID number', required: true, placeholder: 'e.g. 2023/BCS/045' },
    { name: 'national_id', label: 'National ID number', required: false, placeholder: 'National ID (optional)' },
    { name: 'phone', label: 'Phone number', required: false, placeholder: '+250 7xx xxx xxx' },
  ],
  seller: [
    { name: 'full_name', label: 'Full name (as on your ID)', required: true, placeholder: 'e.g. Eric Nkurunziza' },
    { name: 'national_id', label: 'National ID number', required: true, placeholder: '16-digit National ID' },
    { name: 'phone', label: 'Phone number', required: true, placeholder: '+250 7xx xxx xxx' },
    { name: 'business_name', label: 'Business / shop name', required: false, placeholder: 'e.g. Eric Electronics' },
  ],
  agent: [
    { name: 'full_name', label: 'Full name (as on your ID)', required: true, placeholder: 'e.g. Jean Bosco' },
    { name: 'national_id', label: 'National ID number', required: true, placeholder: '16-digit National ID' },
    { name: 'phone', label: 'Phone number', required: true, placeholder: '+250 7xx xxx xxx' },
    { name: 'agency_name', label: 'Agency / company name', required: true, placeholder: 'e.g. Kigali Homes Agency' },
    { name: 'tin', label: 'TIN / RDB registration number', required: false, placeholder: 'e.g. 102345678' },
  ],
};

const DETAIL_LABELS = {
  full_name: 'Full name',
  university: 'University',
  student_id: 'Student ID',
  national_id: 'National ID',
  phone: 'Phone',
  business_name: 'Business name',
  agency_name: 'Agency name',
  tin: 'TIN / RDB number',
};

const typeMeta = (type) => verificationTypes.find((v) => v.type === type);

export default function Verification() {
  const { user, requestVerification, refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [verification, setVerification] = useState(null);
  const [latestRequest, setLatestRequest] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Request form
  const [formType, setFormType] = useState(null);
  const [details, setDetails] = useState({});
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadStatus = async () => {
    try {
      const res = await api.get('/verification/my');
      if (res.data.success) {
        setVerification(res.data.data.verification);
        setLatestRequest(res.data.data.latestRequest);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadStatus(); }, []);

  const openForm = (type) => {
    setFormType(type);
    setFormError('');
    setFiles([]);
    const prefill = { full_name: user?.name || '', university: user?.university || '', phone: user?.phone || '' };
    setDetails(prefill);
  };

  const closeForm = () => {
    setFormType(null);
    setFormError('');
    setFiles([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const fields = TYPE_FIELDS[formType] || [];
    const missing = fields.filter((f) => f.required && !String(details[f.name] || '').trim());
    if (missing.length) {
      setFormError(`Please fill in: ${missing.map((f) => f.label).join(', ')}.`);
      return;
    }
    if (files.length === 0) {
      setFormError('Please upload at least one supporting document (a clear photo of your ID).');
      return;
    }

    setSubmitting(true);
    try {
      const documents = await uploadImages(files);
      await requestVerification({ type: formType, details, documents });
      closeForm();
      setSuccess('Verification request submitted. An admin will review your documents shortly.');
      await loadStatus();
      await refreshUser();
    } catch (err) {
      setFormError(err.message || 'Could not submit your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!latestRequest) return;
    setCancelling(true);
    try {
      await api.delete(`/verification/request/${latestRequest.id}`);
      setSuccess('Your pending request was cancelled. You can submit new details.');
      await loadStatus();
      await refreshUser();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not cancel the request.');
    } finally {
      setCancelling(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadStatus();
    await refreshUser();
    setRefreshing(false);
  };

  const isVerified = verification?.status === 'verified';
  const currentType = isVerified ? verification?.type : null;
  const isPending = latestRequest?.status === 'pending';
  const isRejected = latestRequest?.status === 'rejected';
  const meta = typeMeta(currentType);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto flex items-center justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Account Verification</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Submit your details and documents. An admin reviews every request before your badge is issued.
        </p>
      </div>

      {/* Messages */}
      {success && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Current status */}
      {isVerified && meta && (
        <div className="flex items-center gap-3 p-4 bg-white dark:bg-slate-800 rounded-2xl border border-emerald-100 dark:border-emerald-900 shadow-sm">
          <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-slate-800 dark:text-white">
              Verified as: {meta.title}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              Approved {verification?.verified_at ? new Date(verification.verified_at).toLocaleDateString() : 'recently'}
            </p>
          </div>
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${meta.badge}`}>
            {currentType}
          </span>
        </div>
      )}

      {isPending && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800 space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">Under review</p>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                Your {latestRequest?.type} verification request is awaiting admin approval.
                {latestRequest?.submitted_at ? ` Submitted ${new Date(latestRequest.submitted_at).toLocaleDateString()}.` : ''}
              </p>
            </div>
          </div>

          {latestRequest?.details && (
            <div className="bg-white/70 dark:bg-slate-900/40 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
              {Object.entries(latestRequest.details).map(([k, v]) => (
                v ? (
                  <div key={k} className="flex justify-between gap-2 text-[11px]">
                    <span className="text-slate-400">{DETAIL_LABELS[k] || k}</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200 text-right truncate">{v}</span>
                  </div>
                ) : null
              ))}
              <div className="flex justify-between gap-2 text-[11px]">
                <span className="text-slate-400">Documents</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {(latestRequest.documents || []).length} file(s)
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 hover:bg-amber-100/50 disabled:opacity-60"
            >
              {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Check status
            </button>
            <button
              onClick={handleCancelRequest}
              disabled={cancelling}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60"
            >
              {cancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
              Cancel request
            </button>
          </div>
        </div>
      )}

      {isRejected && (
        <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-800">
          <div className="p-2 rounded-xl bg-red-100 dark:bg-red-900/40 text-red-600 shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">Your last request was not approved</p>
            <p className="text-[11px] text-red-700 dark:text-red-400 mt-0.5">
              {latestRequest?.rejection_reason || 'The submitted documents could not be verified.'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              You can correct the information and submit a new request below.
            </p>
          </div>
        </div>
      )}

      {/* Type cards — hidden while a request is pending */}
      {!isPending && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {verificationTypes.map((v) => {
              const Icon = v.icon;
              const isActive = currentType === v.type;
              return (
                <div
                  key={v.type}
                  className={`bg-white dark:bg-slate-800 rounded-2xl border-2 ${
                    isActive ? `${v.border} ring-2 ${v.ring}` : 'border-slate-100 dark:border-slate-700'
                  } shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col`}
                >
                  <div className={`p-3 rounded-xl ${v.bg} ${v.color} w-fit mb-4`}>
                    <Icon className="w-6 h-6" />
                  </div>

                  <h3 className="text-sm font-bold text-slate-800 dark:text-white">{v.title}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">{v.desc}</p>

                  <ul className="mt-4 space-y-1.5 flex-1">
                    {v.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => openForm(v.type)}
                    disabled={isActive}
                    className={`mt-5 w-full py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-700 text-slate-500 cursor-default'
                        : `${v.bg} ${v.color} hover:opacity-80`
                    } disabled:opacity-50`}
                  >
                    {isActive ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Current Verification
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        Apply as {v.title.split(' ')[0]}
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* How it works */}
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-2xl p-5 border border-blue-100 dark:border-blue-800">
            <h4 className="text-sm font-bold text-blue-900 dark:text-blue-300 flex items-center gap-2">
              <Clock className="w-4 h-4" /> How verification works
            </h4>
            <ol className="text-[12px] text-blue-700 dark:text-blue-400 mt-2 leading-relaxed space-y-1 list-decimal list-inside">
              <li>Choose the account type that matches how you use Student Hub Rwanda.</li>
              <li>Enter your real details and upload a clear photo of your ID or student card.</li>
              <li>An admin reviews your documents and approves or rejects the request.</li>
              <li>Once approved, your verified badge appears next to your name on listings and your profile.</li>
            </ol>
          </div>
        </>
      )}

      {/* Request form modal */}
      {formType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-7 my-8 border border-slate-100 dark:border-slate-700 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Apply as {typeMeta(formType)?.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  These details are reviewed by an admin and kept private.
                </p>
              </div>
              <button onClick={closeForm} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="flex items-center gap-2 p-2.5 mb-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-[11px]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {(TYPE_FIELDS[formType] || []).map((field) => (
                <div key={field.name}>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    value={details[field.name] || ''}
                    onChange={(e) => setDetails((d) => ({ ...d, [field.name]: e.target.value }))}
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
                  />
                </div>
              ))}

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Supporting documents <span className="text-red-500">*</span>
                </label>
                <label className="flex flex-col items-center justify-center gap-1.5 p-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer hover:border-blue-400 dark:hover:border-blue-600 transition">
                  <Upload className="w-5 h-5 text-slate-400" />
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                    Upload a clear photo of your ID / student card (JPG, PNG — up to 5MB each)
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setFiles(Array.from(e.target.files || []))}
                  />
                </label>
                {files.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {files.map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span className="truncate">{f.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {submitting ? (<><Loader2 className="w-3.5 h-3.5 animate-spin" /> Submitting...</>) : 'Submit for review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
