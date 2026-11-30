import React from 'react';
import { Mail, Phone, MapPin, Clock, CheckCircle2, XCircle, Building2, RefreshCw } from 'lucide-react';
import { HospitalApplication } from '../../types/api';
import { formatDate } from '../../utils/formatters';

interface HospitalTableProps {
  hospitals: HospitalApplication[];
  loading: boolean;
  onApprove: (hospital: HospitalApplication) => void;
  onReject: (hospital: HospitalApplication) => void;
}

export const HospitalTable: React.FC<HospitalTableProps> = ({
  hospitals,
  loading,
  onApprove,
  onReject,
}) => {
  if (loading && hospitals.length === 0) {
    return (
      <div className="table-state-box">
        <RefreshCw size={24} className="spin-icon text-muted" />
        <p className="state-box-text">Loading hospital applications queue...</p>
      </div>
    );
  }

  if (hospitals.length === 0) {
    return (
      <div className="table-state-box">
        <Building2 size={36} className="text-light" />
        <p className="state-box-text bold">No hospital applications found matching this view.</p>
        <span className="state-box-hint">Adjust status filters or search term to discover records.</span>
      </div>
    );
  }

  return (
    <div className="table-wrapper-responsive">
      <table className="clinical-data-table">
        <thead>
          <tr>
            <th>Hospital Details</th>
            <th>Contact Official</th>
            <th>Physical Address</th>
            <th>Submitted Date</th>
            <th>Approval Status</th>
            <th className="text-right">Compliance Action</th>
          </tr>
        </thead>
        <tbody>
          {hospitals.map((hospital) => {
            const isPending = hospital.approvalStatus === 'PENDING';
            const isApproved = hospital.approvalStatus === 'APPROVED';
            const isRejected = hospital.approvalStatus === 'REJECTED';
            const hospitalName = hospital.hospitalName || hospital.fullName;

            return (
              <tr key={hospital.id} className="table-row-hover">
                <td>
                  <div className="hospital-title-text">{hospitalName}</div>
                  <div className="meta-icon-row">
                    <Mail size={13} className="text-muted" />
                    <span>{hospital.email}</span>
                  </div>
                </td>

                <td>
                  <div className="contact-name-text">
                    {hospital.contactPerson || 'Administrative Officer'}
                  </div>
                  <div className="meta-icon-row">
                    <Phone size={13} className="text-muted" />
                    <span>{hospital.phone}</span>
                  </div>
                </td>

                <td className="address-col-text">
                  <div className="meta-icon-row align-top">
                    <MapPin size={14} className="text-light flex-shrink-0" />
                    <span>{hospital.address || 'Standard Healthcare Facility'}</span>
                  </div>
                </td>

                <td className="date-col-text">
                  {formatDate(hospital.createdAt)}
                </td>

                <td>
                  {isPending && (
                    <span className="status-pill pill-amber">
                      <Clock size={12} />
                      <span>PENDING REVIEW</span>
                    </span>
                  )}
                  {isApproved && (
                    <span className="status-pill pill-green">
                      <CheckCircle2 size={12} />
                      <span>APPROVED</span>
                    </span>
                  )}
                  {isRejected && (
                    <span className="status-pill pill-red">
                      <XCircle size={12} />
                      <span>REJECTED</span>
                    </span>
                  )}
                </td>

                <td className="text-right">
                  {isPending ? (
                    <div className="row-action-buttons">
                      <button
                        type="button"
                        onClick={() => onApprove(hospital)}
                        className="btn-action-approve"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReject(hospital)}
                        className="btn-action-reject"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="status-finalized-text">Decision Finalized</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
