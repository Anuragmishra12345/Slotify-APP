import { useCallback, useEffect, useRef, useState } from 'react';

import {
  Building2,
  Edit3,
  Plus,
  Save,
  X,
  Upload,
  Trash2,
} from 'lucide-react';

import venueApi from '../../api/venueApi';

import {
  getApiErrorMessage,
  isRequestCancelled,
} from '../../api/axiosClient';

import {
  IMAGE_ACCEPT,
  isDatabaseImage,
  isValidImageUrl,
  validateImageFile,
  formatFileSize,
  createImagePreview,
  revokeImagePreview,
} from '../../utils/imageUtils';

import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';
import VenueImage from '../../components/common/VenueImage';

const INITIAL_FORM = {
  name: '',
  description: '',
  address: '',
  city: '',
  mapUrl: '',
  imageUrl: '',
  rules: '',
  openingTime: '06:00',
  closingTime: '22:00',
  sportIds: [],
};

export default function VenueManagementPage() {
  const [venues, setVenues] = useState([]);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingVenueId, setEditingVenueId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  // Image management states
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [existingImageUrl, setExistingImageUrl] = useState('');
  const [removeImage, setRemoveImage] = useState(false);
  const [imageRefreshKey, setImageRefreshKey] = useState(0);

  // Preserve successful venue creation or update
  // when a subsequent image operation fails.
  const [pendingImageOperation, setPendingImageOperation] =
    useState(null);

  const submittingRef = useRef(false);
  const loadControllerRef = useRef(null);
  const imageInputRef = useRef(null);

  // ==========================================
  // LOAD SPORTS AND MANAGER VENUES
  // ==========================================

  const loadData = useCallback(async () => {
    loadControllerRef.current?.abort();

    const controller = new AbortController();

    loadControllerRef.current = controller;

    setLoading(true);
    setError('');

    try {
      const [sportsRes, venuesRes] = await Promise.all([
        venueApi.getSports({
          signal: controller.signal,
        }),

        venueApi.getManagerVenues({
          signal: controller.signal,
        }),
      ]);

      if (controller.signal.aborted) return;

      setSports(
        Array.isArray(sportsRes.data)
          ? sportsRes.data
          : []
      );

      setVenues(
        Array.isArray(venuesRes.data)
          ? venuesRes.data
          : []
      );

    } catch (err) {
      if (
        controller.signal.aborted ||
        isRequestCancelled(err)
      ) {
        return;
      }

      setError(
        getApiErrorMessage(
          err,
          'Failed to load your venues.'
        )
      );

    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadData();

    return () => {
      loadControllerRef.current?.abort();
    };
  }, [loadData]);

  // ==========================================
  // IMAGE PREVIEW
  // ==========================================

  useEffect(() => {
    if (!selectedImage) {
      setImagePreview(null);
      return;
    }

    const preview = createImagePreview(selectedImage);

    setImagePreview(preview);

    return () => {
      revokeImagePreview(preview);
    };
  }, [selectedImage]);

  // ==========================================
  // IMAGE MANAGEMENT FUNCTIONS
  // ==========================================

  const resetImageState = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setExistingImageUrl('');
    setRemoveImage(false);
    setPendingImageOperation(null);

    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const clearSelectedImage = () => {
    setSelectedImage(null);

    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const handleImageSelection = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const validationError = validateImageFile(file);

    if (validationError) {
      clearSelectedImage();
      setError(validationError);
      e.target.value = '';
      return;
    }

    setError('');
    setSelectedImage(file);
    setRemoveImage(false);
  };

  const handleRemoveImage = () => {
    clearSelectedImage();

    setRemoveImage(true);

    setForm((prev) => ({
      ...prev,
      imageUrl: '',
    }));

    setError('');
  };

  const handleRestoreImage = () => {
    setRemoveImage(false);

    setForm((prev) => ({
      ...prev,
      imageUrl: isDatabaseImage(existingImageUrl)
        ? ''
        : existingImageUrl,
    }));
  };

  const handleImageUrlChange = (value) => {
    clearSelectedImage();

    setRemoveImage(false);

    setForm((prev) => ({
      ...prev,
      imageUrl: value,
    }));
  };

  // ==========================================
  // FORM MANAGEMENT
  // ==========================================

  const closeForm = () => {
    if (submittingRef.current) return;

    const detailsAlreadySaved =
      Boolean(pendingImageOperation);

    setShowForm(false);
    setEditingVenueId(null);
    setForm(INITIAL_FORM);
    setError('');

    resetImageState();

    if (detailsAlreadySaved) {
      setSuccess(
        'Venue details were saved. You can manage its image using Edit Details.'
      );

      setImageRefreshKey((prev) => prev + 1);

      loadData();
    }
  };

  const openCreateForm = () => {
    if (submittingRef.current || showForm) return;

    resetImageState();

    setEditingVenueId(null);
    setForm(INITIAL_FORM);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const openEditForm = (venue) => {
    if (submittingRef.current || showForm) return;

    resetImageState();

    setEditingVenueId(venue.id);

    setExistingImageUrl(venue.imageUrl || '');

    setForm({
      name: venue.name || '',
      description: venue.description || '',
      address: venue.address || '',
      city: venue.city || '',
      mapUrl: venue.mapUrl || '',

      imageUrl: isDatabaseImage(venue.imageUrl)
        ? ''
        : venue.imageUrl || '',

      rules: venue.rules || '',
      openingTime: venue.openingTime?.slice(0, 5) || '06:00',
      closingTime: venue.closingTime?.slice(0, 5) || '22:00',
      sportIds: (venue.sports || []).map((s) => s.id),
    });

    setShowForm(true);
    setError('');
    setSuccess('');
  };

  // Existing sports selection functionality
  const toggleSport = (id) => {
    setForm((prev) => {
      const exists = prev.sportIds.includes(id);

      return {
        ...prev,

        sportIds: exists
          ? prev.sportIds.filter((s) => s !== id)
          : [...prev.sportIds, id],
      };
    });
  };

  // ==========================================
  // IMAGE API OPERATIONS
  // ==========================================

  const executeImageOperation = async (operation) => {
    if (!operation) return;

    if (operation.type === 'UPLOAD') {
      await venueApi.uploadVenueImage(
        operation.venueId,
        operation.file
      );

      return;
    }

    if (operation.type === 'DELETE') {
      try {
        await venueApi.deleteVenueImage(
          operation.venueId
        );

      } catch (err) {
        // The previous deletion may already have succeeded.
        if (err?.response?.status !== 404) {
          throw err;
        }
      }

      return;
    }

    throw new Error('Unsupported image operation.');
  };

  // ==========================================
  // SUBMIT VENUE DETAILS AND IMAGE
  // ==========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submittingRef.current) return;

    setError('');
    setSuccess('');

    // Validate venue details only when they
    // have not already been saved.
    if (!pendingImageOperation) {
      if (
        !form.name.trim() ||
        !form.address.trim() ||
        !form.city.trim()
      ) {
        setError(
          'Venue name, address, and city are required.'
        );
        return;
      }

      if (form.name.trim().length < 3) {
        setError(
          'Venue name must contain at least 3 characters.'
        );
        return;
      }

      if (form.sportIds.length === 0) {
        setError(
          'Please select at least one sport offered at this venue.'
        );
        return;
      }

      if (
        !form.openingTime ||
        !form.closingTime ||
        form.openingTime >= form.closingTime
      ) {
        setError(
          'Closing time must be later than opening time.'
        );
        return;
      }

      if (
        !selectedImage &&
        !isValidImageUrl(form.imageUrl.trim())
      ) {
        setError('Please enter a valid image URL.');
        return;
      }

      if (
        form.imageUrl.trim() &&
        isDatabaseImage(form.imageUrl.trim())
      ) {
        setError(
          'Please upload an image or enter an external image URL.'
        );
        return;
      }

      if (selectedImage) {
        const validationError =
          validateImageFile(selectedImage);

        if (validationError) {
          setError(validationError);
          return;
        }
      }
    }

    submittingRef.current = true;
    setSubmitting(true);

    let imageOperation = pendingImageOperation;

    let detailsSaved = Boolean(pendingImageOperation);

    let savedVenueId =
      pendingImageOperation?.venueId || editingVenueId;

    const wasEditing = pendingImageOperation
      ? pendingImageOperation.wasEditing
      : Boolean(editingVenueId);

    try {
      // ==========================================
      // STEP 1: SAVE VENUE DETAILS
      // ==========================================

      if (!detailsSaved) {
        const hadDatabaseImage =
          isDatabaseImage(existingImageUrl);

        const externalImageUrl =
          form.imageUrl.trim();

        let payloadImageUrl =
          externalImageUrl || null;

        // Preserve existing image until a replacement
        // or deletion succeeds.
        if (selectedImage) {
          payloadImageUrl = existingImageUrl || null;

        } else if (hadDatabaseImage) {
          if (removeImage || !externalImageUrl) {
            payloadImageUrl = existingImageUrl;
          }

        } else if (removeImage) {
          payloadImageUrl = null;
        }

        const payload = {
          ...form,
          name: form.name.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          description: form.description.trim(),
          mapUrl: form.mapUrl.trim(),
          rules: form.rules.trim(),
          imageUrl: payloadImageUrl,
        };

        let response;

        if (editingVenueId) {
          response =
            await venueApi.updateManagerVenue(
              editingVenueId,
              payload
            );

        } else {
          response =
            await venueApi.createManagerVenue(payload);
        }

        detailsSaved = true;

        savedVenueId =
          response.data?.id || editingVenueId;

        if (!savedVenueId) {
          setShowForm(false);
          setEditingVenueId(null);
          setForm(INITIAL_FORM);

          resetImageState();

          await loadData();

          setError(
            'Venue details were saved, but the response did not contain a venue ID. ' +
            'Open the saved venue using Edit Details to manage its image.'
          );

          return;
        }

        setEditingVenueId(savedVenueId);

        // Determine the required image operation.
        if (selectedImage) {
          imageOperation = {
            type: 'UPLOAD',
            venueId: savedVenueId,
            file: selectedImage,
            wasEditing,
          };

        } else if (
          hadDatabaseImage &&
          (removeImage || externalImageUrl)
        ) {
          imageOperation = {
            type: 'DELETE',
            venueId: savedVenueId,
            wasEditing,
          };
        }

        // Preserve operation for retry before calling
        // the image endpoint.
        if (imageOperation) {
          setPendingImageOperation(imageOperation);
        }
      }

      // ==========================================
      // STEP 2: UPLOAD OR DELETE VENUE IMAGE
      // ==========================================

      if (imageOperation) {
        await executeImageOperation(imageOperation);
      }

      // ==========================================
      // STEP 3: COMPLETE SUCCESSFUL SUBMISSION
      // ==========================================

      setImageRefreshKey((prev) => prev + 1);

      if (wasEditing) {
        setSuccess(
          'Venue updated! If it was rejected, its status has reset to PENDING for review.'
        );

      } else {
        setSuccess(
          'Venue submitted in PENDING status for Admin approval.'
        );
      }

      setShowForm(false);
      setEditingVenueId(null);
      setForm(INITIAL_FORM);

      resetImageState();

      await loadData();

    } catch (err) {
      // Venue details have already been saved.
      // Retry only the failed image operation.
      if (
        detailsSaved &&
        savedVenueId &&
        imageOperation
      ) {
        setPendingImageOperation(imageOperation);

        setError(
          'Venue details have been saved, but the image operation failed. ' +
          getApiErrorMessage(
            err,
            'Please retry the image operation.'
          )
        );

      } else {
        setError(
          getApiErrorMessage(
            err,
            'Failed to save venue.'
          )
        );
      }

    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const detailsDisabled =
    submitting || Boolean(pendingImageOperation);

  const imageControlsDisabled =
    submitting || Boolean(pendingImageOperation);

  const currentPreviewUrl = removeImage
    ? null
    : form.imageUrl ||
      (
        isDatabaseImage(existingImageUrl)
          ? existingImageUrl
          : null
      );

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <DashboardLayout
      title="My Venues"
      subtitle="Register new sports facilities or update existing venue submissions"
      actions={
        !showForm && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={openCreateForm}
            disabled={submitting}
          >
            <Plus size={16} /> Register New Venue
          </button>
        )
      }
    >
      <ErrorAlert
        message={error}
        onDismiss={() => setError('')}
      />

      <ErrorAlert
        message={success}
        variant="success"
        onDismiss={() => setSuccess('')}
      />

      {/* ==========================================
          VENUE REGISTRATION AND EDIT FORM
          ========================================== */}

      {showForm && (
        <div
          className="card"
          style={{ marginBottom: 24 }}
        >
          <div className="card-header">
            <h2 className="card-title">
              {pendingImageOperation
                ? 'Complete Venue Image Operation'
                : editingVenueId
                  ? 'Edit Venue Details'
                  : 'Register New Sports Venue'}
            </h2>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={closeForm}
              disabled={submitting}
            >
              <X size={16} /> Cancel
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="card-body"
          >
            {pendingImageOperation && (
              <div
                className="alert alert-error"
                style={{ marginBottom: 16 }}
              >
                Venue details have already been saved.
                Retry the image operation without
                submitting the venue details again.
                You may also close this form and
                manage the image later.
              </div>
            )}

            <div className="grid grid-2">
              <div className="form-group">
                <label
                  className="form-label"
                  htmlFor="venue-name"
                >
                  Venue Name *
                </label>

                <input
                  id="venue-name"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Ace Badminton Arena"
                  value={form.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                    })
                  }
                  disabled={detailsDisabled}
                  required
                />
              </div>

              <div className="form-group">
                <label
                  className="form-label"
                  htmlFor="venue-city"
                >
                  City *
                </label>

                <input
                  id="venue-city"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Pune"
                  value={form.city}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      city: e.target.value,
                    })
                  }
                  disabled={detailsDisabled}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label
                className="form-label"
                htmlFor="venue-address"
              >
                Full Address *
              </label>

              <input
                id="venue-address"
                type="text"
                className="form-control"
                placeholder="Street, area, landmark"
                value={form.address}
                onChange={(e) =>
                  setForm({
                    ...form,
                    address: e.target.value,
                  })
                }
                disabled={detailsDisabled}
                required
              />
            </div>

            <div className="form-group">
              <label
                className="form-label"
                htmlFor="venue-description"
              >
                Description
              </label>

              <textarea
                id="venue-description"
                className="form-control"
                placeholder="Describe your courts, turf quality, parking, changing rooms..."
                value={form.description}
                onChange={(e) =>
                  setForm({
                    ...form,
                    description: e.target.value,
                  })
                }
                disabled={detailsDisabled}
              />
            </div>

            {/* ==========================================
                VENUE IMAGE MANAGEMENT
                ========================================== */}

            <div className="form-group">
              <label className="form-label">
                Venue Cover Image
              </label>

              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Selected venue preview"
                  style={{
                    width: '100%',
                    height: 220,
                    objectFit: 'cover',
                    borderRadius: 8,
                    marginBottom: 12,
                  }}
                />
              ) : (
                <VenueImage
                  venueId={editingVenueId}
                  imageUrl={currentPreviewUrl}
                  access="manager"
                  refreshKey={imageRefreshKey}
                  alt="Venue cover image"
                  style={{
                    height: 220,
                    marginBottom: 12,
                    borderRadius: 8,
                    overflow: 'hidden',
                  }}
                />
              )}

              <label
                className="form-label"
                htmlFor="venue-image-file"
              >
                <Upload size={16} /> Upload Image
              </label>

              <input
                id="venue-image-file"
                ref={imageInputRef}
                type="file"
                className="form-control"
                accept={IMAGE_ACCEPT}
                onChange={handleImageSelection}
                disabled={imageControlsDisabled}
              />

              <small
                style={{
                  display: 'block',
                  marginTop: 6,
                  color: 'var(--text-muted)',
                }}
              >
                Supported formats: JPEG, PNG and WEBP.
                Maximum size: 5 MB.
              </small>

              {selectedImage && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    marginTop: 12,
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.86rem',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {selectedImage.name}
                    {' — '}
                    {formatFileSize(selectedImage.size)}
                  </span>

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={clearSelectedImage}
                    disabled={imageControlsDisabled}
                  >
                    <X size={14} /> Clear Selection
                  </button>
                </div>
              )}

              <div style={{ marginTop: 14 }}>
                <label
                  className="form-label"
                  htmlFor="venue-image-url"
                >
                  Image URL (Optional)
                </label>

                <input
                  id="venue-image-url"
                  type="url"
                  className="form-control"
                  placeholder="https://..."
                  value={form.imageUrl}
                  onChange={(e) =>
                    handleImageUrlChange(e.target.value)
                  }
                  disabled={
                    imageControlsDisabled ||
                    Boolean(selectedImage)
                  }
                />

                <small
                  style={{
                    display: 'block',
                    marginTop: 6,
                    color: 'var(--text-muted)',
                  }}
                >
                  Alternatively, provide an external
                  image URL instead of uploading a file.
                </small>
              </div>

              {(
                existingImageUrl ||
                form.imageUrl ||
                selectedImage
              ) && !removeImage && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 12 }}
                  onClick={handleRemoveImage}
                  disabled={imageControlsDisabled}
                >
                  <Trash2 size={14} /> Remove Image
                </button>
              )}

              {removeImage && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    marginTop: 10,
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.84rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    The image will be removed when
                    you save the venue.
                  </span>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleRestoreImage}
                    disabled={imageControlsDisabled}
                  >
                    Undo Removal
                  </button>
                </div>
              )}
            </div>

            {/* Existing Google Maps Link */}

            <div className="form-group">
              <label
                className="form-label"
                htmlFor="venue-map-url"
              >
                Google Maps Link
              </label>

              <input
                id="venue-map-url"
                type="url"
                className="form-control"
                placeholder="https://maps.google.com/..."
                value={form.mapUrl}
                onChange={(e) =>
                  setForm({
                    ...form,
                    mapUrl: e.target.value,
                  })
                }
                disabled={detailsDisabled}
              />
            </div>

            {/* Existing operating hours */}

            <div className="grid grid-2">
              <div className="form-group">
                <label
                  className="form-label"
                  htmlFor="venue-opening-time"
                >
                  Default Opening Time *
                </label>

                <input
                  id="venue-opening-time"
                  type="time"
                  className="form-control"
                  value={form.openingTime}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      openingTime: e.target.value,
                    })
                  }
                  disabled={detailsDisabled}
                  required
                />
              </div>

              <div className="form-group">
                <label
                  className="form-label"
                  htmlFor="venue-closing-time"
                >
                  Default Closing Time *
                </label>

                <input
                  id="venue-closing-time"
                  type="time"
                  className="form-control"
                  value={form.closingTime}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      closingTime: e.target.value,
                    })
                  }
                  disabled={detailsDisabled}
                  required
                />
              </div>
            </div>

            {/* Existing sports selection */}

            <div className="form-group">
              <label className="form-label">
                Sports Offered *
              </label>

              <div className="chip-row">
                {sports.map((sport) => {
                  const selected =
                    form.sportIds.includes(sport.id);

                  return (
                    <button
                      key={sport.id}
                      type="button"
                      className={`chip ${
                        selected ? 'active' : ''
                      }`}
                      onClick={() =>
                        toggleSport(sport.id)
                      }
                      disabled={detailsDisabled}
                      aria-pressed={selected}
                    >
                      {sport.icon || '🏅'} {sport.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Existing venue rules */}

            <div className="form-group">
              <label
                className="form-label"
                htmlFor="venue-rules"
              >
                Venue Rules &amp; Guidelines
              </label>

              <textarea
                id="venue-rules"
                className="form-control"
                placeholder="e.g. Non-marking shoes mandatory on badminton courts."
                value={form.rules}
                onChange={(e) =>
                  setForm({
                    ...form,
                    rules: e.target.value,
                  })
                }
                disabled={detailsDisabled}
              />
            </div>

            {/* Existing form action buttons */}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                onClick={closeForm}
                disabled={submitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                <Save size={16} />

                {submitting
                  ? 'Saving...'
                  : pendingImageOperation
                    ? 'Retry Image Operation'
                    : editingVenueId
                      ? 'Save & Resubmit'
                      : 'Submit Venue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==========================================
          MANAGER VENUE LIST
          ========================================== */}

      {loading ? (
        <LoadingSpinner
          message="Loading your venues..."
        />
      ) : venues.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No venues registered"
          description="Create your first sports venue to start adding courts and accepting bookings."
          action={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openCreateForm}
              disabled={submitting || showForm}
            >
              Register Venue
            </button>
          }
        />
      ) : (
        <div className="grid grid-2">
          {venues.map((v) => (
            <div
              key={v.id}
              className="card card-body"
            >
              {/* Venue cover image */}

              <VenueImage
                venueId={v.id}
                imageUrl={v.imageUrl}
                access="manager"
                alt={v.name}
                refreshKey={imageRefreshKey}
                style={{
                  height: 200,
                  marginBottom: 16,
                  borderRadius: 8,
                  overflow: 'hidden',
                }}
              />

              {/* Existing venue name and status */}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  marginBottom: 10,
                }}
              >
                <div>
                  <h3
                    style={{
                      fontSize: '1.1rem',
                      marginBottom: 4,
                    }}
                  >
                    {v.name}
                  </h3>

                  <div
                    style={{
                      fontSize: '0.86rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {[v.address, v.city]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                </div>

                <StatusBadge status={v.status} />
              </div>

              {/* Existing rejection reason */}

              {v.status === 'REJECTED' &&
                v.rejectionReason && (
                  <div
                    className="alert alert-error"
                    style={{
                      padding: '8px 12px',
                      fontSize: '0.84rem',
                    }}
                  >
                    <strong>Rejection reason:</strong>
                    {' '}
                    {v.rejectionReason}
                  </div>
                )}

              {/* Existing sports badges */}

              <div
                className="chip-row"
                style={{ marginBottom: 14 }}
              >
                {(v.sports || []).map((s) => (
                  <span
                    key={s.id || s.name}
                    className="badge badge-neutral"
                  >
                    {s.name}
                  </span>
                ))}
              </div>

              {/* Existing hours and edit button */}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  paddingTop: 12,
                  borderTop:
                    '1px solid var(--border-color)',
                }}
              >
                <span
                  style={{
                    fontSize: '0.84rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  Hours: {v.openingTime?.slice(0, 5)}
                  {' – '}
                  {v.closingTime?.slice(0, 5)}
                </span>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openEditForm(v)}
                  disabled={submitting || showForm}
                >
                  <Edit3 size={14} /> Edit Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}