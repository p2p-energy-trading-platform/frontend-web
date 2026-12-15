import type { MeterRegistrationRecord } from './storage';
import { apiRequest } from '#/lib/api-client';

export interface InitiateMeterClaimRequest {
  meter_id: string;
}

export interface InitiateMeterClaimResponse {
  registration_id: string;
  status: string;
  message: string;
}

export interface ReverifyRegistrationRequest {
  registration_id: string;
  meter_id: string;
}

export interface ReverifyRegistrationResponse {
  registration_id: string;
  meter_id: string;
  message: string;
  status: string;
}

export function initiateMeterClaim(data: InitiateMeterClaimRequest) {
  return apiRequest<InitiateMeterClaimResponse>('/api/v1/registration/claim', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function reverifyRegistration(data: ReverifyRegistrationRequest) {
  return apiRequest<ReverifyRegistrationResponse>(
    '/api/v1/registration/reverify',
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
  );
}

type MyRegistrationResponse =
  | { has_meter: false }
  | {
      has_meter: true;
      registration_id: string;
      meter_id: string;
      approval_status: string;
    };

export async function getMyRegistration(): Promise<MeterRegistrationRecord | null> {
  const result = await apiRequest<MyRegistrationResponse>(
    '/api/v1/registration/me',
  );
  if (result.has_meter === false) return null;
  if (!result.registration_id || !result.meter_id || !result.approval_status) {
    throw new Error('Incomplete meter registration response');
  }
  return {
    registrationId: result.registration_id,
    meterId: result.meter_id,
    status: result.approval_status,
  };
}
