import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { uploadImages } from '../../utils/upload';
import { usePremium } from '../../hooks/usePremium';
import { useToast } from '../Admin/components/AdminUI';
import { ArrowLeft, Plus, Crown, Lock, Sparkles, ImagePlus } from 'lucide-react';

export default function AddOpportunity() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isPremium, PremiumModal, openPremium } = usePremium();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    company: '',
    description: '',
    type: 'Internship',
    location: 'Kigali',
    remote_possible: false,
    deadline: '2025-11-30',
    requirements: '',
    salary: '150,000 RWF/month',
    contact_email: '',
    external_url: '',
  });

  const types = ['Scholarship', 'Internship', 'Part-time', 'Full-time', 'Contract', 'Volunteer'];

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files || []));
  };

  if (!isPremium) {
    return (
      <div className="max-w-xl mx-auto space-y-6">
        <button
          onClick={() => navigate('/opportunities')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Opportunities</span>
        </button>

        <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 sm:p-12 border border-slate-100 dark:border-slate-700 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
            <Crown className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Premium Feature Locked</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Posting opportunities is exclusive to Premium members. Upgrade now to share internships, jobs, and roles with students across Rwanda.
          </p>
          <button
            onClick={openPremium}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-amber-500/30 transition"
          >
            <Sparkles className="w-4 h-4" />
            Upgrade to Premium
          </button>
          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <Lock className="w-3 h-3" />
            <span>Premium also unlocks Housing, Marketplace & Sales listings</span>
          </div>
        </div>
        {PremiumModal}
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const urls = await uploadImages(files);
      const payload = { ...formData };
      if (urls.length > 0) {
        payload.images = urls;
      }
      const res = await api.post('/opportunities', payload);
      if (res.data.success) {
        if (res.data.data?.status === 'pending') {
          toast.success('Opportunity submitted! It will appear to other students once an admin approves it.');
        }
        navigate(`/opportunities/${res.data.data.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to post opportunity');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/opportunities')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Opportunities</span>
      </button>

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Post Student Opportunity 💼</h1>
          <p className="text-xs text-slate-500 mt-1">
            Advertise an internship, campus role, or junior position to Rwandan university students.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Job / Role Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Junior Frontend Developer Intern"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Company / Organization
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Tech Rwanda, Irembo..."
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Opportunity Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              >
                {types.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Location
              </label>
              <input
                type="text"
                placeholder="Kigali, Nationwide..."
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Stipend / Salary
              </label>
              <input
                type="text"
                placeholder="e.g. 150,000 RWF/mo"
                value={formData.salary}
                onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Application Deadline
              </label>
              <input
                type="date"
                value={formData.deadline}
                onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={formData.remote_possible}
                  onChange={(e) => setFormData({ ...formData, remote_possible: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>Remote / Hybrid Eligible</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Description & Responsibilities
            </label>
            <textarea
              rows={4}
              required
              placeholder="Outline daily tasks, learning outcomes, team culture..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Key Requirements & Qualifications
            </label>
            <textarea
              rows={3}
              placeholder="Required course of study, technical skills, languages..."
              value={formData.requirements}
              onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
              className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Official Application Link (optional)
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={formData.external_url}
              onChange={(e) => setFormData({ ...formData, external_url: e.target.value })}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              If this opportunity comes from an external source (e.g. a company careers page or scholarship portal), paste the link here so students can apply directly.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-2">
              Images (optional, up to 6)
            </label>
            <label
              htmlFor="opportunity-images"
              className="flex flex-col items-center justify-center w-full p-6 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-2xl bg-slate-50 dark:bg-slate-900 cursor-pointer hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-slate-800 transition"
            >
              <ImagePlus className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Click to upload images
              </span>
              <span className="text-[11px] text-slate-400 mt-1">
                JPG, PNG, WEBP or GIF — max 5MB each
              </span>
              <input
                id="opportunity-images"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {previews.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-3">
                {previews.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
                  >
                    <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{loading ? 'Submitting...' : 'Post Opportunity'}</span>
          </button>
        </form>
      </div>
      {PremiumModal}
    </div>
  );
}
