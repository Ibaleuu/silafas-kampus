import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu, LogOut, User as UserIcon, Bell, CheckCheck, Sun, Moon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../services/api';
import { REPORT_STATUSES } from '../../services/reportLabels';
import { useNavigate } from 'react-router-dom';

const NOTIF_SEEN_KEY = 'silafas_notif_seen_at';

export function Navbar({ onToggleSidebar, sidebarOpen = false, title }) {
  const { user, isMahasiswa, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [updates, setUpdates] = useState([]);
  const [seenAt, setSeenAt] = useState(() => localStorage.getItem(NOTIF_SEEN_KEY) || '');
  const dropdownRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!isMahasiswa) return;
    try {
      const res = await api.getMyReports();
      const list = (res.data || [])
        .filter((r) => r.admin_updated_at || r.status !== 'Diajukan' || r.admin_note)
        .sort((a, b) => new Date(b.admin_updated_at || b.updated_at).getTime() - new Date(a.admin_updated_at || a.updated_at).getTime())
        .slice(0, 8);
      setUpdates(list);
    } catch {
      // silent background check
    }
  }, [isMahasiswa]);

  useEffect(() => {
    if (!isMahasiswa) return;
    loadNotifications();
    const onFocus = () => loadNotifications();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isMahasiswa, loadNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const unreadCount = updates.filter((r) => {
    const stamp = r.admin_updated_at || r.updated_at;
    if (!stamp) return false;
    if (!seenAt) return true;
    return new Date(stamp).getTime() > new Date(seenAt).getTime();
  }).length;

  const markAllSeen = () => {
    const nowIso = new Date().toISOString();
    localStorage.setItem(NOTIF_SEEN_KEY, nowIso);
    setSeenAt(nowIso);
  };

  const handleToggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      loadNotifications();
      if (unreadCount > 0) markAllSeen();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="mobile-toggle"
          onClick={onToggleSidebar}
          aria-label="Buka navigasi samping"
          aria-controls="dashboard-sidebar"
          aria-expanded={sidebarOpen}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <h2 className="page-title">{title}</h2>
      </div>

      {user && (
        <div className="navbar-right">
          <button
            type="button"
            className="btn btn-secondary btn-sm theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={isDark ? 'Mode Terang' : 'Mode Gelap'}
          >
            {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>

          {isMahasiswa && (
            <div className="notif-wrapper" ref={dropdownRef}>
              <button
                type="button"
                className="btn btn-secondary btn-sm notif-bell-btn"
                onClick={handleToggleNotif}
                aria-label="Notifikasi pembaruan laporan"
                title="Notifikasi pembaruan status"
              >
                <Bell size={16} aria-hidden="true" />
                {unreadCount > 0 && <span className="notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="notif-dropdown" role="dialog" aria-label="Notifikasi">
                  <div className="notif-dropdown-head">
                    <span>Pembaruan Laporan</span>
                    {updates.length > 0 && (
                      <button type="button" className="notif-read-btn" onClick={markAllSeen}>
                        <CheckCheck size={13} /> Tandai dibaca
                      </button>
                    )}
                  </div>
                  <div className="notif-dropdown-list">
                    {updates.length === 0 ? (
                      <p className="notif-empty">Belum ada pembaruan status dari petugas kampus.</p>
                    ) : (
                      updates.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="notif-item"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('/dashboard');
                          }}
                        >
                          <div className="notif-item-title">
                            <strong>{item.category}</strong> ·{' '}
                            <span className="notif-item-status">{REPORT_STATUSES[item.status]?.label || item.status}</span>
                          </div>
                          {item.admin_note && (
                            <div className="notif-item-note">“{item.admin_note}”</div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className={`navbar-account navbar-account-btn ${user.role === 'admin' ? 'navbar-account-admin' : ''}`}
            onClick={() => navigate('/profile')}
            title="Buka pengaturan profil & sandi"
          >
            <div className="navbar-avatar" aria-hidden="true">
              {user.name ? user.name.charAt(0).toUpperCase() : <UserIcon size={18} />}
            </div>
            <div className="navbar-account-text">
              <span className="navbar-account-name">{user.name}</span>
              <span className="navbar-account-role">{user.role}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="btn btn-secondary btn-sm navbar-logout"
            aria-label="Keluar dari akun"
            title="Keluar dari akun"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="logout-text">Keluar</span>
          </button>
        </div>
      )}
    </header>
  );
}
