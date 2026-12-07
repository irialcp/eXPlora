import type { CheckInRequest, CheckInResponse, MyCheckInsResponse } from '@explora/shared';
import { apiRequest } from '../config/api';

export function checkInEvent(
  eventId: string,
  payload: CheckInRequest,
  token: string
): Promise<CheckInResponse> {
  return apiRequest<CheckInResponse>(`/events/${eventId}/checkin`, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function getMyCheckIns(token: string): Promise<MyCheckInsResponse> {
  return apiRequest<MyCheckInsResponse>('/users/me/checkins', {
    method: 'GET',
    token,
  });
}
