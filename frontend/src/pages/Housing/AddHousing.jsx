import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { uploadImages, uploadMedia } from '../../utils/upload';
import { usePremium } from '../../hooks/usePremium';
import { useToast } from '../Admin/components/AdminUI';
import { ArrowLeft, Building, Plus, Crown, Lock, Sparkles, ImagePlus, Video, X, Film, Link2, Loader2, CheckCircle2 } from 'lucide-react';

export default function AddHousing() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isPremium, PremiumModal, openPremium } = usePremium();
  const [loading, setLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    location: 'Kigali',
    area: '',
    rooms: 1,
    bathrooms: 1,
    type: 'For Rent',
    contact_phone: '+250 788 ',
    contact_email: '',
  });

  const [selectedAmenities, setSelectedAmenities] = useState(['WiFi', 'Water', 'Electricity']);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  
  // Video walkthrough state
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState(null);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  const [error, setError] = useState('');

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  useEffect(() => {
    if (videoFile) {
      const url = URL.createObjectURL(videoFile);
      setVideoPreview(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setVideoPreview(null);
    }
  }, [videoFile]);

  const handleFileChange = (e) => {
    const newFiles = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...newFiles].slice(0, 8));
  };

  const removePhoto = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleVideoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 75 * 1024 * 1024) {
        setError('Video file size exceeds 75MB limit. Please choose a smaller video.');
        return;
      }
      setError('');
      setVideoFile(file);
    }
  };

  const removeVideo = () => {
    setVideoFile(null);
    setVideoPreview(null);
  };

  const availableAmenities = [
    'WiFi', 'Water', 'Electricity', 'Security Guard', 'Furnished',
    'Kitchen Space', 'Hot Shower', 'Parking', 'Balcony', 'Self-Contained'
  ];

  if (!isPremium) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <button
          onClick={() => navigate('/housing')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Housing</span>
        </button>

        <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 sm:p-12 border border-slate-100 dark:border-slate-700 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
            <Crown className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Premium Feature Locked</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Adding housing listings is exclusive to Premium members. Upgrade now to list your property with full photos and virtual video tours.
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
            <span>Premium also unlocks Marketplace, Opportunities & Sales listings</span>
          </div>
        </div>
        {PremiumModal}
      </div>
    );
  }

  const handleCheckbox = (amenity) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setUploadProgress(0);
    try {
      // 1. Upload photos if any
      let photoUrls = [];
      if (files.length > 0) {
        setUploadStatus('Uploading house photos...');
        photoUrls = await uploadImages(files);
      }

      // 2. Upload video file if provided
      const videoUrls = [];
      if (videoFile) {
        setUploadStatus('Uploading house video walkthrough...');
        const mediaRes = await uploadMedia([videoFile], (percent) => {
          setUploadProgress(percent);
        });
        if (mediaRes.urls && mediaRes.urls.length > 0) {
          videoUrls.push(mediaRes.urls[0]);
        }
      }

      // 3. Add video URL if pasted
      if (videoUrlInput.trim()) {
        videoUrls.push(videoUrlInput.trim());
      }

      setUploadStatus('Saving housing listing...');

      const payload = {
        ...formData,
        price: Number(formData.price),
        rooms: Number(formData.rooms),
        bathrooms: Number(formData.bathrooms),
        amenities: selectedAmenities,
        images: photoUrls,
        videos: videoUrls,
        video_url: videoUrls[0] || '',
      };

      const res = await api.post('/housing', payload);
      if (res.data.success) {
        if (res.data.data?.status === 'pending') {
          toast.success('Listing submitted! It will appear to other students once an admin approves it.');
        }
        navigate(`/housing/${res.data.data.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to create listing');
    } finally {
      setLoading(false);
      setUploadStatus('');
      setUploadProgress(0);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/housing')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Housing</span>
      </button>

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Post Student Accommodation 🏠</h1>
          <p className="text-xs text-slate-500 mt-1">
            List a room, shared flat, or apartment for students in Rwanda.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Listing Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Modern Single Room near ULK Gisozi"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                {formData.type === 'For Sale' ? 'Sale Price (RWF)' : 'Monthly Rent (RWF)'}
              </label>
              <input
                type="number"
                required
                placeholder={formData.type === 'For Sale' ? 'e.g. 45000000' : 'e.g. 120000'}
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Listing Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              >
                <option value="For Rent">For Rent (Monthly)</option>
                <option value="For Sale">For Sale (Purchase)</option>
                <option value="Shared Accommodation">Shared Accommodation</option>
                <option value="Hostel / Dormitory">Hostel / Dormitory</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                City / Region
              </label>
              <select
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              >
                <option value="Kigali">Kigali</option>
                <option value="Huye">Huye</option>
                <option value="Musanze">Musanze</option>
                <option value="Rubavu">Rubavu</option>
                <option value="Rwamagana">Rwamagana</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Neighborhood / Sector
              </label>
              <input
                type="text"
                placeholder="e.g. Gisozi, Kicukiro, Remera, Tumba"
                value={formData.area}
                onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Bedrooms
              </label>
              <input
                type="number"
                min="1"
                value={formData.rooms}
                onChange={(e) => setFormData({ ...formData, rooms: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Bathrooms
              </label>
              <input
                type="number"
                min="1"
                value={formData.bathrooms}
                onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              rows={4}
              required
              placeholder="Describe condition, proximity to campus, water availability, electricity meter, etc."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          {/* House Photos */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                House Photos (up to 8)
              </label>
              <span className="text-[11px] text-slate-400">
                {files.length}/8 selected
              </span>
            </div>
            <label
              htmlFor="housing-images"
              className="flex flex-col items-center justify-center w-full p-6 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-2xl bg-slate-50 dark:bg-slate-900 cursor-pointer hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-slate-800 transition group"
            >
              <ImagePlus className="w-8 h-8 text-slate-400 group-hover:text-blue-500 mb-2 transition-colors" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Click to upload house photos
              </span>
              <span className="text-[11px] text-slate-400 mt-1">
                JPG, PNG, WEBP or GIF — max 10MB each
              </span>
              <input
                id="housing-images"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {previews.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                {previews.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-video sm:aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 group"
                  >
                    <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      className="absolute top-1.5 right-1.5 p-1 bg-black/70 hover:bg-red-600 text-white rounded-full transition shadow"
                      title="Remove photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 bg-blue-600 text-white text-[9px] font-bold rounded">
                        Cover Photo
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* House Video Walkthrough */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-purple-600" />
                <span>House Video Walkthrough (Optional)</span>
              </label>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                Premium Virtual Tour
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Students love video tours! Upload a short walkthrough video from your phone (MP4, WebM, MOV up to 75MB) or paste a YouTube / video link.
            </p>

            {/* Video File Upload */}
            {!videoPreview ? (
              <label
                htmlFor="housing-video"
                className="flex flex-col items-center justify-center w-full p-5 border-2 border-dashed border-purple-200 dark:border-purple-800/60 rounded-xl bg-purple-50/40 dark:bg-purple-950/20 cursor-pointer hover:border-purple-500 hover:bg-purple-50/70 transition group text-center"
              >
                <Film className="w-7 h-7 text-purple-500 mb-1 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Click to upload a video walkthrough
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5">
                  MP4, WebM, MOV, MKV — max 75MB
                </span>
                <input
                  id="housing-video"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/ogg,video/*"
                  onChange={handleVideoChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="relative rounded-xl overflow-hidden border border-purple-200 dark:border-purple-800 bg-black">
                <video
                  src={videoPreview}
                  controls
                  className="w-full max-h-64 object-contain mx-auto"
                />
                <div className="p-2.5 bg-slate-900/90 text-white flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 truncate">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate font-semibold">{videoFile?.name}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      ({(videoFile?.size / (1024 * 1024)).toFixed(1)} MB)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={removeVideo}
                    className="p-1 text-slate-300 hover:text-red-400 hover:bg-white/10 rounded-lg transition"
                    title="Remove video"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Video URL Alternative */}
            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Or paste a video link (YouTube, Vimeo, Cloud link):
              </label>
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=... or https://example.com/tour.mp4"
                  value={videoUrlInput}
                  onChange={(e) => setVideoUrlInput(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none dark:text-white"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-2">
              Select Amenities Available
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {availableAmenities.map((amenity) => (
                <label
                  key={amenity}
                  className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedAmenities.includes(amenity)}
                    onChange={() => handleCheckbox(amenity)}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-slate-700 dark:text-slate-300">{amenity}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Contact Phone / WhatsApp
              </label>
              <input
                type="text"
                placeholder="+250 788 123 456"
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
                placeholder="contact@example.com"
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

          {loading && uploadStatus && (
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl space-y-1.5 text-xs text-blue-700 dark:text-blue-300">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  {uploadStatus}
                </span>
                {uploadProgress > 0 && <span className="font-mono font-extrabold">{uploadProgress}%</span>}
              </div>
              {uploadProgress > 0 && (
                <div className="w-full bg-blue-200 dark:bg-blue-900 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{uploadStatus || 'Publishing Listing...'}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Publish Housing Listing (with Photos &amp; Video Tour)</span>
              </>
            )}
          </button>
        </form>
      </div>
      {PremiumModal}
    </div>
  );
}
