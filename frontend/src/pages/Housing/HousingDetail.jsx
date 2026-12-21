import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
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
  Send,
  Building,
  CheckCircle,
  Trash2,
  Share2,
  Video,
  Camera,
  Play,
  Film,
  Sparkles,
  ExternalLink,
  Flag,
  Edit2,
  X
} from 'lucide-react';

function getEmbedUrl(url) {
  if (!url) return null;
  const ytMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  return null;
}

export default function HousingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { requirePremium, PremiumModal } = usePremium();
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [house, setHouse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [mediaTab, setMediaTab] = useState('photos'); // 'photos' | 'video'
  const [activeVideo, setActiveVideo] = useState(0);
  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [interestMessage, setInterestMessage] = useState('Hello, I am interested in renting this room for the upcoming university semester. Is it still available for a visit?');
  const [submittingInterest, setSubmittingInterest] = useState(false);
  const [interestSent, setInterestSent] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    price: '',
    location: '',
    area: '',
    rooms: 1,
    bathrooms: 1,
    type: 'For Rent',
    status: 'available',
    description: '',
    contact_phone: '',
    contact_email: '',
  });

  useEffect(() => {
    const fetchHouse = async () => {
      try {
        const res = await api.get(`/housing/${id}`);
        if (res.data.success) {
          setHouse(res.data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchHouse();
  }, [id]);

  const handleSendInterest = async (e) => {
    e.preventDefault();
    setSubmittingInterest(true);
    try {
      const res = await api.post(`/housing/${id}/interest`, { message: interestMessage });
      if (res.data.success) {
        setInterestSent(true);
        setTimeout(() => {
          setInterestModalOpen(false);
        }, 1500);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send interest');
    } finally {
      setSubmittingInterest(false);
    }
  };

  const openEditModal = () => {
    if (!house) return;
    setEditForm({
      title: house.title || '',
      price: house.price || '',
      location: house.location || '',
      area: house.area || '',
      rooms: house.rooms || 1,
      bathrooms: house.bathrooms || 1,
      type: house.type || 'For Rent',
      status: house.status || 'available',
      description: house.description || '',
      contact_phone: house.contact_phone || '',
      contact_email: house.contact_email || '',
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const payload = {
        ...editForm,
        price: Number(editForm.price),
        rooms: Number(editForm.rooms),
        bathrooms: Number(editForm.bathrooms),
      };
      const res = await api.put(`/housing/${id}`, payload);
      if (res.data.success) {
        setHouse((prev) => ({ ...prev, ...res.data.data }));
        setEditOpen(false);
        toast.success('Housing listing updated!');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update listing');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = () => {
    requirePremium(async () => {
      if (!(await confirm({ title: 'Delete listing', message: 'Are you sure you want to delete this listing?', tone: 'danger' }))) return;
      try {
        await api.delete(`/housing/${id}`);
        toast.success('Listing deleted.');
        navigate('/housing');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to delete listing');
      }
    });
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading house details...</div>;
  }

  if (!house) {
    return (
      <div className="p-12 text-center">
        <h2 className="text-xl font-bold">House not found</h2>
        <Link to="/housing" className="text-blue-600 mt-2 inline-block">Return to Housing Listings</Link>
      </div>
    );
  }

  let amenities = [];
  try {
    amenities = typeof house.amenities === 'string' ? JSON.parse(house.amenities) : house.amenities;
  } catch (e) {
    amenities = [];
  }

  let images = [];
  try {
    images = typeof house.images === 'string' ? JSON.parse(house.images) : house.images;
    if (!Array.isArray(images)) images = [];
  } catch (e) {
    images = [];
  }

  let videos = [];
  try {
    videos = typeof house.videos === 'string' ? JSON.parse(house.videos) : (house.videos || []);
    if (!Array.isArray(videos)) videos = [];
  } catch (e) {
    videos = [];
  }
  if (house.video_url && !videos.includes(house.video_url)) {
    videos.unshift(house.video_url);
  }

  const isOwner = user?.id === house.user_id;
  const hasVideos = videos.length > 0;
  const currentVideo = videos[Math.min(activeVideo, Math.max(0, videos.length - 1))] || '';
  const currentVideoEmbed = getEmbedUrl(currentVideo);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top back bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/housing')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Housing</span>
        </button>

        <div className="flex items-center gap-2">
          {hasVideos && (
            <button
              onClick={() => setMediaTab(mediaTab === 'video' ? 'photos' : 'video')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl shadow-sm transition ${
                mediaTab === 'video'
                  ? 'bg-purple-600 text-white shadow-purple-600/30'
                  : 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>{mediaTab === 'video' ? 'View Photos' : 'Watch Video Tour'}</span>
            </button>
          )}

          <button
            onClick={(e) => toggleFavorite(e, id, 'housing')}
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
              title="Report this listing"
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

      {/* Main card */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 overflow-hidden shadow-sm">
        {/* Media Switcher Header (if both photos and video exist) */}
        {hasVideos && (
          <div className="flex items-center justify-between px-6 py-3 border-b border-slate-100 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/60">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMediaTab('photos')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                  mediaTab === 'photos'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Photos ({images.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setMediaTab('video')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                  mediaTab === 'video'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <Film className="w-3.5 h-3.5 text-purple-400" />
                <span>Video Walkthrough ({videos.length})</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
              </button>
            </div>

            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
              {mediaTab === 'video' ? 'Interactive Video Walkthrough' : 'Property Photo Gallery'}
            </span>
          </div>
        )}

        {/* Media Display Area: Photos or Video */}
        {mediaTab === 'video' && hasVideos ? (
          <div className="relative h-80 sm:h-[430px] bg-black flex items-center justify-center overflow-hidden">
            {currentVideoEmbed ? (
              <iframe
                src={currentVideoEmbed}
                title={`${house.title} Video Tour`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                src={currentVideo}
                controls
                autoPlay
                poster={images[0] || ''}
                className="w-full h-full object-contain"
              >
                Your browser does not support the video tag.
              </video>
            )}
            <div className="absolute top-4 left-4 px-3 py-1 bg-purple-600/90 backdrop-blur-md text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow">
              <Video className="w-3.5 h-3.5" />
              <span>Video Walkthrough Tour</span>
            </div>
          </div>
        ) : (
          /* Photo Display */
          <div className="relative h-72 sm:h-96 bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-700 flex items-center justify-center overflow-hidden">
            {images.length > 0 ? (
              <img
                src={images[Math.min(activeImage, images.length - 1)]}
                alt={house.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <Building className="w-24 h-24 text-slate-500 stroke-[1]" />
            )}
            <div className="absolute top-4 left-4 flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded-lg uppercase">
                {house.type || 'For Rent'}
              </span>
              {hasVideos && (
                <button
                  type="button"
                  onClick={() => setMediaTab('video')}
                  className="px-3 py-1 bg-purple-600/90 hover:bg-purple-600 backdrop-blur-md text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition shadow"
                >
                  <Play className="w-3 h-3 fill-white" />
                  <span>Watch Video Tour</span>
                </button>
              )}
            </div>

            <button
              onClick={(e) => toggleFavorite(e, id, 'housing')}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm text-slate-700 dark:text-slate-200 hover:text-red-500 transition-colors shadow-sm"
            >
              <Heart className={`w-5 h-5 ${favoriteIds.has(id) ? 'fill-red-500 text-red-500' : ''}`} />
            </button>
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none">
              <div className="px-4 py-2 bg-black/70 backdrop-blur-md rounded-xl text-white font-extrabold text-xl sm:text-2xl pointer-events-auto">
                {Number(house.price).toLocaleString()} RWF <span className="text-xs font-normal text-slate-300">/ month</span>
              </div>
            </div>
          </div>
        )}

        {/* Thumbnail Selector */}
        {mediaTab === 'photos' && images.length > 1 && (
          <div className="flex gap-2 p-3 overflow-x-auto bg-slate-50 dark:bg-slate-900/50">
            {images.map((src, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveImage(idx)}
                className={`flex-shrink-0 w-20 h-16 rounded-lg overflow-hidden border-2 transition ${
                  activeImage === idx
                    ? 'border-blue-600 ring-2 ring-blue-400/40'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={src} alt={`${house.title} ${idx + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {/* Video selector if multiple videos exist */}
        {mediaTab === 'video' && videos.length > 1 && (
          <div className="flex gap-2 p-3 overflow-x-auto bg-slate-50 dark:bg-slate-900/50">
            {videos.map((vid, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveVideo(idx)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center gap-1.5 ${
                  activeVideo === idx
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Tour Clip {idx + 1}</span>
              </button>
            ))}
          </div>
        )}

        {/* Content Details */}
        <div className="p-6 sm:p-8 space-y-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                {house.title}
              </h1>
              {hasVideos && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                  <Film className="w-3.5 h-3.5 text-purple-600" />
                  <span>Virtual Video Walkthrough Available</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 mt-2">
              <MapPin className="w-4 h-4 text-blue-500" />
              <span>{house.area ? `${house.area}, ${house.location}` : house.location}, Rwanda</span>
            </div>
          </div>

          {/* Quick specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-slate-100 dark:border-slate-700/80">
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-center">
              <span className="text-xs text-slate-400">Bedrooms</span>
              <p className="text-base font-bold text-slate-800 dark:text-white mt-0.5">{house.rooms} Rooms</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-center">
              <span className="text-xs text-slate-400">Bathrooms</span>
              <p className="text-base font-bold text-slate-800 dark:text-white mt-0.5">{house.bathrooms} Baths</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-center">
              <span className="text-xs text-slate-400">Status</span>
              <p className="text-base font-bold text-emerald-600 mt-0.5 capitalize">{house.status}</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-center">
              <span className="text-xs text-slate-400">Media</span>
              <p className="text-base font-bold text-purple-600 dark:text-purple-400 mt-0.5">
                {hasVideos ? 'Photos + Video Tour' : `${images.length} Photos`}
              </p>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">About this Accommodation</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {house.description}
            </p>
          </div>

          {/* Virtual Video Tour Section (if house has videos) */}
          {hasVideos && (
            <div className="p-6 rounded-3xl bg-gradient-to-br from-purple-50/70 via-indigo-50/40 to-slate-50 dark:from-slate-900 dark:via-purple-950/20 dark:to-slate-900 border border-purple-200/80 dark:border-purple-900/50 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-xl bg-purple-600 text-white shadow-md shadow-purple-600/30">
                    <Video className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      House Video Tour Walkthrough
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Explore the house rooms, natural lighting, and compound before scheduling an in-person visit.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMediaTab('video');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Play in Main Viewer</span>
                </button>
              </div>

              <div className="relative rounded-2xl overflow-hidden bg-black shadow-lg aspect-video max-h-96 w-full">
                {currentVideoEmbed ? (
                  <iframe
                    src={currentVideoEmbed}
                    title={`${house.title} Walkthrough Video`}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={currentVideo}
                    controls
                    poster={images[0] || ''}
                    className="w-full h-full object-contain"
                  >
                    Your browser does not support the video tag.
                  </video>
                )}
              </div>
            </div>
          )}

          {/* Amenities */}
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">Amenities Included</h3>
            <div className="flex flex-wrap gap-2.5">
              {amenities && amenities.length > 0 ? (
                amenities.map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold rounded-xl border border-blue-100 dark:border-blue-900/60"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{item}</span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">Standard utilities included.</span>
              )}
            </div>
          </div>

          {/* Landlord Contact Section */}
          <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/80 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-lg">
                {house.owner_name ? house.owner_name.slice(0, 2).toUpperCase() : 'LL'}
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  {house.owner_name || 'Landlord / Property Host'}
                </h4>
                <p className="text-xs text-slate-500">Property Host in {house.location}</p>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-600 dark:text-slate-300">
                  {house.contact_phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-blue-500" />
                      <span>{house.contact_phone}</span>
                    </span>
                  )}
                  {house.contact_email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-blue-500" />
                      <span>{house.contact_email}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={`tel:${house.contact_phone || '+250788000000'}`}
                className="px-5 py-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
              >
                <Phone className="w-4 h-4" />
                <span>Call Host</span>
              </a>
              <button
                onClick={() => setInterestModalOpen(true)}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 transition flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                <span>Send Interest</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Send Interest Modal */}
      {interestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-100">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Send Interest to Landlord
            </h3>
            <p className="text-xs text-slate-500">
              The owner will be notified with your student profile and contact details to schedule a house visit.
            </p>

            {interestSent ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto animate-bounce" />
                <h4 className="font-bold text-slate-800 dark:text-white text-base">Interest Sent!</h4>
                <p className="text-xs text-slate-500">The property host has received your notification.</p>
              </div>
            ) : (
              <form onSubmit={handleSendInterest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Your Message
                  </label>
                  <textarea
                    rows={4}
                    value={interestMessage}
                    onChange={(e) => setInterestMessage(e.target.value)}
                    className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                    required
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setInterestModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingInterest}
                    className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md shadow-blue-500/20 disabled:opacity-50"
                  >
                    {submittingInterest ? 'Sending...' : 'Confirm & Send'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* Edit Listing Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Edit Housing Listing</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Type</label>
                  <select
                    value={editForm.type}
                    onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  >
                    <option value="For Rent">For Rent</option>
                    <option value="For Sale">For Sale</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">City / District</label>
                  <input
                    type="text"
                    required
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Neighborhood</label>
                  <input
                    type="text"
                    value={editForm.area}
                    onChange={(e) => setEditForm({ ...editForm, area: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bedrooms</label>
                  <input
                    type="number"
                    min="1"
                    value={editForm.rooms}
                    onChange={(e) => setEditForm({ ...editForm, rooms: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bathrooms</label>
                  <input
                    type="number"
                    min="1"
                    value={editForm.bathrooms}
                    onChange={(e) => setEditForm({ ...editForm, bathrooms: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Availability</label>
                  {['available', 'published', 'rented'].includes(house.status || 'available') ? (
                    <select
                      value={editForm.status === 'published' ? 'available' : editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    >
                      <option value="available">Available</option>
                      <option value="rented">Rented / Occupied</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      disabled
                      value={house.status || 'pending'}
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
        itemType="housing"
        itemTitle={house.title}
      />
      {PremiumModal}
    </div>
  );
}
