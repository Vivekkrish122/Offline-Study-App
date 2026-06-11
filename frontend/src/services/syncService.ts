import axios from 'axios';
import { SyncOperation, AppState } from '../store/appStore';

const BACKEND_URL = 'http://localhost:3001';

export async function performSync(
  operations: SyncOperation[],
  isOnline: boolean
): Promise<{ success: boolean; state?: AppState; error?: string }> {
  if (!isOnline) {
    return { success: false, error: 'Network Error: Device is currently offline (mocked).' };
  }

  try {
    const response = await axios.post(`${BACKEND_URL}/api/sync`, { operations });
    if (response.data && response.data.success) {
      return { success: true, state: response.data.state };
    }
    return { success: false, error: 'Server did not return a successful response.' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network request failed.' };
  }
}

export async function fetchServerState(
  isOnline: boolean
): Promise<{ success: boolean; state?: AppState; error?: string }> {
  if (!isOnline) {
    return { success: false, error: 'Network Error: Device is offline.' };
  }

  try {
    const response = await axios.get(`${BACKEND_URL}/api/sync/state`);
    if (response.data && response.data.success) {
      return { success: true, state: response.data.state };
    }
    return { success: false, error: 'Server did not return a successful response.' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network request failed.' };
  }
}
