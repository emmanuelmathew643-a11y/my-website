import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, Pagination, useToast, useConfirm } from './components/AdminUI';
import { Briefcase, GraduationCap, Building, Award, CheckCircle, Ban, Trash2, ShieldCheck, Users, Plus, X } from 'lucide-react';

const INPUT_CLS = 'w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500';
const LABEL_CLS = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

const EMPTY_OPP = {
  title: '',
  company: '',
  type: 'Internship',
  location: 'Kigali, Rwanda',
  category: 'Technology',
  description: '',
  deadline: '',
  apply_url: '',
  featured: false,
};

export default function AdminOpportunities() {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'internships' | 'jobs' | 'scholarships' | 'org_verification'

  // Organizations list for blueprint 8.4 (loaded from backend)
  const [organizations, setOrganizations] = useState([]);

  // Create opportunity modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_OPP);
  const [creating, setCreating] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    let typeParam = 'all';
    if (activeTab === 'internships') typeParam = 'Internship';
    if (activeTab === 'jobs') typeParam = 'Full-time';
    if (activeTab === 'scholarships') typeParam = 'Scholarship';

    try {
      const res = await adminApi.get('/opportunities', { params: { search, type: typeParam, page } });
      if (res.data.success) {
        setItems(res.data.data.opportunities);
        setPages(res.data.data.pages);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchOrganizations = async () => {
    try {
      const res = await adminApi.get('/organizations');
      if (res.data.success) setOrganizations(res.data.data.organizations || []);
    } catch (err) { console.error(err); }
  };

  useEffect(() => {
    if (activeTab !== 'org_verification') {
      fetchData();
    }
  }, [search, activeTab, page]);

  useEffect(() => { fetchOrganizations(); }, []);
  useEffect(() => { if (activeTab === 'org_verification') fetchOrganizations(); }, [activeTab]);

  const handleStatus = async (id, s) => {
    try { await adminApi.put(`/opportunities/${id}/status`, { status: s }); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete opportunity', message: 'Delete this opportunity?', tone: 'danger' }))) return;
    try { await adminApi.delete(`/opportunities/${id}`); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleVerifyOrg = async (org) => {
    try {
      await adminApi.put('/organizations/verify', { name: org.name, verified: true });
      await fetchOrganizations();
      toast.success('Organization verified! Employer can now post official student opportunities.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleCreateOpp = async (e) => {
    e.preventDefault();
    if (!createForm.title.trim()) {
      toast.error('Opportunity title is required.');
      return;
    }
    setCreating(true);
    try {
      await adminApi.post('/opportunities', createForm);
      toast.success('Opportunity published successfully!');
      setShowCreate(false);
      setCreateForm(EMPTY_OPP);
      fetchData();
      fetchOrganizations();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setCreating(false);
    }
  };

  const setField = (k, v) => setCreateForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Opportunities Management"
          subtitle="Review and moderate student internships, full-time jobs, scholarships, and employer verifications"
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-1" /> Post Opportunity
          </Button>
          <Button
            variant={activeTab === 'all' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('all')}
          >
            All Postings ({items.length})
          </Button>
          <Button
            variant={activeTab === 'internships' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('internships')}
          >
            <GraduationCap className="w-4 h-4 mr-1" /> Internships
          </Button>
          <Button
            variant={activeTab === 'jobs' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('jobs')}
          >
            <Briefcase className="w-4 h-4 mr-1" /> Jobs
          </Button>
          <Button
            variant={activeTab === 'scholarships' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('scholarships')}
          >
            <Award className="w-4 h-4 mr-1" /> Scholarships
          </Button>
          <Button
            variant={activeTab === 'org_verification' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('org_verification')}
          >
            <ShieldCheck className="w-4 h-4 mr-1" /> Employer Verification ({organizations.length})
          </Button>
        </div>
      </div>

      {/* Create Opportunity Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Post Opportunity</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Publish an internship, job, or scholarship directly</p>
              </div>
              <button
                onClick={() => { setShowCreate(false); setCreateForm(EMPTY_OPP); }}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOpp} className="p-5 space-y-4">
              <div>
                <label className={LABEL_CLS}>Opportunity Title *</label>
                <input
                  type="text"
                  required
                  value={createForm.title}
                  onChange={(e) => setField('title', e.target.value)}
                  placeholder="e.g. Junior Software Engineering Intern"
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Company / Organization</label>
                  <input
                    type="text"
                    value={createForm.company}
                    onChange={(e) => setField('company', e.target.value)}
                    placeholder="e.g. Bank of Kigali"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Type</label>
                  <select
                    value={createForm.type}
                    onChange={(e) => setField('type', e.target.value)}
                    className={INPUT_CLS}
                  >
                    <option value="Internship">Internship</option>
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Scholarship">Scholarship</option>
                    <option value="Volunteer">Volunteer</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Location</label>
                  <input
                    type="text"
                    value={createForm.location}
                    onChange={(e) => setField('location', e.target.value)}
                    placeholder="Kigali, Rwanda"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Deadline</label>
                  <input
                    type="date"
                    value={createForm.deadline}
                    onChange={(e) => setField('deadline', e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Application Link (optional)</label>
                <input
                  type="url"
                  value={createForm.apply_url}
                  onChange={(e) => setField('apply_url', e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Description</label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={(e) => setField('description', e.target.value)}
                  placeholder="Role overview, eligibility, benefits..."
                  className={INPUT_CLS + ' resize-none'}
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={createForm.featured}
                  onChange={(e) => setField('featured', e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-600"
                />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Feature this opportunity</span>
              </label>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => { setShowCreate(false); setCreateForm(EMPTY_OPP); }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" className="flex-1" disabled={creating}>
                  {creating ? 'Publishing…' : 'Publish Opportunity'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab !== 'org_verification' ? (
        <Card>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <SearchInput value={search} onChange={setSearch} placeholder="Search opportunities by title, company, or field..." />
          </div>
          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Opportunity',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/40 flex items-center justify-center shrink-0">
                      <Briefcase className="w-4 h-4 text-red-600" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.title}</p>
                      <p className="text-[10px] text-slate-500">{r.company} • {r.location}</p>
                    </div>
                  </div>
                )
              },
              {
                header: 'Type',
                render: (r) => (
                  <Badge color={r.type === 'Internship' ? 'blue' : r.type === 'Scholarship' ? 'amber' : 'green'}>
                    {r.type}
                  </Badge>
                )
              },
              {
                header: 'Applications',
                render: (r) => (
                  <span className="flex items-center gap-1 font-semibold text-xs text-slate-700 dark:text-slate-300">
                    <Users className="w-3.5 h-3.5 text-blue-600" />{r.applicationsCount || 0} applicants
                  </span>
                )
              },
              {
                header: 'Deadline',
                render: (r) => <span className="text-xs text-slate-500">{r.deadline || 'Ongoing'}</span>
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={r.status === 'active' || !r.status ? 'green' : r.status === 'pending' ? 'amber' : 'red'}>
                    {r.status || 'active'}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'active')} title="Approve">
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
            emptyText="No opportunities found matching this category."
          />
          <Pagination page={page} pages={pages} onPageChange={setPage} />
        </Card>
      ) : (
        /* 8.4 Organization Verification */
        <Card>
          <CardHeader
            title="Employer & Organization Verification"
            subtitle="Verify company credentials, TIN registration, and recruiter authority before job postings go live"
          />
          <DataTable
            columns={[
              {
                header: 'Company / Organization',
                render: (org) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center shrink-0">
                      <Building className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white text-xs">{org.name}</p>
                      <p className="text-[10px] text-slate-500">{(org.types && org.types.join(', ')) || 'Organization'}</p>
                    </div>
                  </div>
                )
              },
              {
                header: 'Active Postings',
                render: (org) => <span className="font-semibold text-xs">{org.opportunities || 0} opportunities</span>
              },
              {
                header: 'Applications',
                render: (org) => (
                  <span className="flex items-center gap-1 font-semibold text-xs text-slate-700 dark:text-slate-300">
                    <Users className="w-3.5 h-3.5 text-blue-600" />{org.applications || 0} applications
                  </span>
                )
              },
              {
                header: 'Status',
                render: (org) => (
                  <Badge color={org.verified ? 'green' : 'amber'}>
                    {org.verified ? 'Verified Employer' : 'Pending Verification'}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (org) => (
                  !org.verified ? (
                    <Button size="sm" variant="primary" onClick={() => handleVerifyOrg(org)}>
                      Approve & Verify
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => toast.info('Organization already in good standing.')}>
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    </Button>
                  )
                )
              }
            ]}
            data={organizations}
            emptyText="No organizations to verify."
          />
        </Card>
      )}
    </div>
  );
}
