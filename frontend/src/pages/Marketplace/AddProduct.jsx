import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { uploadImages } from '../../utils/upload';
import { usePremium } from '../../hooks/usePremium';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../Admin/components/AdminUI';
import { ArrowLeft, Plus, Crown, Lock, Sparkles, ImagePlus } from 'lucide-react';

export default function AddProduct() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isPremium, PremiumModal, openPremium } = usePremium();
  const { marketplaceCategories } = useSettings();
  const categories = marketplaceCategories?.length
    ? marketplaceCategories
    : ['Electronics', 'Books', 'Furniture', 'Clothing', 'Stationery', 'Appliances', 'Other'];
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: categories[0] || 'Electronics',
    condition: 'Used - Good',
    location: 'Kigali',
    contact_phone: '+250 788 ',
    contact_email: '',
  });

  const conditions = ['New', 'Used - Like New', 'Used - Good', 'Used - Fair'];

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
          onClick={() => navigate('/marketplace')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </button>

        <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 sm:p-12 border border-slate-100 dark:border-slate-700 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
            <Crown className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Premium Feature Locked</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Listing products in the Marketplace is exclusive to Premium members. Upgrade now to sell your items to students across Rwanda.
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
            <span>Premium also unlocks Housing, Opportunities & Sales listings</span>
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
      const res = await api.post('/marketplace', {
        ...formData,
        price: Number(formData.price),
        images: urls,
      });
      if (res.data.success) {
        if (res.data.data?.status === 'pending') {
          toast.success('Item submitted! It will appear to other students once an admin approves it.');
        }
        navigate(`/marketplace/${res.data.data.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to list product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/marketplace')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Marketplace</span>
      </button>

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">List Item for Sale 🏷️</h1>
          <p className="text-xs text-slate-500 mt-1">Sell your secondhand books, tech, or furniture to students.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Item Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. HP Pavilion Laptop 8GB RAM"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Condition
              </label>
              <select
                value={formData.condition}
                onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              >
                {conditions.map((cond) => (
                  <option key={cond} value={cond}>{cond}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Price (RWF)
              </label>
              <input
                type="number"
                required
                placeholder="450000"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Location
              </label>
              <input
                type="text"
                placeholder="Kigali, Huye..."
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Description & Specifications
            </label>
            <textarea
              rows={4}
              required
              placeholder="Provide condition details, how long it has been used, what is included in the package..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-2">
              Photos (up to 6)
            </label>
            <label
              htmlFor="product-images"
              className="flex flex-col items-center justify-center w-full p-6 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-2xl bg-slate-50 dark:bg-slate-900 cursor-pointer hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-slate-800 transition"
            >
              <ImagePlus className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Click to upload photos
              </span>
              <span className="text-[11px] text-slate-400 mt-1">
                JPG, PNG, WEBP or GIF — max 5MB each
              </span>
              <input
                id="product-images"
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                MoMo / Contact Phone
              </label>
              <input
                type="text"
                placeholder="+250 788 000 000"
                value={formData.contact_phone}
                onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Contact Email
              </label>
              <input
                type="email"
                placeholder="student@example.ac.rw"
                value={formData.contact_email}
                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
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
            <span>{loading ? 'Submitting...' : 'Post Item on Marketplace'}</span>
          </button>
        </form>
      </div>
      {PremiumModal}
    </div>
  );
}
