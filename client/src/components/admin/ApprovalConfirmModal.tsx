import React from 'react';
import { UserCheck, AlertTriangle } from 'lucide-react';
import { HospitalApplication } from '../../types/api';

interface ApprovalConfirmModalProps {
  action: {
    type: 'APPROVE' | 'REJECT';
    hospital: HospitalApplication;
  } | null;
  rejectionReason: string;
  onReasonChange: (reason: string) => void;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ApprovalConfirmModal: React.FC<ApprovalConfirmModalProps> = ({
  action,
  rejectionReason,
  onReasonChange,
  isLoading,
  onConfirm,
  onCancel,
}) => {
  if (!action) return null;

  const isApprove = action.type === 'APPROVE';
  const hospitalName = action.hospital.hospitalName || action.hospital.fullName;

  return (
    <div className="modal-backdrop-overlay" role="dialog" aria-modal="true">
      <div className="admin-confirm-modal">
        <div className="modal-header-section">
          <div className={`modal-icon-badge ${isApprove ? 'badge-approve' : 'badge-reject'}`}>
            {isApprove ? <UserCheck size={24} /> : <AlertTriangle size={24} />}
          </div>
          <div>
            <h3 className="modal-heading-text">
              {isApprove ? 'Confirm Hospital Authorization' : 'Reject Hospital Application'}
            </h3>
            <span className="modal-subheading-text">Institutional Compliance Review</span>
          </div>
        </div>

        <p className="modal-body-prose">
          {isApprove ? (
            <>
              Are you sure you want to approve <strong>{hospitalName}</strong>?
              This action authorizes the hospital account to authenticate and request medical resources across the LifeLink network.
            </>
          ) : (
            <>
              Are you sure you want to reject the registration application for <strong>{hospitalName}</strong>?
              The account credentials will be blocked from logging into the platform.
            </>
          )}
        </p>

        {!isApprove && (
          <div className="rejection-reason-block">
            <label htmlFor="rejection-reason-input" className="form-label-subtle">
              Rejection Reason (Optional, visible to the institution)
            </label>
            <textarea
              id="rejection-reason-input"
              value={rejectionReason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="e.g. Physical license could not be verified, or invalid regulatory documentation."
              rows={3}
              className="form-textarea"
            />
          </div>
        )}

        <div className="modal-actions-footer">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="btn-modal-cancel"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={isApprove ? 'btn-modal-approve' : 'btn-modal-reject'}
          >
            {isLoading
              ? 'Processing...'
              : isApprove
              ? 'Confirm Approval'
              : 'Confirm Rejection'}
          </button>
        </div>
      </div>
    </div>
  );
};
