/** 员工端的本机记忆：上次填写的身份信息，以及本机已确认过的批次 */

export interface Profile {
  name: string;
  employeeNo: string;
  department: string;
}

export interface ConfirmedMark {
  name: string;
  at: number;
}

const PROFILE_KEY = 'yq_profile';
const CONFIRMED_KEY = 'yq_confirmed';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 隐私模式下写入失败不影响使用 */
  }
}

export const loadProfile = () => read<Profile>(PROFILE_KEY, { name: '', employeeNo: '', department: '' });
export const saveProfile = (profile: Profile) => write(PROFILE_KEY, profile);

export const loadConfirmed = () => read<Record<string, ConfirmedMark>>(CONFIRMED_KEY, {});
export function markConfirmed(batchId: string, mark: ConfirmedMark) {
  write(CONFIRMED_KEY, { ...loadConfirmed(), [batchId]: mark });
}
