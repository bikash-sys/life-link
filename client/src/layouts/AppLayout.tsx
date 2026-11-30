import React, { useState, ReactNode } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { Header } from '../components/layout/Header';

interface AppLayoutProps {
  children: ReactNode;
  activeNav?: string;
  title: string;
  subtitle?: string;
  onSelectNav?: (navId: string) => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  activeNav = 'dashboard',
  title,
  subtitle,
  onSelectNav,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="dashboard-layout">
      {/* Responsive Collapsible Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeNav={activeNav}
        onSelectNav={onSelectNav}
      />

      {/* Main Content Shell */}
      <div className="dashboard-main-wrapper">
        <Header
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          title={title}
          subtitle={subtitle}
        />
        <main className="dashboard-content-area">
          {children}
        </main>
      </div>
    </div>
  );
};
