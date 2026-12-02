import { useEffect, useState } from 'react';

import venueApi from '../../api/venueApi';

import {
  isRequestCancelled,
} from '../../api/axiosClient';

import {
  isDatabaseImage,
  resolveImageUrl,
  createImagePreview,
  revokeImagePreview,
} from '../../utils/imageUtils';

export default function VenueImage({
  venueId,
  imageUrl,
  alt = 'Venue image',
  access = 'public',
  className = '',
  style = {},
  refreshKey = 0,
}) {
  const [src, setSrc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    let active = true;
    let objectUrl = null;

    setSrc(null);
    setFailed(false);
    setLoading(true);

    const loadImage = async () => {
      if (!imageUrl) {
        setLoading(false);
        return;
      }

      try {
        // External image URLs and public database images
        if (
          !isDatabaseImage(imageUrl) ||
          access === 'public'
        ) {
          const resolvedUrl = resolveImageUrl(imageUrl);

          if (!resolvedUrl) {
            setFailed(true);
            setLoading(false);
            return;
          }

          // Refresh database image after replacement
          const finalUrl = isDatabaseImage(imageUrl)
            ? `${resolvedUrl}?v=${encodeURIComponent(refreshKey)}`
            : resolvedUrl;

          setSrc(finalUrl);
          return;
        }

        // Protected database image retrieval
        if (!venueId) {
          setFailed(true);
          setLoading(false);
          return;
        }

        const config = {
          signal: controller.signal,
        };

        let response;

        if (access === 'manager') {
          response = await venueApi.getManagerVenueImage(
            venueId,
            config
          );
        } else if (access === 'admin') {
          const { default: adminApi } = await import(
            '../../api/adminApi'
          );

          if (!active) return;

          response = await adminApi.getAdminVenueImage(
            venueId,
            config
          );
        } else {
          throw new Error('Invalid image access type');
        }

        if (!active) return;

        const blob = response.data;

        if (
          !(blob instanceof Blob) ||
          blob.size === 0 ||
          !blob.type.startsWith('image/')
        ) {
          throw new Error('Invalid image response');
        }

        objectUrl = createImagePreview(blob);

        if (!objectUrl) {
          throw new Error('Unable to create image preview');
        }

        setSrc(objectUrl);

      } catch (error) {
        if (!active || isRequestCancelled(error)) {
          return;
        }

        setFailed(true);
        setLoading(false);
      }
    };

    loadImage();

    return () => {
      active = false;

      controller.abort();

      if (objectUrl) {
        revokeImagePreview(objectUrl);
      }
    };

  }, [venueId, imageUrl, access, refreshKey]);

  return (
    <div
      className={`venue-image-container ${className}`}
      style={style}
      aria-busy={loading}
    >
      {loading && !failed && (
        <div
          className="venue-image-placeholder"
          role="status"
        >
          <span className="venue-image-loader" />
          <span>Loading image...</span>
        </div>
      )}

      {src && !failed && (
        <img
          key={src}
          src={src}
          alt={alt}
          className="venue-image"
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          style={{
            display: loading ? 'none' : 'block',
          }}
          onLoad={() => {
            setLoading(false);
          }}
          onError={() => {
            setFailed(true);
            setLoading(false);
          }}
        />
      )}

      {!loading && (!src || failed) && (
        <div className="venue-image-placeholder">
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="2"
            />

            <circle cx="8.5" cy="8.5" r="1.5" />

            <path d="m21 15-5-5L5 21" />
          </svg>

          <span>
            {failed
              ? 'Image unavailable'
              : 'No image available'}
          </span>
        </div>
      )}
    </div>
  );
}