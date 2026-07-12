import AsyncStorage from '@react-native-async-storage/async-storage';

const TTL_MS = 60_000;

const memoryCache = new Map<string, { data: unknown; ts: number }>();

export async function getCached<T>(key: string): Promise<T | null> {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && now - mem.ts <= TTL_MS) return mem.data as T;
  try {
    const raw = await AsyncStorage.getItem(`cache_${key}`);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw) as { data: T; ts: number };
    if (now - ts > TTL_MS) return null;
    memoryCache.set(key, { data, ts });
    return data;
  } catch {
    return null;
  }
}

export async function setCached<T>(key: string, data: T): Promise<void> {
  const ts = Date.now();
  memoryCache.set(key, { data, ts });
  try {
    await AsyncStorage.setItem(`cache_${key}`, JSON.stringify({ data, ts }));
  } catch {}
}

export async function invalidateCache(key: string): Promise<void> {
  memoryCache.delete(key);
  try {
    await AsyncStorage.removeItem(`cache_${key}`);
  } catch {}
}
