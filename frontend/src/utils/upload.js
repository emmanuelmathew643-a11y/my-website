import api from './api';
import adminApi from './adminApi';
import { apiAssetUrl } from './apiUrl';

export async function uploadImages(files) {
  const list = files ? Array.from(files) : [];
  if (list.length === 0) return [];

  const formData = new FormData();
  list.forEach((file) => formData.append('images', file));

  try {
    const res = await api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (res.data?.success) {
      return (res.data.data?.urls || []).map(apiAssetUrl);
    }
    throw new Error(res.data?.error || 'Failed to upload images');
  } catch (err) {
    throw new Error(err.response?.data?.error || err.message || 'Failed to upload images');
  }
}

export async function uploadMedia(files, onProgress) {
  const list = files ? Array.from(files) : [];
  if (list.length === 0) return { urls: [], files: [] };

  const formData = new FormData();
  list.forEach((file) => formData.append('media', file));

  try {
    const res = await api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });
    if (res.data?.success) {
      return {
        urls: (res.data.data?.urls || []).map(apiAssetUrl),
        files: (res.data.data?.files || []).map((file) => ({ ...file, url: apiAssetUrl(file.url) })),
        primaryUrl: apiAssetUrl(res.data.data?.url || (res.data.data?.urls ? res.data.data.urls[0] : ''))
      };
    }
    throw new Error(res.data?.error || 'Failed to upload media files');
  } catch (err) {
    throw new Error(err.response?.data?.error || err.message || 'Failed to upload media files');
  }
}

export async function uploadAttachments(files, onProgress) {
  const list = files ? Array.from(files) : [];
  if (list.length === 0) return [];

  const formData = new FormData();
  list.forEach((file) => formData.append('files', file));

  try {
    const res = await api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });
    if (res.data?.success) {
      return (res.data.data?.files || []).map((file) => ({ ...file, url: apiAssetUrl(file.url) }));
    }
    throw new Error(res.data?.error || 'Failed to upload files');
  } catch (err) {
    throw new Error(err.response?.data?.error || err.message || 'Failed to upload files');
  }
}

export async function uploadAdminImages(files) {
  const list = files ? Array.from(files) : [];
  if (list.length === 0) return [];

  const formData = new FormData();
  list.forEach((file) => formData.append('images', file));

  try {
    const res = await adminApi.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (res.data?.success) {
      return (res.data.data?.urls || []).map(apiAssetUrl);
    }
    throw new Error(res.data?.error || 'Failed to upload images');
  } catch (err) {
    throw new Error(err.response?.data?.error || err.message || 'Failed to upload images');
  }
}

export default uploadImages;
