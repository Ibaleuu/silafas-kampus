import React from 'react';
import { Menu, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export function Navbar({ onToggleSidebar, sidebarOpen = false, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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
          <div className={`navbar-account ${user.role === 'admin' ? 'navbar-account-admin' : ''}`}>
            <div className="navbar-avatar" aria-hidden="true">
              {user.name ? user.name.charAt(0).toUpperCase() : <UserIcon size={18} />}
            </div>
            <div className="navbar-account-text">
              <span className="navbar-account-name">{user.name}</span>
              <span className="navbar-account-role">{user.role}</span>
            </div>
          </div>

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
