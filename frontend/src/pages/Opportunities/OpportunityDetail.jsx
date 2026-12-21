import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { usePremium } from '../../hooks/usePremium';
import { useFavorites } from '../../hooks/useFavorites';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import {
  ArrowLeft,
  Award,
  Building,
  MapPin,
  Clock,
  Send,
  CheckCircle,
  FileText,
  Mail,
  Trash2,
  Heart,
  ExternalLink
} from 'lucide-react';

export default function OpportunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { requirePremium, PremiumModal } = usePremium();
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [opp, setOpp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [coverLetter, setCoverLetter] = useState('I am an eager undergraduate student interested in applying for this position to contribute my skills and gain practical industry experience.');
  const [resumeLink, setResumeLink] = useState('https://linkedin.com/in/student-profile');
  const [applying, setApplying] = useState(false);
  const [appliedSuccess, setAppliedSuccess] = useState(false);

  useEffect(() => {
    const fetchOpp = async () => {
      try {
        const res = await api.get(`/opportunities/${id}`);
        if (res.data.success) {
          setOpp(res.data.data);
          if (res.data.data.has_applied) {
            setAppliedSuccess(true);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchOpp();
  }, [id]);

  const handleApply = async (e) => {
    e.preventDefault();
    setApplying(true);
    try {
      const res = await api.post(`/opportunities/${id}/apply`, {
        cover_letter: coverLetter,
        resume_link: resumeLink,
      });
      if (res.data.success) {
        setAppliedSuccess(true);
        setTimeout(() => {
          setApplyModalOpen(false);
        }, 1500);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit application');
    } finally {
      setApplying(false);
    }
  };

  const handleDelete = () => {
    requirePremium(async () => {
      if (!(await confirm({ title: 'Delete opportunity', message: 'Delete this opportunity listing?', tone: 'danger' }))) return;
      try {
        await api.delete(`/opportunities/${id}`);
        toast.success('Opportunity deleted.');
        navigate('/opportunities');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to delete listing');
      }
    });
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading opportunity...</div>;
  }

  if (!opp) {
    return <div className="p-12 text-center">Opportunity not found.</div>;
  }

  const isPoster = user?.id === opp.user_id;

  let images = [];
  try {
    images = typeof opp.images === 'string' ? JSON.parse(opp.images) : opp.images;
    if (!Array.isArray(images)) images = [];
  } catch (e) {
    images = [];
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/opportunities')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Opportunities</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={(e) => toggleFavorite(e, id, 'opportunity')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${
              favoriteIds.has(id)
                ? 'bg-red-50 dark:bg-red-950/30 text-red-600 border-red-200'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${favoriteIds.has(id) ? 'fill-red-500 text-red-500' : ''}`} />
            <span>{favoriteIds.has(id) ? 'Saved' : 'Save'}</span>
          </button>
          {isPoster && (
            <button
              onClick={handleDelete}
              className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg flex items-center gap-1.5 transition-colors border border-red-200"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Role</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        {images.length > 0 && (
          <div className="rounded-2xl overflow-hidden aspect-[16/9] sm:aspect-[21/9] bg-slate-100 dark:bg-slate-900">
            <img src={images[0]} alt={opp.title} className="w-full h-full object-cover" />
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white font-black flex items-center justify-center text-2xl shadow-md">
              {opp.company.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase bg-blue-100 dark:bg-blue-950/40 text-blue-600 rounded">
                {opp.type}
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                {opp.title}
              </h1>
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{opp.company}</p>
            </div>
          </div>

          <div className="text-right self-start sm:self-auto">
            {opp.salary && (
              <div className="text-base font-extrabold text-emerald-600">
                {opp.salary}
              </div>
            )}
            <div className="text-xs text-slate-400 mt-1 flex items-center sm:justify-end gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span>Deadline: {opp.deadline || 'Open'}</span>
            </div>
          </div>
        </div>

        {/* Specs bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 border-y border-slate-100 dark:border-slate-700/80 text-xs">
          <div>
            <span className="text-slate-400">Location</span>
            <p className="font-semibold text-slate-800 dark:text-white mt-0.5">{opp.location}</p>
          </div>
          <div>
            <span className="text-slate-400">Work Mode</span>
            <p className="font-semibold text-slate-800 dark:text-white mt-0.5">
              {opp.remote_possible ? 'Remote Possible' : 'On-site'}
            </p>
          </div>
          <div>
            <span className="text-slate-400">Role Type</span>
            <p className="font-semibold text-slate-800 dark:text-white mt-0.5">{opp.type}</p>
          </div>
          <div>
            <span className="text-slate-400">Application Status</span>
            <p className="font-semibold text-blue-600 mt-0.5">Actively Recruiting</p>
          </div>
        </div>

        {/* Description */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2 uppercase tracking-wider">
            Job / Internship Description
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {opp.description}
          </p>
        </div>

        {/* Requirements */}
        {opp.requirements && (
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2 uppercase tracking-wider">
              Qualifications & Requirements
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {opp.requirements}
            </p>
          </div>
        )}

        {/* Apply CTA Bar */}
        <div className="p-6 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">Ready to kickstart your career?</h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {opp.external_url
                ? `Apply through Student Hub or directly on ${opp.company}'s official page.`
                : `Direct student application to ${opp.company}.`}
            </p>
          </div>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {opp.external_url && (
              <a
                href={opp.external_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 font-bold text-xs rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/40 transition flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Official Application Page</span>
              </a>
            )}

            {appliedSuccess ? (
              <div className="px-5 py-2.5 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl flex items-center justify-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Application Submitted!</span>
              </div>
            ) : (
              <button
                onClick={() => setApplyModalOpen(true)}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/20 transition flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>Apply for this Position</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Apply Modal */}
      {applyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Apply to {opp.company}</h3>
            <p className="text-xs text-slate-400">Your student profile will be sent to the hiring team.</p>

            {appliedSuccess ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
                <h4 className="font-bold text-slate-800 dark:text-white">Applied Successfully!</h4>
                <p className="text-xs text-slate-500">Good luck! The employer will contact your email.</p>
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Short Cover Letter / Introduction
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    LinkedIn / Portfolio / CV Link
                  </label>
                  <input
                    type="url"
                    required
                    value={resumeLink}
                    onChange={(e) => setResumeLink(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setApplyModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={applying}
                    className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md disabled:opacity-50"
                  >
                    {applying ? 'Submitting...' : 'Submit Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {PremiumModal}
    </div>
  );
}
