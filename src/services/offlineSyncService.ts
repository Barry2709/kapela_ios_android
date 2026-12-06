import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fixCzechDiacritics } from '@/utils/diacritics';

const OFFLINE_LYRICS_DIR = `${FileSystem.documentDirectory}offline_lyrics_cache/`;
const OFFLINE_QUEUE_KEY = '@offline_action_queue_v1';

export interface OfflineAction {
  id: string;
  type: 'attendance' | 'song_update';
  payload: any;
  createdAt: number;
}

// Zajištění existence složky pro offline texty
const ensureOfflineDir = async () => {
  try {
    const info = await FileSystem.getInfoAsync(OFFLINE_LYRICS_DIR);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(OFFLINE_LYRICS_DIR, { intermediates: true } as any);
    }
  } catch (e) {}
};

// 1. Uložit text písničky do trvalé offline paměti telefonu
export const saveOfflineLyrics = async (songId: string, lyrics: string): Promise<void> => {
  if (!songId || !lyrics) return;
  try {
    await ensureOfflineDir();
    const cleanId = songId.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${OFFLINE_LYRICS_DIR}${cleanId}.txt`;
    await FileSystem.writeAsStringAsync(filePath, fixCzechDiacritics(lyrics));
  } catch (e) {
    console.log('Chyba při ukládání offline textu:', e);
  }
};

// 2. Načíst text písničky z trvalé offline paměti telefonu
export const getOfflineLyrics = async (songId: string): Promise<string | null> => {
  if (!songId) return null;
  try {
    await ensureOfflineDir();
    const cleanId = songId.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${OFFLINE_LYRICS_DIR}${cleanId}.txt`;
    const info = await FileSystem.getInfoAsync(filePath);
    if (info.exists) {
      const content = await FileSystem.readAsStringAsync(filePath);
      return fixCzechDiacritics(content);
    }
  } catch (e) {
    console.log('Chyba při čtení offline textu:', e);
  }
  return null;
};

// 3. Přidat akci do offline fronty (pro odeslání až bude chycen signál)
export const queueOfflineAction = async (type: 'attendance' | 'song_update', payload: any): Promise<void> => {
  try {
    const rawQueue = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    const queue: OfflineAction[] = rawQueue ? JSON.parse(rawQueue) : [];

    queue.push({
      id: `act_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type,
      payload,
      createdAt: Date.now(),
    });

    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch (e) {
    console.log('Chyba při ukládání do offline fronty:', e);
  }
};

// 4. Načíst neodeslané akce z fronty
export const getOfflineQueue = async (): Promise<OfflineAction[]> => {
  try {
    const rawQueue = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    return rawQueue ? JSON.parse(rawQueue) : [];
  } catch (e) {
    return [];
  }
};

// 5. Vyčistit vyřízenou frontu
export const clearOfflineQueue = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch (e) {}
};
