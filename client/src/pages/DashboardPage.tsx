import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { Sidebar } from '../components/layout/Sidebar';
import { Header } from '../components/layout/Header';
import { StatCard } from '../components/dashboard/StatCard';
import { BloodInventory } from '../components/dashboard/BloodInventory';
import { MedicineInventory } from '../components/dashboard/MedicineInventory';
import { RecentActivity } from '../components/dashboard/RecentActivity';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { apiClient } from '../api/client';
import { DashboardStat, BloodGroupSummary, MedicineItem, RecentActivityItem } from '../types';
import { DashboardSummary } from '../types/api';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activities, setActivities] = useState<RecentActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryData, activityData] = await Promise.all([
        apiClient.getDashboardSummary(),
        apiClient.listActivities({ limit: 5 }),
      ]);
      setSummary(summaryData);
      setActivities(
        activityData.map((item) => ({
          id: item.id,
          title: item.title,
          timestamp: item.timestamp,
          type: item.type,
          detail: item.detail,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard summary from backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const metrics = summary?.metrics;

  const statCards: DashboardStat[] = [
    {
      id: 'total-blood-units',
      label: 'Total Blood Units',
      value: `${(metrics?.totalBloodUnits ?? 0).toLocaleString()} Units`,
      subtext: `Across ${metrics?.totalBloodBatches ?? 0} active batches`,
      badgeText: metrics && metrics.expiringBloodBatchesCount > 0 ? `${metrics.expiringBloodBatchesCount} expiring soon` : 'Live Stock',
      badgeType: metrics && metrics.expiringBloodBatchesCount > 0 ? 'warning' : 'neutral',
    },
    {
      id: 'critical-blood-groups',
      label: 'Critical Blood Groups',
      value: `${metrics?.criticalBloodGroupsCount ?? 0} Groups`,
      subtext: 'Below minimum safe reserve',
      badgeText: metrics && metrics.criticalBloodGroupsCount > 0 ? 'Urgent Need' : 'Stable',
      badgeType: metrics && metrics.criticalBloodGroupsCount > 0 ? 'critical' : 'success',
    },
    {
      id: 'medicines-available',
      label: 'Medicines Available',
      value: `${(metrics?.totalMedicineUnits ?? 0).toLocaleString()} Items`,
      subtext: `${metrics?.lowStockMedicinesCount ?? 0} batch(es) low in stock`,
      badgeText: metrics && metrics.lowStockMedicinesCount > 0 ? 'Low Alerts' : 'Stocked',
      badgeType: metrics && metrics.lowStockMedicinesCount > 0 ? 'warning' : 'success',
    },
    {
      id: 'active-requests',
      label: 'Active Requests',
      value: `${metrics?.activeRequestsCount ?? 0} Requests`,
      subtext: `${metrics?.verifiedFacilitiesCount ?? 0} verified facilities online`,
      badgeText: 'Open Queue',
      badgeType: metrics && metrics.activeRequestsCount > 0 ? 'warning' : 'neutral',
    },
  ];

  const bloodGroups: BloodGroupSummary[] = summary?.bloodGroups || [];
  const medicines: MedicineItem[] = summary?.medicineOverview || [];

  return (
    <div className="dashboard-layout">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeNav="dashboard"
      />

      <div className="dashboard-main-wrapper">
        <Header
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          title="Dashboard"
          subtitle="Overview of blood and essential medicine availability."
        />

        <main className="dashboard-content-area">
          <div className="notice-container">
            <MedicalNotice />
          </div>

          {error && (
            <div className="admin-alert-banner alert-danger" role="alert" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertTriangle size={18} />
                <span>{error}</span>
              </div>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => void loadDashboard()}
              >
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Quick Toolbar */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => void loadDashboard()}
              disabled={loading}
            >
              <RefreshCw size={14} />
              <span>{loading ? 'Refreshing...' : 'Refresh Overview'}</span>
            </button>
          </div>

          {/* 4 Summary Metric Cards */}
          <section className="stats-grid-container" aria-label="Key Inventory Metrics">
            {statCards.map((stat) => {
              const target =
                stat.id === 'total-blood-units' || stat.id === 'critical-blood-groups'
                  ? '/blood-inventory'
                  : stat.id === 'medicines-available'
                  ? '/medicine-inventory'
                  : '/requests';
              return (
                <StatCard
                  key={stat.id}
                  stat={stat}
                  onClick={() => navigate(target)}
                />
              );
            })}
          </section>

          {loading && !summary ? (
            <div className="dashboard-section" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
              Loading live inventory and requisition summary...
            </div>
          ) : (
            <>
              <div className="dashboard-grid-row">
                <BloodInventory items={bloodGroups} />
              </div>

              <div className="dashboard-split-grid">
                <div className="split-grid-primary">
                  <MedicineInventory medicines={medicines} />
                </div>
                <div className="split-grid-secondary">
                  <RecentActivity activities={activities} />
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
