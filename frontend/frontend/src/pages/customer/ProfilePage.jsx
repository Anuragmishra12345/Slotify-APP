import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save, User } from 'lucide-react';
import authApi from '../../api/authApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import StatusBadge from '../../components/common/StatusBadge';

export default function ProfilePage() {
  const { updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // A5: Load current profile details on mount
  useEffect(() => {
    let active = true;
    setLoading(true);
    authApi
      .getProfile()
      .then((res) => {
        if (!active) return;
        setProfile(res.data);
        setName(res.data.name || '');
        setPhone(res.data.phone || '');
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load profile.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // A6: Save updated name and phone
  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!name.trim()) {
      setError('Name cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      const res = await authApi.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
      });
      setProfile(res.data);
      updateUser({ name: res.data.name, phone: res.data.phone });
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  // A4: Sign out
  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading your profile..." />;
  }

  return (
    <section className="page-section">
      <div className="container" style={{ maxWidth: 640 }}>
        <div className="page-header">
          <div>
            <h1 className="page-title">Account Profile</h1>
            <p className="page-subtitle">Manage your personal details and session</p>
          </div>
          <button type="button" className="btn btn-danger-outline" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <ErrorAlert message={success} variant="success" onDismiss={() => setSuccess('')} />

        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <User size={18} color="var(--brand-primary)" />
              <h2 className="card-title">Personal Information</h2>
            </div>
            {profile?.role && <StatusBadge status="ACTIVE" label={profile.role} />}
          </div>

          <form onSubmit={handleSave} className="card-body">
            <div className="form-group">
              <label htmlFor="profile-email" className="form-label">
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                className="form-control"
                value={profile?.email || ''}
                disabled
              />
              <div className="form-hint">Email address cannot be changed.</div>
            </div>

            <div className="form-group">
              <label htmlFor="profile-name" className="form-label">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="profile-phone" className="form-label">
                Phone Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                className="form-control"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={16} />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
