import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  ScrollText,
  Search,
  RefreshCw,
  AlertTriangle,
  Droplet,
  Pill,
  ArrowRightLeft,
  Clock,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { apiClient } from '../api/client';
import { ActivityFeedItem } from '../types/api';

type ActivityCategoryFilter = 'ALL' | 'BLOOD' | 'MEDICINE' | 'REQUEST' | 'FACILITY';

export const ActivityLogsPage: React.FC = () => {
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<ActivityCategoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await apiClient.listActivities({
        type: categoryFilter,
        search: searchQuery,
        limit: 50,
      });
      setActivities(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load activity records.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, searchQuery]);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities]);

  const getTypeIcon = (type: ActivityFeedItem['type']) => {
    if (type === 'blood') return <Droplet size={16} className="activity-icon-blood" />;
    if (type === 'medicine') return <Pill size={16} className="activity-icon-medicine" />;
    if (type === 'transfer') return <ArrowRightLeft size={16} className="activity-icon-transfer" />;
    return <Clock size={16} />;
  };

  return (
    <AppLayout
      activeNav="activity-logs"
      title="Activity & Audit Logs"
      subtitle="Recorded inventory stock updates, batch creations, and requisition status transitions."
    >
      <div className="page-header-row" style={{ marginBottom: '1rem' }}>
        <nav className="breadcrumb-nav" aria-label="Breadcrumb">
          <ol className="breadcrumb-list">
            <li className="breadcrumb-item">
              <Link to="/dashboard" className="breadcrumb-link">Dashboard</Link>
            </li>
            <li className="breadcrumb-separator" aria-hidden="true">
              <ChevronRight size={14} />
            </li>
            <li className="breadcrumb-item breadcrumb-current" aria-current="page">
              Activity / Logs
            </li>
          </ol>
        </nav>

        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => void loadActivities()}
          disabled={loading}
        >
          <RefreshCw size={14} />
          <span>{loading ? 'Refreshing...' : 'Refresh Logs'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="admin-alert-banner alert-danger" role="alert">
          <AlertTriangle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="notice-container" style={{ marginBottom: '1.25rem' }}>
        <MedicalNotice />
      </div>

      <section className="inventory-table-container">
        <div className="blood-filter-panel">
          <div className="filter-controls-row">
            <div className="filter-search-wrapper">
              <Search size={16} className="filter-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="filter-search-input"
                placeholder="Filter activity logs by action, batch ID, request number, or actor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search activity logs"
              />
            </div>

            <div className="filter-select-group">
              <div className="filter-select-item">
                <label htmlFor="activity-category-filter" className="filter-control-label">Category:</label>
                <select
                  id="activity-category-filter"
                  className="filter-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as ActivityCategoryFilter)}
                >
                  <option value="ALL">All Events</option>
                  <option value="BLOOD">Blood Inventory</option>
                  <option value="MEDICINE">Medicine Inventory</option>
                  <option value="REQUEST">Clinical Requisitions</option>
                  <option value="FACILITY">Facilities</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {loading && activities.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
            Loading recorded audit events...
          </div>
        ) : activities.length === 0 ? (
          <div className="table-empty-state" role="status">
            <ScrollText size={28} color="#94a3b8" />
            <h3 className="empty-state-title">No activity records found</h3>
            <p className="empty-state-desc">
              Real inventory changes and request status transitions will appear here once recorded in the backend.
            </p>
          </div>
        ) : (
          <div className="table-responsive-wrapper">
            <table className="medical-table" aria-label="System Audit and Activity Logs">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Category</th>
                  <th scope="col">Details</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((item) => (
                  <tr key={item.id} className="table-row">
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span className={`activity-icon-wrapper type-${item.type}`}>
                          {getTypeIcon(item.type)}
                        </span>
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.title}</span>
                      </div>
                    </td>
                    <td>
                      <span className="category-pill">{item.category}</span>
                    </td>
                    <td style={{ color: '#475569', fontSize: '0.86rem' }}>{item.detail}</td>
                    <td style={{ fontSize: '0.85rem' }}>{item.actorName}</td>
                    <td className="font-mono" style={{ fontSize: '0.82rem', color: '#64748b' }}>
                      {item.timestamp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppLayout>
  );
};
