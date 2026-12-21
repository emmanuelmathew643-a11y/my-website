import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { usePremium } from '../../hooks/usePremium';
import { useFavorites } from '../../hooks/useFavorites';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import ReportModal from '../../components/ReportModal';
import {
  ArrowLeft,
  MapPin,
  Heart,
  Phone,
  Mail,
  ShoppingCart,
  Trash2,
  Flag,
  Edit2,
  X
} from 'lucide-react';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { marketplaceCategories } = useSettings();
  const toast = useToast();
  const confirm = useConfirm();
  const { requirePremium, PremiumModal } = usePremium();
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    price: '',
    category: 'Electronics',
    condition: 'Used - Good',
    location: '',
    status: 'available',
    description: '',
    contact_phone: '',
    contact_email: '',
  });

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await api.get(`/marketplace/${id}`);
        if (res.data.success) {
          setProduct(res.data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  const openEditModal = () => {
    if (!product) return;
    setEditForm({
      title: product.title || '',
      price: product.price || '',
      category: product.category || marketplaceCategories?.[0] || 'Electronics',
      condition: product.condition || 'Used - Good',
      location: product.location || '',
      status: product.status || 'available',
      description: product.description || '',
      contact_phone: product.contact_phone || '',
      contact_email: product.contact_email || '',
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const res = await api.put(`/marketplace/${id}`, {
        ...editForm,
        price: Number(editForm.price),
      });
      if (res.data.success) {
        setProduct((prev) => ({ ...prev, ...res.data.data }));
        setEditOpen(false);
        toast.success('Product updated!');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update product');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = () => {
    requirePremium(async () => {
      if (!(await confirm({ title: 'Delete listing', message: 'Are you sure you want to delete this listing?', tone: 'danger' }))) return;
      try {
        await api.delete(`/marketplace/${id}`);
        toast.success('Product deleted.');
        navigate('/marketplace');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to delete listing');
      }
    });
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading product details...</div>;
  }

  if (!product) {
    return (
      <div className="p-12 text-center">
        <h2 className="text-xl font-bold">Product not found</h2>
        <Link to="/marketplace" className="text-blue-600 mt-2 inline-block">Return to Marketplace</Link>
      </div>
    );
  }

  const isOwner = user?.id === product.user_id;

  let images = [];
  try {
    images = typeof product.images === 'string' ? JSON.parse(product.images) : product.images;
    if (!Array.isArray(images)) images = [];
  } catch (e) {
    images = [];
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/marketplace')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={(e) => toggleFavorite(e, id, 'marketplace')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${
              favoriteIds.has(id)
                ? 'bg-red-50 dark:bg-red-950/30 text-red-600 border-red-200'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${favoriteIds.has(id) ? 'fill-red-500 text-red-500' : ''}`} />
            <span>{favoriteIds.has(id) ? 'Saved' : 'Save'}</span>
          </button>
          {!isOwner && (
            <button
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-200 transition"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Report</span>
            </button>
          )}
          {isOwner && (
            <>
              <button
                onClick={openEditModal}
                className="px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg flex items-center gap-1.5 transition-colors border border-blue-200 dark:border-blue-800"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                onClick={handleDelete}
                className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg flex items-center gap-1.5 transition-colors border border-red-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Listing</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-2">
        {/* Left image banner */}
        <div className="relative min-h-[300px] md:min-h-full bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-700 flex items-center justify-center p-8 overflow-hidden">
          {images.length > 0 ? (
            <img
              src={images[Math.min(activeImage, images.length - 1)]}
              alt={product.title}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <ShoppingCart className="w-28 h-28 text-slate-500 stroke-[1]" />
          )}
          <div className="absolute top-4 left-4 px-3 py-1 bg-purple-600 text-white text-xs font-bold rounded-lg uppercase">
            {product.category}
          </div>
          <button
            onClick={(e) => toggleFavorite(e, id, 'marketplace')}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm text-slate-700 dark:text-slate-200 hover:text-red-500 transition-colors shadow-sm"
          >
            <Heart className={`w-4 h-4 ${favoriteIds.has(id) ? 'fill-red-500 text-red-500' : ''}`} />
          </button>
          {images.length > 1 && (
            <div className="absolute bottom-3 left-3 right-3 flex gap-2 overflow-x-auto">
              {images.map((src, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`flex-shrink-0 w-14 h-11 rounded-md overflow-hidden border-2 transition ${
                    activeImage === idx
                      ? 'border-white'
                      : 'border-white/30 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={src} alt={`${product.title} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right details */}
        <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                <MapPin className="w-3.5 h-3.5 text-blue-500" />
                <span>{product.location || 'Kigali, Rwanda'}</span>
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {product.title}
              </h1>
              <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-2">
                {Number(product.price).toLocaleString()} RWF
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-700 pt-4">
              <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">Description</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>

            {/* Seller profile */}
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-sm">
                {product.seller_name ? product.seller_name.slice(0, 2).toUpperCase() : 'ST'}
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {product.seller_name || 'Student Seller'}
                </h4>
                <p className="text-[11px] text-slate-400">Verified Student Member</p>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <a
                href={`tel:${product.contact_phone || '+250788000000'}`}
                className="py-2.5 px-4 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-white text-xs font-semibold rounded-xl text-center flex items-center justify-center gap-1.5 transition"
              >
                <Phone className="w-3.5 h-3.5 text-blue-500" />
                <span>Call Seller</span>
              </a>
              <a
                href={`mailto:${product.contact_email || 'student@rwanda.ac.rw'}`}
                className="py-2.5 px-4 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-white text-xs font-semibold rounded-xl text-center flex items-center justify-center gap-1.5 transition"
              >
                <Mail className="w-3.5 h-3.5 text-blue-500" />
                <span>Email</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Edit Product Listing</h3>
              <button type="button" onClick={() => setEditOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Price (RWF)</label>
                  <input
                    type="number"
                    required
                    value={editForm.price}
                    onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  >
                    {(marketplaceCategories || ['Electronics', 'Books', 'Furniture', 'Clothing', 'Stationery', 'Appliances', 'Other']).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Condition</label>
                  <select
                    value={editForm.condition}
                    onChange={(e) => setEditForm({ ...editForm, condition: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  >
                    {['New', 'Used - Like New', 'Used - Good', 'Used - Fair'].map((cond) => (
                      <option key={cond} value={cond}>{cond}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Location</label>
                  <input
                    type="text"
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Availability</label>
                  {['available', 'active', 'published', 'sold'].includes(product.status || 'available') ? (
                    <select
                      value={['active', 'published'].includes(editForm.status) ? 'available' : editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    >
                      <option value="available">Available</option>
                      <option value="sold">Sold</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      disabled
                      value={product.status || 'pending'}
                      className="w-full px-3 py-2 text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-400 capitalize"
                    />
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={editForm.contact_phone}
                    onChange={(e) => setEditForm({ ...editForm, contact_phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={editForm.contact_email}
                    onChange={(e) => setEditForm({ ...editForm, contact_email: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl disabled:opacity-50"
                >
                  {savingEdit ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        itemId={id}
        itemType="marketplace"
        itemTitle={product.title}
      />
      {PremiumModal}
    </div>
  );
}
