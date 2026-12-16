import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LayoutGrid,
  ClipboardList,
  Users,
  UserCog,
  PlusCircle,
  Building2,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Sidebar({ isOpen, onClose }) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            zIndex: 35,
          }}
        />
      )}

      <aside id="dashboard-sidebar" className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo-icon">
            <Building2 size={22} />
          </div>
          <div className="sidebar-brand">
            <h1>SILAFAS</h1>
            <span>Portal Pengaduan Kampus</span>
          </div>
          {isOpen && (
            <button
              onClick={onClose}
              className="btn-ghost"
              style={{ marginLeft: 'auto', color: '#94a3b8' }}
              aria-label="Tutup navigasi"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-title">Menu Utama</div>

          {isAdmin ? (
            <>
              <NavLink
                to="/admin"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={onClose}
              >
                <LayoutGrid size={19} />
                <span>Ikhtisar</span>
              </NavLink>

              <NavLink
                to="/admin/reports"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={onClose}
              >
                <ClipboardList size={19} />
                <span>Data Laporan</span>
              </NavLink>

              <NavLink
                to="/admin/users"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={onClose}
              >
                <Users size={19} />
                <span>Pengguna</span>
              </NavLink>
            </>
          ) : (
            <>
              <NavLink
                to="/dashboard"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={onClose}
              >
                <LayoutDashboard size={19} />
                <span>Dashboard Saya</span>
              </NavLink>

              <NavLink
                to="/reports/create"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={onClose}
              >
                <PlusCircle size={19} />
                <span>Buat Laporan</span>
              </NavLink>
            </>
          )}

          <div className="nav-section-title">Akun</div>
          <NavLink
            to="/profile"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={onClose}
          >
            <UserCog size={19} />
            <span>Profil &amp; Sandi</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-badge-mini">
            <div className="user-avatar">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name || 'Pengguna'}</div>
              <span className={`user-role-tag ${user?.role || 'mahasiswa'}`}>
                {user?.role || 'mahasiswa'}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="btn-ghost"
              title="Keluar"
              style={{ color: '#94a3b8', padding: '6px', marginLeft: 'auto' }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
