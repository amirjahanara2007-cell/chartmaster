import { GOOGLE_SHEET_URL } from '../data/paxgData';
import type { HistoryItem, LeaderboardEntry, PlayerProfile } from '../game/types';

const LOCAL_LB_KEY = 'fmais_chart_master_lb_v2';
const LOCAL_PROFILES_KEY = 'fmais_chart_master_profiles_v1';
const LOCAL_HISTORY_KEY = 'fmais_chart_master_history_v1';
const STORY_SEEN_KEY = 'fmais_story_seen_v1';

export function hasSeenStory(): boolean {
  try {
    return localStorage.getItem(STORY_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markStorySeen(): void {
  try {
    localStorage.setItem(STORY_SEEN_KEY, '1');
  } catch {
    // ignore
  }
}

export function getLocalProfiles(): Record<string, PlayerProfile> {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_PROFILES_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  if (!profile?.studentId) return;
  try {
    const all = getLocalProfiles();
    all[String(profile.studentId)] = {
      studentId: String(profile.studentId),
      name: profile.name || '',
      displayName: profile.displayName || profile.name || '',
      telegram: profile.telegram || '-',
    };
    localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function getLocalHistory(sid: string): HistoryItem[] {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || '{}');
    return Array.isArray(all[String(sid)]) ? all[String(sid)] : [];
  } catch {
    return [];
  }
}

export function appendLocalHistory(sid: string, record: HistoryItem): HistoryItem[] {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || '{}');
    const key = String(sid);
    if (!Array.isArray(all[key])) all[key] = [];
    all[key].unshift(record);
    all[key] = all[key].slice(0, 50);
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(all));
    return all[key];
  } catch {
    return [record];
  }
}

export function saveLocalHistoryBatch(sid: string, items: HistoryItem[]): void {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || '{}');
    all[String(sid)] = items.slice(0, 50);
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function getLocalLeaderboard(): LeaderboardEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_LB_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalLeaderboard(entry: LeaderboardEntry): LeaderboardEntry[] {
  const list = getLocalLeaderboard();
  const idx = list.findIndex((item) => String(item.studentId) === String(entry.studentId));
  if (idx > -1) {
    if (entry.displayName) list[idx].displayName = entry.displayName;
    if (entry.name) list[idx].name = entry.name;
    if (entry.telegram) list[idx].telegram = entry.telegram;
    if (entry.bestScore >= list[idx].bestScore) {
      list[idx].bestScore = entry.bestScore;
      list[idx].accuracy = entry.accuracy;
    }
  } else {
    list.push(entry);
  }
  list.sort((a, b) => Number(b.bestScore || 0) - Number(a.bestScore || 0));
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  return list;
}

export function migrateLocalPlayerData(params: {
  oldSid: string;
  newSid: string;
  name: string;
  displayName: string;
  telegram: string;
}): { bestToSync: number; accToSync: string; updatedLeaderboard: LeaderboardEntry[] } {
  const { oldSid, newSid, name, displayName, telegram } = params;
  const allProfiles = getLocalProfiles();
  let allHistory: Record<string, HistoryItem[]> = {};
  try {
    allHistory = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || '{}');
  } catch {
    allHistory = {};
  }
  const localLb = getLocalLeaderboard();

  if (oldSid !== newSid) {
    const oldHist = Array.isArray(allHistory[oldSid]) ? allHistory[oldSid] : [];
    const targetHist = Array.isArray(allHistory[newSid]) ? allHistory[newSid] : [];
    allHistory[newSid] = [...oldHist, ...targetHist].slice(0, 50);
    delete allHistory[oldSid];
    try {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(allHistory));
    } catch {
      // ignore
    }
    delete allProfiles[oldSid];
  }

  allProfiles[newSid] = {
    studentId: newSid,
    name,
    displayName,
    telegram,
  };
  try {
    localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(allProfiles));
  } catch {
    // ignore
  }

  let bestToSync = 0;
  let accToSync = '-';
  const oldLbIdx = localLb.findIndex((x) => String(x.studentId) === oldSid);
  const newLbIdx = localLb.findIndex((x) => String(x.studentId) === newSid);

  if (oldSid !== newSid && oldLbIdx > -1) {
    const oldEntry = localLb[oldLbIdx];
    bestToSync = Number(oldEntry.bestScore || 0);
    accToSync = oldEntry.accuracy || '-';
    localLb.splice(oldLbIdx, 1);
    const updatedNewIdx = localLb.findIndex((x) => String(x.studentId) === newSid);
    if (updatedNewIdx > -1) {
      bestToSync = Math.max(bestToSync, Number(localLb[updatedNewIdx].bestScore || 0));
      localLb[updatedNewIdx] = {
        ...localLb[updatedNewIdx],
        name,
        displayName,
        telegram,
        bestScore: bestToSync,
      };
    } else {
      localLb.push({
        studentId: newSid,
        name,
        displayName,
        telegram,
        bestScore: bestToSync,
        accuracy: accToSync,
      });
    }
  } else if (newLbIdx > -1) {
    bestToSync = Number(localLb[newLbIdx].bestScore || 0);
    accToSync = localLb[newLbIdx].accuracy || '-';
    localLb[newLbIdx] = {
      ...localLb[newLbIdx],
      name,
      displayName,
      telegram,
    };
  }

  localLb.sort((a, b) => Number(b.bestScore || 0) - Number(a.bestScore || 0));
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(localLb));
  } catch {
    // ignore
  }

  return { bestToSync, accToSync, updatedLeaderboard: localLb };
}

export async function fetchCloudLeaderboard(): Promise<LeaderboardEntry[] | null> {
  if (!GOOGLE_SHEET_URL) return null;
  try {
    const sep = GOOGLE_SHEET_URL.includes('?') ? '&' : '?';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${GOOGLE_SHEET_URL}${sep}t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await res.text();
    const data = JSON.parse(text);
    if (Array.isArray(data)) {
      data.sort((a, b) => Number(b.bestScore || 0) - Number(a.bestScore || 0));
      return data;
    }
  } catch {
    // Fallback to localStorage gracefully
  }
  return null;
}

export async function fetchPlayerProfileAndHistory(sid: string): Promise<{
  found?: boolean;
  profile?: PlayerProfile;
  history?: HistoryItem[];
} | null> {
  if (!GOOGLE_SHEET_URL || !sid) return null;
  try {
    const sep = GOOGLE_SHEET_URL.includes('?') ? '&' : '?';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `${GOOGLE_SHEET_URL}${sep}action=player&studentId=${encodeURIComponent(
      sid
    )}&t=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await res.text();
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function submitScoreToCloud(payload: {
  name: string;
  displayName: string;
  studentId: string;
  telegram: string;
  bestScore: number;
  lastScore: number;
  correctAnswered: number;
  wrongAnswered: number;
  skippedCount: number;
  totalAnswered: number;
  accuracy: string;
}): Promise<boolean> {
  if (!GOOGLE_SHEET_URL) return false;
  try {
    await fetch(GOOGLE_SHEET_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    return false;
  }
}

export async function updateProfileInCloud(payload: {
  oldStudentId: string;
  studentId: string;
  name: string;
  displayName: string;
  telegram: string;
  bestScore: number;
  lastScore: number;
  accuracy: string;
}): Promise<boolean> {
  if (!GOOGLE_SHEET_URL) return false;
  try {
    await fetch(GOOGLE_SHEET_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'updateProfile', ...payload }),
    });
    return true;
  } catch {
    return false;
  }
}
