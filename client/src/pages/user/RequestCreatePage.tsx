import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AppNavbar } from '../../components/common/AppNavbar';
import { RequestForm } from '../../components/RequestForm';
import { BloodGroup, RequestRecord, RequestType, UrgencyLevel } from '../../types/api';
import { CheckCircle2, ArrowRight } from 'lucide-react';

export const RequestCreatePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [createdRequest, setCreatedRequest] = useState<RequestRecord | null>(null);

  const typeParam = searchParams.get('type');
  const bgParam = searchParams.get('bg') as BloodGroup | null;
  const compParam = searchParams.get('comp');
  const medParam = searchParams.get('med');
  const facParam = searchParams.get('fac');
  const qtyParam = searchParams.get('qty');
  const urgencyParam = searchParams.get('urgency') as UrgencyLevel | null;
  const cityParam = searchParams.get('city');

  const initialValues = {
    requestType: (typeParam === 'MEDICINE' ? 'MEDICINE' : 'BLOOD') as RequestType,
    bloodGroup: bgParam || undefined,
    bloodComponentId: compParam || undefined,
    medicineId: medParam || undefined,
    facilityId: facParam || undefined,
    quantity: qtyParam ? Math.max(1, parseInt(qtyParam, 10) || 1) : undefined,
    urgency: urgencyParam || undefined,
    city: cityParam || undefined,
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '900px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0 }}>
            Raise Blood or Medicine Request
          </h1>
          <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
            Confirm your required quantity, urgency, and destination facility to submit an official request.
          </p>
        </div>

        {createdRequest && (
          <div
            style={{
              background: '#e5f0e6',
              border: '1px solid #a9cdb0',
              borderRadius: '0.75rem',
              padding: '1.25rem',
              marginBottom: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <CheckCircle2 size={24} color="#5c8a66" />
              <div>
                <div style={{ fontWeight: 700, color: '#3e6648' }}>
                  Request Created — {createdRequest.requestNumber || createdRequest.id}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#4c7856' }}>
                  Current Status: <strong>{createdRequest.status}</strong> | Facilities will review and respond.
                </div>
              </div>
            </div>
            <Link
              to="/my-requests"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.5rem 1rem',
                background: '#5c8a66',
                color: '#ffffff',
                borderRadius: '0.375rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Track in My Requests <ArrowRight size={15} />
            </Link>
          </div>
        )}

        <RequestForm
          initialValues={initialValues}
          onCreated={(created) => {
            setCreatedRequest(created);
          }}
        />
      </main>
    </div>
  );
};
