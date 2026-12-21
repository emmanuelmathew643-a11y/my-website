import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { uploadAdminImages } from '../../utils/upload';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, Pagination, Modal, useToast, useConfirm } from './components/AdminUI';
import { Home, Trash2, Eye, CheckCircle, Ban, AlertTriangle, Settings, Clock, Check, X, Video, Film, Play, Plus, ImagePlus, Loader2 } from 'lucide-react';

const EMPTY_HOUSE_FORM = {
  title: '',
  description: '',
  price: '',
  location: 'Kigali',
  area: '',
  rooms: 1,
  bathrooms: 1,
  type: 'For Rent',
  status: 'available',
  contact_phone: '',
  contact_email: '',
};

const HOUSE_AMENITIES = ['WiFi', 'Water', 'Electricity', 'Security Guard', 'Furnished', 'Kitchen Space', 'Hot Shower', 'Parking', 'Balcony', 'Self-Contained'];

const HOUSE_INPUT_CLS = 'w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500';
const HOUSE_LABEL_CLS = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

export default function AdminHousing() {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'pending' | 'reported' | 'settings'
  const [selectedHouse, setSelectedHouse] = useState(null);
  const [reports, setReports] = useState([]);

  // Add-house form state
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState(EMPTY_HOUSE_FORM);
  const [addAmenities, setAddAmenities] = useState(['WiFi', 'Water', 'Electricity']);
  const [addFiles, setAddFiles] = useState([]);
  const [addPreviews, setAddPreviews] = useState([]);
  const [addVideoUrl, setAddVideoUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  // Settings tab state (keys persisted to /settings)
  const [housingSettings, setHousingSettings] = useState({
    auto_approve_listings: false,
    housing_require_phone: true,
    housing_max_images: 8,
    housing_min_months: 1,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/housing', { params: { search, status: activeTab === 'pending' ? 'pending' : status, page } });
      if (res.data.success) {
        setItems(res.data.data.houses);
        setPages(res.data.data.pages);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchReports = async () => {
    try {
      const res = await adminApi.get('/reports', { params: { status: 'pending', type: 'housing' } });
      if (res.data.success) setReports(res.data.data.reports || []);
    } catch (err) { console.error(err); }
  };

  const fetchSettings = async () => {
    try {
      const res = await adminApi.get('/settings');
      if (res.data.success && res.data.data) {
        const s = res.data.data;
        setHousingSettings({
          auto_approve_listings: s.auto_approve_listings ?? false,
          housing_require_phone: s.housing_require_phone ?? true,
          housing_max_images: s.housing_max_images ?? 8,
          housing_min_months: s.housing_min_months ?? 1,
        });
      }
    } catch (err) { console.error(err); }
  };

  useEffect(() => {
    fetchData();
  }, [search, status, page, activeTab]);

  useEffect(() => {
    if (activeTab === 'reported') fetchReports();
  }, [activeTab]);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : '');

  // Preview object URLs for the add-house photos
  useEffect(() => {
    const urls = addFiles.map((f) => URL.createObjectURL(f));
    setAddPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [addFiles]);

  const resetAddForm = () => {
    setAddForm(EMPTY_HOUSE_FORM);
    setAddAmenities(['WiFi', 'Water', 'Electricity']);
    setAddFiles([]);
    setAddVideoUrl('');
    setAddError('');
  };

  const closeAdd = () => {
    setShowAdd(false);
    resetAddForm();
  };

  const handleAddFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    setAddFiles((prev) => [...prev, ...picked].slice(0, 8));
    e.target.value = '';
  };

  const removeAddPhoto = (idx) => setAddFiles((prev) => prev.filter((_, i) => i !== idx));

  const handleCreateHouse = async (e) => {
    e.preventDefault();
    setAdding(true);
    setAddError('');
    try {
      let photoUrls = [];
      if (addFiles.length > 0) {
        photoUrls = await uploadAdminImages(addFiles);
      }
      const videoUrl = addVideoUrl.trim();
      const payload = {
        ...addForm,
        price: Number(addForm.price),
        rooms: Number(addForm.rooms),
        bathrooms: Number(addForm.bathrooms),
        amenities: addAmenities,
        images: photoUrls,
        videos: videoUrl ? [videoUrl] : [],
        video_url: videoUrl,
      };
      const res = await adminApi.post('/housing', payload);
      if (res.data.success) {
        toast.success('Housing listing created successfully!');
        closeAdd();
        fetchData();
      }
    } catch (err) {
      setAddError(err.response?.data?.error || err.message || 'Failed to create listing');
    } finally {
      setAdding(false);
    }
  };

  const handleStatus = async (id, s) => {
    try {
      await adminApi.put(`/housing/${id}/status`, { status: s });
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete listing', message: 'Permanently delete this housing listing?', tone: 'danger' }))) return;
    try {
      await adminApi.delete(`/housing/${id}`);
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleWarnHost = async (r) => {
    try {
      await adminApi.put(`/reports/${r.id}/status`, { status: 'resolved', action_note: 'Warning sent to host' });
      await fetchReports();
      toast.success('Warning notification dispatched to landlord.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleTakeDown = async (r) => {
    try {
      await adminApi.delete(`/housing/${r.item_id}`);
      await adminApi.put(`/reports/${r.id}/status`, { status: 'resolved', action_note: 'Listing taken down' });
      await fetchReports();
      fetchData();
      toast.success('Reported listing taken down and report resolved.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleSaveSettings = async () => {
    try {
      const res = await adminApi.put('/settings', {
        auto_approve_listings: housingSettings.auto_approve_listings,
        housing_require_phone: housingSettings.housing_require_phone,
        housing_max_images: housingSettings.housing_max_images,
        housing_min_months: housingSettings.housing_min_months,
      });
      const updated = res.data?.data || res.data;
      if (updated) {
        setHousingSettings({
          auto_approve_listings: updated.auto_approve_listings ?? housingSettings.auto_approve_listings,
          housing_require_phone: updated.housing_require_phone ?? housingSettings.housing_require_phone,
          housing_max_images: updated.housing_max_images ?? housingSettings.housing_max_images,
          housing_min_months: updated.housing_min_months ?? housingSettings.housing_min_months,
        });
      }
      toast.success('Housing policy configuration saved!');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const pendingListings = items.filter(h => h.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Housing Management"
          subtitle="Manage accommodation listings, review pending approvals, handle reports, and configure listing criteria"
        />
        {/* Blueprint Subsections Tabs */}
        <div className="flex flex-wrap gap-2">
          <Button variant="success" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4 mr-1" />
            Add House
          </Button>
          <Button
            variant={activeTab === 'all' ? 'primary' : 'secondary'}
            onClick={() => { setActiveTab('all'); setStatus('all'); }}
          >
            All Listings ({items.length})
          </Button>
          <Button
            variant={activeTab === 'pending' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('pending')}
          >
            <Clock className="w-4 h-4 mr-1 text-amber-500" />
            Pending Approvals ({pendingListings.length})
          </Button>
          <Button
            variant={activeTab === 'reported' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('reported')}
          >
            <AlertTriangle className="w-4 h-4 mr-1 text-red-500" />
            Reported Listings ({reports.length})
          </Button>
          <Button
            variant={activeTab === 'settings' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('settings')}
          >
            <Settings className="w-4 h-4 mr-1" />
            Listing Settings
          </Button>
        </div>
      </div>

      {/* 3.1 All Listings & 3.2 Pending Approvals */}
      {(activeTab === 'all' || activeTab === 'pending') && (
        <Card>
          <div className="p-4 flex flex-col sm:flex-row gap-3 border-b border-slate-200 dark:border-slate-800">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by title or location (e.g. Gisozi, Huye)..." />
            {activeTab === 'all' && (
              <select
                value={status}
                onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="available">Available (Approved)</option>
                <option value="pending">Pending Approval</option>
                <option value="rented">Rented</option>
                <option value="rejected">Rejected</option>
              </select>
            )}
          </div>
          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Listing',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/40 flex items-center justify-center shrink-0">
                      <Home className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.title}</p>
                      <p className="text-[11px] text-slate-500">{r.location} • {r.area || 'Campus area'}</p>
                    </div>
                  </div>
                )
              },
              {
                header: 'Host / Owner',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{r.ownerName}</p>
                    <p className="text-[10px] text-slate-400">{r.contact_phone || r.ownerEmail}</p>
                  </div>
                )
              },
              {
                header: 'Price / Month',
                render: (r) => <span className="font-extrabold text-xs">{Number(r.price || 0).toLocaleString()} RWF</span>
              },
              {
                header: 'Rooms',
                render: (r) => <span className="text-xs font-semibold">{r.rooms || 1} Bed • {r.bathrooms || 1} Bath</span>
              },
              {
                header: 'Media',
                render: (r) => {
                  let vids = [];
                  try { vids = typeof r.videos === 'string' ? JSON.parse(r.videos) : (r.videos || []); } catch (e) { vids = []; }
                  const hasVid = vids.length > 0 || Boolean(r.video_url);
                  let imgs = [];
                  try { imgs = typeof r.images === 'string' ? JSON.parse(r.images) : (r.images || []); } catch (e) { imgs = []; }
                  return (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{imgs.length} Photos</span>
                      {hasVid && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 text-[10px] font-bold flex items-center gap-1">
                          <Video className="w-3 h-3" /> Video
                        </span>
                      )}
                    </div>
                  );
                }
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={r.status === 'available' ? 'green' : r.status === 'pending' ? 'amber' : 'red'}>
                    {r.status || 'available'}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setSelectedHouse(r)} title="Inspect Details">
                      <Eye className="w-4 h-4 text-blue-500" />
                    </Button>
                    {r.status !== 'available' && (
                      <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'available')} title="Approve Listing">
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                      </Button>
                    )}
                    {r.status !== 'rejected' && (
                      <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'rejected')} title="Reject Listing">
                        <Ban className="w-4 h-4 text-amber-500" />
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete">
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                )
              },
            ]}
            data={activeTab === 'pending' ? pendingListings : items}
            emptyText={activeTab === 'pending' ? 'No accommodations awaiting pending approval.' : 'No housing listings found.'}
          />
          <Pagination page={page} pages={pages} onPageChange={setPage} />
        </Card>
      )}

      {/* 3.3 Reported Listings */}
      {activeTab === 'reported' && (
        <Card>
          <CardHeader
            title="Reported Accommodation Listings"
            subtitle="Flagged by student tenants for policy violations or inaccurate pricing"
          />
          <DataTable
            columns={[
              {
                header: 'Listing',
                render: (r) => (
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{r.itemTitle}</p>
                    <p className="text-xs text-slate-500">{r.itemLocation}</p>
                  </div>
                )
              },
              {
                header: 'Report Reason',
                render: (r) => (
                  <div className="text-xs">
                    <span className="font-semibold text-red-600 dark:text-red-400">{r.reason}</span>
                    <p className="text-[10px] text-slate-400">Flagged by: {r.reportedByName} ({fmtDate(r.created_at)})</p>
                  </div>
                )
              },
              {
                header: 'Owner',
                render: (r) => <span className="text-xs font-semibold">{r.itemOwner}</span>
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => handleWarnHost(r)}>
                      Warn Host
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleTakeDown(r)}>
                      Take Down
                    </Button>
                  </div>
                )
              }
            ]}
            data={reports}
            emptyText="No reported accommodation listings."
          />
        </Card>
      )}

      {/* 3.4 Housing Listing Settings */}
      {activeTab === 'settings' && (
        <Card>
          <CardHeader
            title="Listing Policy & Verification Rules"
            subtitle="Configure requirements for landlords and student accommodation providers"
          />
          <div className="p-6 space-y-5 max-w-2xl text-xs">
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Auto-approve New Listings</p>
                <p className="text-slate-500 mt-0.5">When off, housing, products, opportunities and services wait for admin approval</p>
              </div>
              <input
                type="checkbox"
                checked={housingSettings.auto_approve_listings}
                onChange={(e) => setHousingSettings({ ...housingSettings, auto_approve_listings: e.target.checked })}
                className="w-5 h-5 accent-blue-600 rounded"
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Enforce Verified Contact Phone</p>
                <p className="text-slate-500 mt-0.5">Require Rwandan mobile phone (+250) for all landlords before posting</p>
              </div>
              <input
                type="checkbox"
                checked={housingSettings.housing_require_phone}
                onChange={(e) => setHousingSettings({ ...housingSettings, housing_require_phone: e.target.checked })}
                className="w-5 h-5 accent-blue-600 rounded"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Max Images Allowed</label>
                <input
                  type="number"
                  value={housingSettings.housing_max_images}
                  onChange={(e) => setHousingSettings({ ...housingSettings, housing_max_images: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Min Contract Months</label>
                <input
                  type="number"
                  value={housingSettings.housing_min_months}
                  onChange={(e) => setHousingSettings({ ...housingSettings, housing_min_months: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <Button variant="primary" onClick={handleSaveSettings}>
              Save Housing Settings
            </Button>
          </div>
        </Card>
      )}

      {/* House Inspector Modal */}
      {selectedHouse && (() => {
        let modalImages = [];
        try { modalImages = typeof selectedHouse.images === 'string' ? JSON.parse(selectedHouse.images) : (selectedHouse.images || []); } catch (e) { modalImages = []; }
        let modalVideos = [];
        try { modalVideos = typeof selectedHouse.videos === 'string' ? JSON.parse(selectedHouse.videos) : (selectedHouse.videos || []); } catch (e) { modalVideos = []; }
        const videoSrc = selectedHouse.video_url || modalVideos[0] || '';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
            <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">{selectedHouse.title}</h3>
                  <p className="text-xs text-slate-500">{selectedHouse.location} • {selectedHouse.price?.toLocaleString()} RWF/mo</p>
                </div>
                <button onClick={() => setSelectedHouse(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Photos Gallery */}
              {modalImages.length > 0 && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                    Listing Photos ({modalImages.length})
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {modalImages.map((src, i) => (
                      <div key={i} className="aspect-video rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-black">
                        <img src={src} alt="House preview" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Video Walkthrough Player */}
              {videoSrc && (
                <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-purple-700 dark:text-purple-300">
                    <Video className="w-4 h-4 text-purple-600" />
                    <span>House Video Walkthrough Tour</span>
                  </div>
                  <div className="rounded-lg overflow-hidden bg-black aspect-video max-h-48">
                    <video src={videoSrc} controls className="w-full h-full object-contain" />
                  </div>
                </div>
              )}

              <div className="text-xs space-y-2">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{selectedHouse.description}</p>
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-1">
                  <p><span className="text-slate-400">Host:</span> {selectedHouse.ownerName}</p>
                  <p><span className="text-slate-400">Phone:</span> {selectedHouse.contact_phone || 'None provided'}</p>
                  <p><span className="text-slate-400">Email:</span> {selectedHouse.contact_email}</p>
                  <p><span className="text-slate-400">Type:</span> {selectedHouse.type || 'For Rent'}</p>
                  <p><span className="text-slate-400">Media:</span> {modalImages.length} Photos {videoSrc ? '+ Video Walkthrough' : ''}</p>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="primary" className="flex-1" onClick={() => { handleStatus(selectedHouse.id, 'available'); setSelectedHouse(null); }}>
                  Approve Listing
                </Button>
                <Button variant="secondary" onClick={() => setSelectedHouse(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add House Modal */}
      <Modal open={showAdd} onClose={closeAdd} title="Add Housing Listing" size="lg">
        <form onSubmit={handleCreateHouse} className="space-y-4">
          <div>
            <label className={HOUSE_LABEL_CLS}>Listing Title *</label>
            <input
              type="text"
              required
              value={addForm.title}
              onChange={(e) => setAddForm({ ...addForm, title: e.target.value })}
              placeholder="e.g. Modern Single Room near ULK Gisozi"
              className={HOUSE_INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={HOUSE_LABEL_CLS}>Price (RWF) *</label>
              <input
                type="number"
                required
                min="0"
                value={addForm.price}
                onChange={(e) => setAddForm({ ...addForm, price: e.target.value })}
                placeholder="e.g. 120000"
                className={HOUSE_INPUT_CLS}
              />
            </div>
            <div>
              <label className={HOUSE_LABEL_CLS}>Listing Type</label>
              <select
                value={addForm.type}
                onChange={(e) => setAddForm({ ...addForm, type: e.target.value })}
                className={HOUSE_INPUT_CLS}
              >
                <option value="For Rent">For Rent (Monthly)</option>
                <option value="For Sale">For Sale (Purchase)</option>
                <option value="Shared Accommodation">Shared Accommodation</option>
                <option value="Hostel / Dormitory">Hostel / Dormitory</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={HOUSE_LABEL_CLS}>City / Region</label>
              <select
                value={addForm.location}
                onChange={(e) => setAddForm({ ...addForm, location: e.target.value })}
                className={HOUSE_INPUT_CLS}
              >
                <option value="Kigali">Kigali</option>
                <option value="Huye">Huye</option>
                <option value="Musanze">Musanze</option>
                <option value="Rubavu">Rubavu</option>
                <option value="Rwamagana">Rwamagana</option>
              </select>
            </div>
            <div>
              <label className={HOUSE_LABEL_CLS}>Neighborhood / Sector</label>
              <input
                type="text"
                value={addForm.area}
                onChange={(e) => setAddForm({ ...addForm, area: e.target.value })}
                placeholder="e.g. Gisozi, Kicukiro, Remera"
                className={HOUSE_INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={HOUSE_LABEL_CLS}>Bedrooms</label>
              <input
                type="number"
                min="1"
                value={addForm.rooms}
                onChange={(e) => setAddForm({ ...addForm, rooms: e.target.value })}
                className={HOUSE_INPUT_CLS}
              />
            </div>
            <div>
              <label className={HOUSE_LABEL_CLS}>Bathrooms</label>
              <input
                type="number"
                min="1"
                value={addForm.bathrooms}
                onChange={(e) => setAddForm({ ...addForm, bathrooms: e.target.value })}
                className={HOUSE_INPUT_CLS}
              />
            </div>
            <div>
              <label className={HOUSE_LABEL_CLS}>Status</label>
              <select
                value={addForm.status}
                onChange={(e) => setAddForm({ ...addForm, status: e.target.value })}
                className={HOUSE_INPUT_CLS}
              >
                <option value="available">Available (Live)</option>
                <option value="pending">Pending Review</option>
                <option value="rented">Rented</option>
              </select>
            </div>
          </div>

          <div>
            <label className={HOUSE_LABEL_CLS}>Description *</label>
            <textarea
              rows={3}
              required
              value={addForm.description}
              onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
              placeholder="Describe condition, water/electricity, proximity to campus, etc."
              className={HOUSE_INPUT_CLS}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={HOUSE_LABEL_CLS}>House Photos (up to 8)</label>
              <span className="text-[11px] text-slate-400">{addFiles.length}/8 selected</span>
            </div>
            <label
              htmlFor="admin-house-images"
              className="flex flex-col items-center justify-center w-full p-5 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-2xl bg-slate-50 dark:bg-slate-800 cursor-pointer hover:border-blue-500 transition"
            >
              <ImagePlus className="w-6 h-6 text-slate-400 mb-1" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Click to upload house photos</span>
              <span className="text-[11px] text-slate-400 mt-0.5">JPG, PNG, WEBP — max 10MB each</span>
              <input
                id="admin-house-images"
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddFiles}
                className="hidden"
              />
            </label>
            {addPreviews.length > 0 && (
              <div className="grid grid-cols-4 gap-2 mt-3">
                {addPreviews.map((src, idx) => (
                  <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeAddPhoto(idx)}
                      className="absolute top-1 right-1 p-1 bg-black/70 hover:bg-red-600 text-white rounded-full transition"
                      title="Remove photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-blue-600 text-white text-[9px] font-bold rounded">Cover</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className={HOUSE_LABEL_CLS}>Video Walkthrough URL (optional)</label>
            <input
              type="url"
              value={addVideoUrl}
              onChange={(e) => setAddVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or direct .mp4 link"
              className={HOUSE_INPUT_CLS}
            />
          </div>

          <div>
            <label className={HOUSE_LABEL_CLS}>Amenities</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {HOUSE_AMENITIES.map((a) => (
                <label
                  key={a}
                  className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={addAmenities.includes(a)}
                    onChange={() => setAddAmenities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]))}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-slate-700 dark:text-slate-300">{a}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={HOUSE_LABEL_CLS}>Contact Phone</label>
              <input
                type="text"
                value={addForm.contact_phone}
                onChange={(e) => setAddForm({ ...addForm, contact_phone: e.target.value })}
                placeholder="+250 788 123 456"
                className={HOUSE_INPUT_CLS}
              />
            </div>
            <div>
              <label className={HOUSE_LABEL_CLS}>Contact Email</label>
              <input
                type="email"
                value={addForm.contact_email}
                onChange={(e) => setAddForm({ ...addForm, contact_email: e.target.value })}
                placeholder="contact@example.com"
                className={HOUSE_INPUT_CLS}
              />
            </div>
          </div>

          {addError && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3 py-2">
              {addError}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <Button type="submit" variant="primary" className="flex-1" disabled={adding}>
              {adding ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-1.5" /> Publish Listing
                </>
              )}
            </Button>
            <Button type="button" variant="secondary" onClick={closeAdd} disabled={adding}>
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
