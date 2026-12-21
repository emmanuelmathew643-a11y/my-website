import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { uploadAdminImages } from '../../utils/upload';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, Pagination, useToast, useConfirm } from './components/AdminUI';
import { ShoppingBag, Trash2, CheckCircle, Ban, AlertTriangle, Layers, Plus, X, ImagePlus } from 'lucide-react';

const INPUT_CLS = 'w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500';
const LABEL_CLS = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

const EMPTY_FORM = {
  title: '',
  category: '',
  price: '',
  condition: 'New',
  location: '',
  description: '',
  contact_phone: '',
  featured: false,
};

export default function AdminMarketplace() {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [activeTab, setActiveTab] = useState('items'); // 'items' | 'categories' | 'reported'

  // Custom categories list (loaded from backend)
  const [categories, setCategories] = useState([]);
  const [newCat, setNewCat] = useState('');
  const [reports, setReports] = useState([]);

  // Create product modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const urls = imageFiles.map((f) => URL.createObjectURL(f));
    setImagePreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [imageFiles]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/marketplace', { params: { search, category, page } });
      if (res.data.success) {
        setItems(res.data.data.products);
        setPages(res.data.data.pages);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchCategories = async () => {
    try {
      const res = await adminApi.get('/categories');
      if (res.data.success) setCategories(res.data.data.categories || []);
    } catch (err) { console.error(err); }
  };

  const fetchReports = async () => {
    try {
      const res = await adminApi.get('/reports', { params: { status: 'pending', type: 'marketplace' } });
      if (res.data.success) setReports(res.data.data.reports || []);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchData(); }, [search, category, page]);
  useEffect(() => { fetchCategories(); }, []);
  useEffect(() => { if (activeTab === 'reported') fetchReports(); }, [activeTab]);

  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : '');

  const handleStatus = async (id, s) => {
    try { await adminApi.put(`/marketplace/${id}/status`, { status: s }); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete product', message: 'Permanently delete this product?', tone: 'danger' }))) return;
    try { await adminApi.delete(`/marketplace/${id}`); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCat.trim()) return;
    try {
      await adminApi.post('/categories', { name: newCat.trim() });
      setNewCat('');
      await fetchCategories();
      toast.success('Marketplace category created successfully!');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleDeleteCategory = async (name) => {
    try {
      await adminApi.delete(`/categories/${encodeURIComponent(name)}`);
      await fetchCategories();
      toast.success('Category deleted.');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleDismissReport = async (id) => {
    try {
      await adminApi.put(`/reports/${id}/status`, { status: 'resolved' });
      await fetchReports();
      toast.success('Report dismissed.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleRemoveReported = async (r) => {
    try {
      await adminApi.delete(`/marketplace/${r.item_id}`);
      await adminApi.put(`/reports/${r.id}/status`, { status: 'resolved', action_note: 'Item removed' });
      await fetchReports();
      fetchData();
      toast.success('Reported item removed and report resolved.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  // ── Create Product ──────────────────────────────────────────────
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!createForm.title.trim() || !createForm.price) {
      toast.error('Title and price are required.');
      return;
    }
    setCreating(true);
    try {
      const uploadedUrls = imageFiles.length > 0 ? await uploadAdminImages(imageFiles) : [];
      await adminApi.post('/marketplace', {
        ...createForm,
        price: Number(createForm.price),
        images: uploadedUrls,
        status: 'available',
      });
      toast.success('Product listed on marketplace successfully!');
      setShowCreate(false);
      setCreateForm(EMPTY_FORM);
      setImageFiles([]);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setCreating(false);
    }
  };

  const setField = (key, val) => setCreateForm(prev => ({ ...prev, [key]: val }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Marketplace Management"
          subtitle="Manage student item listings, configure categories, and review flagged products"
        />
        <div className="flex flex-wrap gap-2">
          {/* Create Product Button */}
          <Button
            variant="primary"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Product
          </Button>
          <Button
            variant={activeTab === 'items' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('items')}
          >
            <ShoppingBag className="w-4 h-4 mr-1" />
            Items ({items.length})
          </Button>
          <Button
            variant={activeTab === 'categories' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('categories')}
          >
            <Layers className="w-4 h-4 mr-1" />
            Categories ({categories.length})
          </Button>
          <Button
            variant={activeTab === 'reported' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('reported')}
          >
            <AlertTriangle className="w-4 h-4 mr-1 text-red-500" />
            Reported Items ({reports.length})
          </Button>
        </div>
      </div>

      {/* ── Create Product Modal ── */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Add Marketplace Product</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">List a product directly as the platform administrator</p>
              </div>
              <button
                onClick={() => { setShowCreate(false); setCreateForm(EMPTY_FORM); setImageFiles([]); }}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="p-5 space-y-4">
              {/* Title */}
              <div>
                <label className={LABEL_CLS}>Product Title *</label>
                <input
                  type="text"
                  required
                  value={createForm.title}
                  onChange={e => setField('title', e.target.value)}
                  placeholder="e.g. Scientific Calculator Casio FX-991"
                  className={INPUT_CLS}
                />
              </div>

              {/* Category & Condition */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Category</label>
                  <select
                    value={createForm.category}
                    onChange={e => setField('category', e.target.value)}
                    className={INPUT_CLS}
                  >
                    <option value="">Select category</option>
                    {categories.map(c => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Condition</label>
                  <select
                    value={createForm.condition}
                    onChange={e => setField('condition', e.target.value)}
                    className={INPUT_CLS}
                  >
                    <option value="New">New</option>
                    <option value="Like New">Like New</option>
                    <option value="Good">Good</option>
                    <option value="Fair">Fair</option>
                  </select>
                </div>
              </div>

              {/* Price & Location */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Price (RWF) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={createForm.price}
                    onChange={e => setField('price', e.target.value)}
                    placeholder="e.g. 15000"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Location</label>
                  <input
                    type="text"
                    value={createForm.location}
                    onChange={e => setField('location', e.target.value)}
                    placeholder="e.g. Kigali, Kimironko"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className={LABEL_CLS}>Description</label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={e => setField('description', e.target.value)}
                  placeholder="Describe the product, its features, usage condition..."
                  className={INPUT_CLS + ' resize-none'}
                />
              </div>

              {/* Product Photos */}
              <div>
                <label className={LABEL_CLS}>Product Photos</label>
                <label className="flex flex-col items-center justify-center w-full p-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 cursor-pointer hover:border-blue-500 transition">
                  <ImagePlus className="w-6 h-6 text-slate-400 mb-1" />
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Click to upload product images</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => setImageFiles(Array.from(e.target.files || []))}
                    className="hidden"
                  />
                </label>
                {imagePreviews.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 mt-2">
                    {imagePreviews.map((src, idx) => (
                      <img key={idx} src={src} alt={`Preview ${idx + 1}`} className="w-full h-16 object-cover rounded-lg border border-slate-200 dark:border-slate-700" />
                    ))}
                  </div>
                )}
              </div>

              {/* Contact */}
              <div>
                <label className={LABEL_CLS}>Contact Phone</label>
                <input
                  type="tel"
                  value={createForm.contact_phone}
                  onChange={e => setField('contact_phone', e.target.value)}
                  placeholder="e.g. +250 788 000 000"
                  className={INPUT_CLS}
                />
              </div>

              {/* Featured */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={createForm.featured}
                  onChange={e => setField('featured', e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-600"
                />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Mark as Featured (shows prominently)</span>
              </label>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => { setShowCreate(false); setCreateForm(EMPTY_FORM); setImageFiles([]); }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="flex-1"
                  disabled={creating}
                >
                  {creating ? 'Listing…' : 'List Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4.1 Items Tab */}
      {activeTab === 'items' && (
        <Card>
          <div className="p-4 flex flex-col sm:flex-row gap-3 border-b border-slate-200 dark:border-slate-800">
            <SearchInput value={search} onChange={setSearch} placeholder="Search products by title..." />
            <select
              value={category}
              onChange={(e) => { setCategory(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Categories</option>
              {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Product',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/40 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.title}</p>
                      <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400">{r.category}</span>
                    </div>
                  </div>
                )
              },
              { header: 'Seller', accessor: 'sellerName' },
              {
                header: 'Price',
                render: (r) => <span className="font-bold text-xs">{Number(r.price || 0).toLocaleString()} RWF</span>
              },
              {
                header: 'Condition',
                render: (r) => <span className="text-xs text-slate-500">{r.condition || 'Used - Good'}</span>
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={['active', 'available', 'published'].includes(r.status) || !r.status ? 'green' : r.status === 'pending' ? 'amber' : 'red'}>
                    {r.status || 'available'}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'available')} title="Approve">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'rejected')} title="Reject">
                      <Ban className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete">
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                )
              },
            ]}
            data={items}
            emptyText="No marketplace products found."
          />
          <Pagination page={page} pages={pages} onPageChange={setPage} />
        </Card>
      )}

      {/* 4.2 Categories Tab */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader title="Marketplace Categories" subtitle="Product classification taxonomy available in store" />
              <DataTable
                columns={[
                  {
                    header: 'Category Name',
                    render: (c) => (
                      <span className="font-bold text-slate-900 dark:text-white text-xs">{c.name}</span>
                    )
                  },
                  {
                    header: 'Active Listings',
                    render: (c) => <span className="text-xs font-semibold">{c.listings} items</span>
                  },
                  {
                    header: 'Actions',
                    render: (c) => (
                      <Button variant="ghost" size="sm" onClick={() => handleDeleteCategory(c.name)}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    )
                  }
                ]}
                data={categories}
                emptyText="No marketplace categories yet."
              />
            </Card>
          </div>
          <div>
            <Card>
              <CardHeader title="Add Category" subtitle="Create category for products" />
              <form onSubmit={handleAddCategory} className="p-5 space-y-4">
                <div>
                  <label className={LABEL_CLS}>
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    placeholder="e.g. Lab Equipment & Kits"
                    className={INPUT_CLS}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full">
                  <Plus className="w-4 h-4 mr-1" /> Create Category
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* 4.3 Reported Items */}
      {activeTab === 'reported' && (
        <Card>
          <CardHeader title="Reported Marketplace Items" subtitle="Flagged products requiring moderator investigation" />
          <DataTable
            columns={[
              {
                header: 'Item',
                render: (r) => (
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white text-xs">{r.itemTitle}</p>
                    <p className="text-[10px] text-slate-500">Seller: {r.itemOwner}</p>
                  </div>
                )
              },
              {
                header: 'Reason for Flag',
                render: (r) => (
                  <div className="text-xs">
                    <span className="font-semibold text-red-600 dark:text-red-400">{r.reason}</span>
                    <p className="text-[10px] text-slate-400">Reported by: {r.reportedByName} ({fmtDate(r.created_at)})</p>
                  </div>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => handleDismissReport(r.id)}>
                      Dismiss
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleRemoveReported(r)}>
                      Remove Item
                    </Button>
                  </div>
                )
              }
            ]}
            data={reports}
            emptyText="No reported marketplace items."
          />
        </Card>
      )}
    </div>
  );
}
