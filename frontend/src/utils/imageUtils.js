import { API_BASE_URL } from '../api/axiosClient';

// Maximum allowed image size: 5 MB
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// Supported image formats
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const IMAGE_ACCEPT = ALLOWED_IMAGE_TYPES.join(',');

// Identify images stored in MySQL
export function isDatabaseImage(imageUrl) {
  if (typeof imageUrl !== 'string') {
    return false;
  }

  return /^\/api\/venues\/\d+\/image$/.test(
    imageUrl.trim()
  );
}

// Resolve database image paths and external image URLs
export function resolveImageUrl(imageUrl) {
  if (typeof imageUrl !== 'string') {
    return null;
  }

  const url = imageUrl.trim();

  if (!url) {
    return null;
  }

  // MySQL-stored image
  if (isDatabaseImage(url)) {
    return `${API_BASE_URL}${url}`;
  }

  // Existing external image URL
  try {
    const parsedUrl = new URL(url);

    if (
      parsedUrl.protocol === 'http:' ||
      parsedUrl.protocol === 'https:'
    ) {
      return parsedUrl.href;
    }
  } catch {
    return null;
  }

  return null;
}

// Validate manually entered image URL
export function isValidImageUrl(imageUrl) {
  if (imageUrl == null || imageUrl === '') {
    return true;
  }

  return resolveImageUrl(imageUrl) !== null;
}

// Validate selected image before uploading
export function validateImageFile(file) {
  if (!file) {
    return 'Please select an image.';
  }

  if (file.size === 0) {
    return 'The selected image is empty.';
  }

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Only JPEG, PNG and WEBP images are allowed.';
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return 'Image size must not exceed 5 MB.';
  }

  return null;
}

// Format image file size
export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Create temporary preview URL
export function createImagePreview(file) {
  if (!(file instanceof Blob)) {
    return null;
  }

  return URL.createObjectURL(file);
}

// Release temporary preview URL
export function revokeImagePreview(previewUrl) {
  if (
    typeof previewUrl === 'string' &&
    previewUrl.startsWith('blob:')
  ) {
    URL.revokeObjectURL(previewUrl);
  }
}
