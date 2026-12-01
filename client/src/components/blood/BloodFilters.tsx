import React from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { BloodGroup, InventoryHealthStatus } from '../../types';
import { BloodComponent } from '../../types/api';

export type BloodSortOption = 'expiry_asc' | 'expiry_desc' | 'units_desc' | 'units_asc';

interface BloodFiltersProps {
  selectedGroup: BloodGroup | 'ALL';
  onSelectGroup: (group: BloodGroup | 'ALL') => void;
  selectedStatus: InventoryHealthStatus | 'ALL';
  onSelectStatus: (status: InventoryHealthStatus | 'ALL') => void;
  selectedComponent: string;
  onSelectComponent: (componentCode: string) => void;
  sortBy: BloodSortOption;
  onSortChange: (sort: BloodSortOption) => void;
  components: BloodComponent[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onReset: () => void;
  isFiltered: boolean;
  totalFilteredCount: number;
}

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const BloodFilters: React.FC<BloodFiltersProps> = ({
  selectedGroup,
  onSelectGroup,
  selectedStatus,
  onSelectStatus,
  selectedComponent,
  onSelectComponent,
  sortBy,
  onSortChange,
  components,
  searchQuery,
  onSearchChange,
  onReset,
  isFiltered,
  totalFilteredCount,
}) => {
  return (
    <div className="blood-filter-panel" aria-label="Blood inventory filters">
      <div className="filter-controls-row">
        <div className="filter-search-wrapper">
          <Search size={16} className="filter-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="filter-search-input"
            placeholder="Search by batch ID, blood group, component, facility or location..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search blood batches"
          />
        </div>

        <div className="filter-select-group">
          <div className="filter-select-item">
            <label htmlFor="component-filter" className="filter-control-label">
              Component:
            </label>
            <select
              id="component-filter"
              className="filter-select"
              value={selectedComponent}
              onChange={(e) => onSelectComponent(e.target.value)}
            >
              <option value="ALL">All Components</option>
              {components.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div className="filter-select-item">
            <label htmlFor="status-filter" className="filter-control-label">
              Stock Status:
            </label>
            <select
              id="status-filter"
              className="filter-select"
              value={selectedStatus}
              onChange={(e) => onSelectStatus(e.target.value as InventoryHealthStatus | 'ALL')}
            >
              <option value="ALL">All Stock Statuses</option>
              <option value="Healthy">Healthy Reserve</option>
              <option value="Low">Low Stock</option>
              <option value="Critical">Critical Shortage</option>
            </select>
          </div>

          <div className="filter-select-item">
            <label htmlFor="blood-sort-filter" className="filter-control-label">
              Sort By:
            </label>
            <select
              id="blood-sort-filter"
              className="filter-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as BloodSortOption)}
            >
              <option value="expiry_asc">Expiry (Earliest First)</option>
              <option value="expiry_desc">Expiry (Latest First)</option>
              <option value="units_desc">Units (High to Low)</option>
              <option value="units_asc">Units (Low to High)</option>
            </select>
          </div>

          {isFiltered && (
            <button
              type="button"
              className="btn-filter-reset"
              onClick={onReset}
              title="Reset all search queries and filters"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="blood-group-chips-row">
        <span className="chips-label">Blood Group:</span>
        <div className="chips-container" role="radiogroup" aria-label="ABO / Rh blood group filter">
          <button
            type="button"
            className={`group-chip ${selectedGroup === 'ALL' ? 'group-chip-active' : ''}`}
            onClick={() => onSelectGroup('ALL')}
            aria-checked={selectedGroup === 'ALL'}
            role="radio"
          >
            All Groups
          </button>
          {BLOOD_GROUPS.map((grp) => (
            <button
              key={grp}
              type="button"
              className={`group-chip ${selectedGroup === grp ? 'group-chip-active' : ''}`}
              onClick={() => onSelectGroup(grp)}
              aria-checked={selectedGroup === grp}
              role="radio"
            >
              <span>{grp}</span>
            </button>
          ))}
        </div>
        <span className="filter-results-count">
          Showing <strong>{totalFilteredCount}</strong> matching {totalFilteredCount === 1 ? 'batch' : 'batches'}
        </span>
      </div>
    </div>
  );
};
