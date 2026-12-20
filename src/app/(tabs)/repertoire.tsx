import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState, useMemo, useRef, memo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, StyleSheet, View, ScrollView, Pressable, Modal, Alert, Platform, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PageHeader } from '@/components/page-header';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppStore } from '@/store/useAppStore';
import { Song, BandMember, LiveSessionPayload } from '@/types';
import { liveSyncService } from '@/services/liveSyncService';
import { syncStorageToFirestoreBatch, getSongs, addSong, updateSong, deleteSong, deleteAllSongs, getBandMembers, subscribeToSongs, uploadSongPlusTextToStorage, getSongsPlus, addSongPlus, updateSongPlus, deleteSongPlus, deleteAllSongsPlus } from '@/services/firebaseService';
import { AddSongForm } from '@/components/add-song-form';
import { SongLyricsViewer } from '@/components/song-lyrics-viewer';
import { AudioRecorder } from '@/components/audio-recorder';
// @ts-ignore
import defaultZpevnikPlusSongs from '../../assets/zpevnik_plus_default_index.json';
import { fixCzechDiacritics, decodeBytesToCzechText, base64ToUint8Array, capitalizeFirstLetter, hasVocalsInProfile, getMemberDisplayName } from '@/utils/diacritics';
import { useTranslation } from '@/utils/i18n';


interface SongRowItemProps {
  song: Song;
  index: number;
  repertoireTab: string;
  isQuickEditMode: boolean;
  activeRoleView: string;
  theme: any;
  onOpenViewer: (index: number) => void;
  onToggleLive: (song: Song) => void;
  onTogglePreferred: (song: Song) => void;
  onEditSong: (song: Song) => void;
}

const SongRowItemMemo = memo(({
  song,
  index,
  repertoireTab,
  isQuickEditMode,
  activeRoleView,
  theme,
  onOpenViewer,
  onToggleLive,
  onTogglePreferred,
  onEditSong,
}: SongRowItemProps) => {
  return (
    <Pressable onPress={() => onOpenViewer(index)}>
      <ThemedView type="backgroundElement" style={styles.songRowCard}>
        {repertoireTab === 'nase_pisne' && isQuickEditMode && (
          <>
            <Pressable style={{ paddingRight: 6, paddingVertical: 4 }} hitSlop={8} onPress={() => onToggleLive(song)}>
              <SymbolView
                name={{
                  ios: song.isLive !== false ? 'star.fill' : 'star',
                  android: song.isLive !== false ? 'star' : 'star_outline',
                  web: song.isLive !== false ? 'star' : 'star_outline'
                }}
                size={20}
                tintColor={song.isLive !== false ? '#2196f3' : 'rgba(150,150,150,0.4)'}
              />
            </Pressable>
            <Pressable style={{ paddingRight: 8, paddingVertical: 4 }} hitSlop={8} onPress={() => onTogglePreferred(song)}>
              <SymbolView
                name={{
                  ios: song.isPreferred ? 'heart.fill' : 'heart',
                  android: song.isPreferred ? 'favorite' : 'favorite_border',
                  web: song.isPreferred ? 'favorite' : 'favorite_border'
                }}
                size={20}
                tintColor={song.isPreferred ? '#ffc107' : 'rgba(150,150,150,0.4)'}
              />
            </Pressable>
          </>
        )}

        {repertoireTab === 'zpevnik_plus' && (
          <Pressable style={{ paddingRight: 10, paddingVertical: 4 }} hitSlop={12} onPress={() => onTogglePreferred(song)}>
            <SymbolView
              name={{
                ios: song.isPreferred ? 'heart.fill' : 'heart',
                android: song.isPreferred ? 'favorite' : 'favorite',
                web: song.isPreferred ? 'favorite' : 'favorite'
              }}
              size={24}
              tintColor={song.isPreferred ? '#e91e63' : 'rgba(150,150,150,0.3)'}
            />
          </Pressable>
        )}

        <View style={{ flex: 1, marginRight: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ThemedText
              type="default"
              style={{
                fontWeight: 'bold',
                fontSize: 16,
                color: (repertoireTab === 'nase_pisne' && song.isLive === false) ? theme.textSecondary : theme.text,
                opacity: (repertoireTab === 'nase_pisne' && song.isLive === false) ? 0.6 : 1.0,
                textDecorationLine: 'none',
              }}
              numberOfLines={1}
            >
              {capitalizeFirstLetter(song.title)}
            </ThemedText>

            {repertoireTab === 'nase_pisne' && !isQuickEditMode && song.isPreferred && (
              <SymbolView name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={14} tintColor="#ffc107" />
            )}
          </View>

          {song.artist ? (
            <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12, marginTop: 1 }}>
              {fixCzechDiacritics(song.artist)}
            </ThemedText>
          ) : null}
        </View>

        {(activeRoleView !== 'fan' || repertoireTab === 'my_songbook') && (
          <Pressable onPress={() => onEditSong(song)} style={{ padding: 6 }} hitSlop={6}>
            <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={20} tintColor={theme.textSecondary} />
          </Pressable>
        )}
      </ThemedView>
    </Pressable>
  );
});



const ALLOWED_SONG_FILE_EXTENSIONS = ['.txt', '.chordpro', '.pro', '.chopro', '.cho', '.crd', '.tab', '.mss', '.pdf'];

const isSupportedSongFile = (fileName: string): boolean => {
  if (!fileName) return false;
  const lower = fileName.toLowerCase().trim();
  return ALLOWED_SONG_FILE_EXTENSIONS.some(ext => lower.endsWith(ext));
};

export default function RepertoireScreen() {

  const openGoogleDriveDirectly = () => {
    Linking.openURL('https://drive.google.com/drive/my-drive')
      .then(() => {
        setShowSourcePickerModal(false);
      })
      .catch(() => {
        setShowSourcePickerModal(false);
      });
  };

  const theme = useTheme();
  const { activeBand, activeRoleView, repertoireTab, setRepertoireTab, currentUser, songsPlusCache, setSongsPlusCache } = useAppStore();
  const { t } = useTranslation();

  // Výchozí nastavení pro fanouška: při vstupu přejít na "Můj zpěvník"
  useEffect(() => {
    if (activeRoleView === 'fan' && !repertoireTab) {
      setRepertoireTab('my_songbook');
    }
  }, [activeRoleView]);


  // Automatické přesměrování fanouška ze Zpěvníku kapely na Zpěvník+, pokud kapela zpěvník nezpřístupnila
  useEffect(() => {
    if (activeRoleView === 'fan' && repertoireTab === 'nase_pisne' && !activeBand?.isSongbookPublicForFans) {
      setRepertoireTab('zpevnik_plus');
    }
  }, [activeRoleView, repertoireTab, activeBand?.isSongbookPublicForFans]);


  const [sortMode, setSortMode] = useState<'title_asc' | 'title_desc' | 'created_desc' | 'last_opened_desc'>('title_asc');
  const [showSortModal, setShowSortModal] = useState(false);
  const [lastOpenedMap, setLastOpenedMap] = useState<Record<string, number>>({});

  useEffect(() => {
    AsyncStorage.getItem('@my_songbook_last_opened').then(raw => {
      if (raw) setLastOpenedMap(JSON.parse(raw));
    }).catch(() => {});
  }, []);

  const saveLastOpenedTimestamp = async (songId: string, timestamp: number) => {
    try {
      const updated = { ...lastOpenedMap, [songId]: timestamp };
      setLastOpenedMap(updated);
      await AsyncStorage.setItem('@my_songbook_last_opened', JSON.stringify(updated));
    } catch (e) {}
  };
  const [songs, setSongs] = useState<Song[]>([]);
  const [isLoadingSongs, setIsLoadingSongs] = useState(false);
  const [isLoadingSingleSong, setIsLoadingSingleSong] = useState(false);
  const [isSongsPlusLoaded, setIsSongsPlusLoaded] = useState(false);
  const [visibleSongsCount, setVisibleSongsCount] = useState<number>(15);
  const [initialSyncMessage, setInitialSyncMessage] = useState<string | null>(null);
  const [songsPlus, setSongsPlus] = useState<Song[]>([]);
  const [mySongs, setMySongs] = useState<Song[]>([]);
  const [bandMembers, setBandMembers] = useState<BandMember[]>([]);
  const [isQuickEditMode, setIsQuickEditMode] = useState(false);
  const [showSourcePickerModal, setShowSourcePickerModal] = useState(false);

  // Live Režim stav
  const [isLiveSyncActive, setIsLiveSyncActive] = useState(false);
  const [livePayload, setLivePayload] = useState<LiveSessionPayload | null>(null);

  useEffect(() => {
    if (!activeBand?.id) return;
    const unsubscribe = liveSyncService.startListening(activeBand.id, (payload) => {
      setLivePayload(payload);
      if (payload?.isActive && payload?.activeSongId) {
        setIsLiveSyncActive(true);
        const songIdx = songs.findIndex(s => s.id === payload.activeSongId);

        let isSelfAdmin = false;
        if (payload.deviceId) {
          isSelfAdmin = payload.deviceId === liveSyncService.deviceId;
        } else {
          isSelfAdmin = !!(payload.adminUid && payload.adminUid === currentUser?.uid && activeRoleView === 'admin');
        }

        if (songIdx !== -1 && !isSelfAdmin) {
          setSelectedLyricsIndex(songIdx);
          setShowLyricsViewerModal(true);
        }
      } else {
        setIsLiveSyncActive(false);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [activeBand?.id, songs, activeRoleView]);

  const handleToggleLiveMode = async () => {
    if (!activeBand?.id) return;
    if (isLiveSyncActive) {
      await liveSyncService.endLiveSession(activeBand.id);
      setIsLiveSyncActive(false);
    } else {
      setIsLiveSyncActive(true);
      // Živý režim je aktivován – píseň se vyšle členům až po kliknutí na konkrétní skladbu
    }
  };

  // Vyhledávání a filtry
  const [searchText, setSearchText] = useState('');
  const [debouncedSearchText, setDebouncedSearchText] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchText(searchText);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchText]);
  const [filterMode, setFilterMode] = useState<number>(0); // 0 = Vše, 1 = Hrajeme, 2 = Nehrajeme

  // Full-screen prohlížeč textu a akordů
  const [showLyricsViewerModal, setShowLyricsViewerModal] = useState(false);
  const [selectedLyricsIndex, setSelectedLyricsIndex] = useState(0);

  // Stav pro hromadné nahrávání skladeb
  const [isImportingBatch, setIsImportingBatch] = useState(false);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });

  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [showEditSongModal, setShowEditSongModal] = useState(false);

  useEffect(() => {
    if (!activeBand?.id) return;

    if (bandMembers.length === 0) {
      getBandMembers(activeBand.id).then(m => setBandMembers(m)).catch(() => {});
    }

    if (repertoireTab === 'nase_pisne') {
      loadSongs();
      const unsubscribe = subscribeToSongs(activeBand.id, (freshSongs) => {
        const cleanedData = freshSongs.map(song => ({
          ...song,
          title: capitalizeFirstLetter(fixCzechDiacritics(song.title || '')),
        }));
        cleanedData.sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
        setSongs(cleanedData);
      });
      return () => unsubscribe();
    } else if (repertoireTab === 'zpevnik_plus') {
      loadSongsPlus();
    } else if ((repertoireTab as string) === 'my_songbook') {
      loadMySongs();
    }
  }, [activeBand?.id, repertoireTab]);

  const loadMySongs = async () => {
    try {
      const raw = await AsyncStorage.getItem('@my_songbook_songs');
      if (raw) {
        const parsed: Song[] = JSON.parse(raw);
        setMySongs(parsed || []);
      } else {
        setMySongs([]);
      }
    } catch (e) {
      console.error('Chyba při načítání Mého zpěvníku:', e);
    }
  };

  const saveMySongsToDisk = async (newList: Song[]) => {
    try {
      setMySongs(newList);
      await AsyncStorage.setItem('@my_songbook_songs', JSON.stringify(newList));
    } catch (e) {
      console.error('Chyba při ukládání Mého zpěvníku:', e);
    }
  };

  // Pouze členové kapely, kteří mají u sebe v profilu zadaný zpěv/vokál
  const vocalMembers = bandMembers.filter(hasVocalsInProfile);
  const singerMembers = vocalMembers.length > 0 ? vocalMembers : bandMembers;

  const loadSongs = async () => {
    if (!activeBand) return;
    try {
      const data = await getSongs(activeBand.id);
      const cleanedData = data.map(song => ({
        ...song,
        title: capitalizeFirstLetter(fixCzechDiacritics(song.title || ''))
      }));
      cleanedData.sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
      setSongs(cleanedData);
    } catch (e) {
      console.error("Nepodařilo se načíst písně:", e);
    }
  };

  const buildLightweightIndex = (songList: Song[]) => {
    return songList.map(s => ({
      id: s.id,
      bandId: s.bandId || 'global_zpevnik_plus',
      title: s.title,
      artist: s.artist || '',
      fileName: s.fileName || '',
      fileUri: s.fileUri || '',
      isLive: s.isLive !== false,
      isPreferred: s.isPreferred === true,
      _searchKey: (s as any)._searchKey || removeAccents(`${s.title} ${s.artist || ''}`),
      lyrics: s.lyrics || '',
    }));
  };

  const loadSongsPlus = async () => {
    let hasLocalData = false;

    // 1. KROK: Bleskový náběh lehkého 100KB indexu skladeb (0.005s) z paměti RAM / AsyncStorage
    try {
      if (songsPlusCache && songsPlusCache.length > 0) {
        setSongsPlus(songsPlusCache);
        hasLocalData = true;
      } else {
        const lightRaw = await AsyncStorage.getItem('@zpevnik_plus_light_index_v1');
        if (lightRaw) {
          const parsed: Song[] = JSON.parse(lightRaw);
          if (parsed && parsed.length > 0) {
            setSongsPlus(parsed);
            setSongsPlusCache(parsed);
            hasLocalData = true;
          }
        }
      }
    } catch (e) {
      console.log('Chyba při čtení lehkého indexu:', e);
    }

    if (!hasLocalData) {
      setIsLoadingSongs(true);
    }

    // 2. KROK: Tichá synchronizace lehkého indexu na pozadí bez zdržení UI
    try {
      const freshData = await getSongsPlus();
      if (freshData && freshData.length > 0) {
        const cleanedData = freshData.map(song => {
          const cleanTitle = capitalizeFirstLetter(fixCzechDiacritics(song.title || ''));
          const cleanArtist = fixCzechDiacritics(song.artist || '');
          const searchKey = removeAccents(`${cleanTitle} ${cleanArtist}`);
          return {
            ...song,
            title: cleanTitle,
            artist: cleanArtist,
            _searchKey: searchKey,
          };
        });

        cleanedData.sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));

        setSongsPlus(cleanedData);
        setSongsPlusCache(cleanedData);

        const lightIndex = buildLightweightIndex(cleanedData);
        AsyncStorage.setItem('@zpevnik_plus_light_index_v1', JSON.stringify(lightIndex)).catch(() => {});
      }
    } catch (e) {
      console.error("Chyba při synchronizaci lehkého indexu:", e);
    } finally {
      setIsLoadingSongs(false);
    }
  };

  // Rychlé přepnutí "Hrajeme / Nehrajeme" v rychlém editačním módu (Modrá hvězdička)
  const handleToggleLiveQuick = async (song: Song) => {
    if (!activeBand) return;
    const newLive = song.isLive === false ? true : false;

    if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
      setSongsPlus(prev => prev.map(s => s.id === song.id ? { ...s, isLive: newLive } : s));
      try {
        await updateSongPlus(song.id, { isLive: newLive });
      } catch (e) {
        console.error("Chyba při rychlé úpravě stavu Hrajeme ve Zpěvníku+:", e);
      }
    } else {
      setSongs(prev => prev.map(s => s.id === song.id ? { ...s, isLive: newLive } : s));
      try {
        await updateSong(activeBand.id, song.id, { isLive: newLive });
      } catch (e) {
        console.error("Chyba při rychlé úpravě stavu Hrajeme:", e);
      }
    }
  };

  // Rychlé přepnutí "Preferované" v rychlém editačním módu (Žluté srdíčko)
  const handleTogglePreferredQuick = async (song: Song) => {
    if (!activeBand) return;
    const newPref = !song.isPreferred;

    if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
      setSongsPlus(prev => prev.map(s => s.id === song.id ? { ...s, isPreferred: newPref } : s));
      try {
        await updateSongPlus(song.id, { isPreferred: newPref });
      } catch (e) {
        console.error("Chyba při rychlé úpravě preferencí ve Zpěvníku+:", e);
      }
    } else {
      setSongs(prev => prev.map(s => s.id === song.id ? { ...s, isPreferred: newPref } : s));
      try {
        await updateSong(activeBand.id, song.id, { isPreferred: newPref });
      } catch (e) {
        console.error("Chyba při rychlé úpravě preferencí:", e);
      }
    }
  };

  // Rychlé přepnutí zpěváka u písničky
  const handleToggleSingerQuick = async (song: Song, memberObj: BandMember) => {
    if (!activeBand) return;
    const displayName = capitalizeFirstLetter(getMemberDisplayName(memberObj));
    const currentSingers = song.singers || [];
    const exists = currentSingers.some(s =>
      s === displayName ||
      s === memberObj.id ||
      s === memberObj.nickname ||
      s === memberObj.firstName
    );

    const newSingers = exists
      ? currentSingers.filter(s =>
          s !== displayName &&
          s !== memberObj.id &&
          s !== memberObj.nickname &&
          s !== memberObj.firstName
        )
      : [...currentSingers, displayName];

    if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
      setSongsPlus(prev => prev.map(s => s.id === song.id ? { ...s, singers: newSingers } : s));
      try {
        await updateSongPlus(song.id, { singers: newSingers });
      } catch (e) {
        console.error("Chyba při rychlé úpravě zpěváků ve Zpěvníku+:", e);
      }
    } else {
      setSongs(prev => prev.map(s => s.id === song.id ? { ...s, singers: newSingers } : s));
      try {
        await updateSong(activeBand.id, song.id, { singers: newSingers });
      } catch (e) {
        console.error("Chyba při rychlé úpravě zpěváků:", e);
      }
    }
  };

  // Oříznutí pouze POSLEDNÍ přípony souboru (např. "015.něco.txt" -> "015.něco")
  const extractTitleFromFileName = (fileName: string) => {
    const lastDotIndex = fileName.lastIndexOf('.');
    if (lastDotIndex > 0) {
      return fileName.substring(0, lastDotIndex);
    }
    return fileName;
  };

  const readTextFromAsset = async (asset: any): Promise<string> => {
    if (!asset?.uri) return '';
    try {
      if (Platform.OS !== 'web') {
        // 1. Nativní čtení UTF-8 textu z disku
        try {
          const text = await FileSystem.readAsStringAsync(asset.uri, {
            encoding: FileSystem.EncodingType.UTF8,
          });
          if (text && text.trim().length > 0 && !text.includes('\u0000') && !text.includes('\uFFFD')) {
            return fixCzechDiacritics(text);
          }
        } catch (e1) {}

        // 2. Záložní čtení binárních bajtů přes Base64 -> decodeBytesToCzechText (pro CP1250, UTF-16)
        try {
          const base64Str = await FileSystem.readAsStringAsync(asset.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          if (base64Str) {
            const bytes = base64ToUint8Array(base64Str);
            if (bytes && bytes.length > 0) {
              return decodeBytesToCzechText(bytes);
            }
          }
        } catch (e2) {}
      }

      // 3. Web fallback
      if (asset.file && typeof asset.file.arrayBuffer === 'function') {
        const buf = await asset.file.arrayBuffer();
        if (buf && buf.byteLength > 0) {
          const bytes = new Uint8Array(buf);
          return decodeBytesToCzechText(bytes);
        }
      }

      return '';
    } catch (e) {
      console.error("Chyba při dekódování souboru:", e);
      return '';
    }
  };

  const handleImportFileDirectly = async (source: 'local' | 'gdrive' | 'icloud') => {
    setShowSourcePickerModal(false);

    // Počkáme 350 ms na kompletní dokončení animace zavření okna na iOS!
    setTimeout(async () => {
      if (source === 'gdrive') {
        try {
          await WebBrowser.openBrowserAsync('https://drive.google.com/drive/my-drive');
        } catch (e) {
          try {
            await Linking.openURL('https://drive.google.com/drive/my-drive');
          } catch (e2) {}
        }
        return;
      }

      if (!activeBand && (repertoireTab as string) !== 'my_songbook' && repertoireTab !== 'zpevnik_plus') return;
      try {
        const docTypes = Platform.OS === 'ios'
          ? ['com.apple.icloud-drive']
          : ['text/plain', 'text/*', 'application/octet-stream'];

        const result = await DocumentPicker.getDocumentAsync({
          type: docTypes as any,
          copyToCacheDirectory: true,
          multiple: true,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          setIsImportingBatch(true);
          setImportProgress({ current: 0, total: result.assets.length });
          // Asynchronní uvolnění UI vlákna pro okamžité nakreslení okna indikátoru v 0ms bez zčernání
          await new Promise(r => setTimeout(r, 150));

          const validAssets = result.assets.filter(asset => isSupportedSongFile(asset.name));
          if (validAssets.length === 0) {
            setIsImportingBatch(false);
            Alert.alert('Neplatný formát souboru', 'Lze přidávat pouze textové soubory a akordy (.txt, .chordpro, .pro, .tab, .pdf)!');
            return;
          }

          const total = validAssets.length;
          setImportProgress({ current: 0, total });

          const newlyImportedMySongs: Song[] = [];

          // Zpracování striktně po 1 písničce pro 100% stabilní paměť RAM (bez zčernání obrazovky)
          for (let i = 0; i < total; i++) {
            setImportProgress({ current: i + 1, total });
            // Asynchronní uvolnění výpočetního vlákna pro okamžité plynulé překreslení indikátoru na displeji
            await new Promise(r => setTimeout(r, 10));
            const asset = validAssets[i];

            try {
              const rawTitle = extractTitleFromFileName(asset.name);
              const songTitle = fixCzechDiacritics(rawTitle);
              const rawLyrics = await readTextFromAsset(asset);
              const extractedLyrics = fixCzechDiacritics(rawLyrics);
              const lowerName = asset.name.toLowerCase();
              const isTextFile = lowerName.endsWith('.txt') || lowerName.endsWith('.chordpro') || lowerName.endsWith('.pro') || lowerName.endsWith('.mss') || lowerName.endsWith('.tab') || extractedLyrics.length > 0;

              let finalTitle = songTitle;
              let finalArtist = "";

              if (extractedLyrics) {
                const lines = extractedLyrics.split('\n');
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                     const directive = trimmed.slice(1, -1).trim();
                     if (directive.toLowerCase().startsWith('title:') || directive.toLowerCase().startsWith('t:')) {
                        finalTitle = fixCzechDiacritics(directive.substring(directive.indexOf(':') + 1).trim());
                     } else if (directive.toLowerCase().startsWith('artist:') || directive.toLowerCase().startsWith('a:')) {
                        finalArtist = fixCzechDiacritics(directive.substring(directive.indexOf(':') + 1).trim());
                     }
                  }
                }
              }

              if ((repertoireTab as string) === 'my_songbook') {
                const newSongObj: Song = {
                  id: `my_song_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 5)}`,
                  bandId: activeBand?.id || 'local_user',
                  title: capitalizeFirstLetter(fixCzechDiacritics(finalTitle || '')),
                  artist: finalArtist || '',
                  lyrics: extractedLyrics,
                  fileName: asset.name,
                  fileUri: isTextFile ? undefined : asset.uri,
                  fileSource: source,
                  isLive: true,
                  createdAt: Date.now() + i,
                };
                newlyImportedMySongs.push(newSongObj);
              } else if (repertoireTab === 'zpevnik_plus') {
                const newSongData = {
                  bandId: activeBand?.id || 'global_zpevnik_plus',
                  title: finalTitle,
                  artist: finalArtist,
                  fileUri: isTextFile ? undefined : asset.uri,
                  fileName: asset.name,
                  fileSource: source,
                  lyrics: extractedLyrics,
                  isLive: true,
                  isPreferred: false,
                };
                await addSongPlus(newSongData);
              } else if (activeBand) {
                const newSongData = {
                  bandId: activeBand.id,
                  title: finalTitle,
                  artist: finalArtist,
                  fileUri: isTextFile ? undefined : asset.uri,
                  fileName: asset.name,
                  fileSource: source,
                  lyrics: extractedLyrics,
                  isLive: true,
                  isPreferred: false,
                };
                await addSong(activeBand.id, newSongData);
              }
            } catch (singleErr) {
              console.error("Chyba při zpracování jedné skladby:", singleErr);
            }
          }

          if ((repertoireTab as string) === 'my_songbook' && newlyImportedMySongs.length > 0) {
            await saveMySongsToDisk([...newlyImportedMySongs, ...mySongs]);
          }

          setIsImportingBatch(false);
          if (repertoireTab === 'zpevnik_plus') {
            loadSongsPlus();
          } else if ((repertoireTab as string) === 'my_songbook') {
            loadMySongs();
          } else {
            loadSongs();
          }
        }
      } catch (e) {
        setIsImportingBatch(false);
        console.error("Nepodařilo se nahrát soubory:", e);
      }
    }, 350);
  };

  const openEditSong = (song: Song) => {
    setEditingSong(song);
    setShowEditSongModal(true);
  };

  const openLyricsViewer = (index: number) => {
    const targetSong = filteredSongs[index];
    if (targetSong?.id) {
      saveLastOpenedTimestamp(targetSong.id, Date.now());
      if ((repertoireTab as string) === 'my_songbook') {
        const updated = mySongs.map(s => s.id === targetSong.id ? { ...s, lastOpenedAt: Date.now() } : s);
        saveMySongsToDisk(updated);
      }
    }
    setSelectedLyricsIndex(index);
    setShowLyricsViewerModal(true);

    if (activeRoleView === 'admin' && isLiveSyncActive && targetSong && activeBand?.id) {
      liveSyncService.broadcastSongChange(
        activeBand.id,
        currentUser?.uid || 'admin',
        currentUser?.displayName || t('onboarding.defaultAdminName'),
        targetSong.id
      );
    }
  };

  const handleSaveSongUpdate = async (songData: Omit<Song, 'id'>) => {
    try {
      if ((repertoireTab as string) === 'my_songbook') {
        if (editingSong) {
          const updated = mySongs.map(s => s.id === editingSong.id ? { ...s, ...songData } : s);
          await saveMySongsToDisk(updated);
        } else {
          const newSongObj: Song = {
            id: `my_song_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            ...songData,
            bandId: activeBand?.id || 'local_user',
            title: capitalizeFirstLetter(fixCzechDiacritics(songData.title || '')),
            createdAt: Date.now(),
          };
          await saveMySongsToDisk([newSongObj, ...mySongs]);
        }
        setShowEditSongModal(false);
        setEditingSong(null);
        return;
      }

      if (!activeBand) return;

      if (editingSong) {
        if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
          await updateSongPlus(editingSong.id, songData);
        } else {
          await updateSong(activeBand.id, editingSong.id, songData);
        }
      } else {
        if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
          await addSongPlus({
            ...songData,
            bandId: activeBand.id,
          });
        } else {
          await addSong(activeBand.id, {
            ...songData,
            bandId: activeBand.id,
          });
        }
      }
      setShowEditSongModal(false);
      setEditingSong(null);
      if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
        loadSongsPlus();
      } else {
        loadSongs();
      }
    } catch (e) {
      Alert.alert(t('home.attendance.errorTitle'), t('repertoire.msg.errorSave'));
    }
  };

  const handleDeleteSong = (songId: string) => {
    Alert.alert(t('repertoire.alert.deleteSongTitle'), t('repertoire.alert.deleteSongMsg'), [
      { text: t('home.misc.cancel'), style: "cancel" },
      {
        text: t('events.alert.delete'),
        style: "destructive",
        onPress: async () => {
          if ((repertoireTab as string) === 'my_songbook') {
            const filtered = mySongs.filter(s => s.id !== songId);
            await saveMySongsToDisk(filtered);
            setShowEditSongModal(false);
            setEditingSong(null);
            return;
          }

          if (!activeBand) return;
          if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
            await deleteSongPlus(songId);
            loadSongsPlus();
          } else {
            await deleteSong(activeBand.id, songId);
            loadSongs();
          }
          setShowEditSongModal(false);
          setEditingSong(null);
        }
      }
    ]);
  };

  const handleClearAllSongs = () => {
    const isMy = (repertoireTab as string) === 'my_songbook';
    const isPlus = repertoireTab === 'zpevnik_plus';

    Alert.alert(
      isMy ? 'Smazat celý Můj zpěvník' : (isPlus ? t('repertoire.alert.deleteAllPlusTitle') : t('repertoire.alert.deleteAllTitle')),
      isMy ? 'Opravdu chcete smazat VŠECHNY své osobní skladby z Mého zpěvníku?' : (isPlus ? t('repertoire.alert.deleteAllPlusMsg') : t('repertoire.alert.deleteAllMsg')),
      [
        { text: t('home.misc.cancel'), style: "cancel" },
        {
          text: t('repertoire.alert.deleteAllBtn'),
          style: "destructive",
          onPress: async () => {
            if (isMy) {
              await saveMySongsToDisk([]);
              return;
            }

            if (!activeBand) return;
            if (isPlus) {
              await deleteAllSongsPlus();
              loadSongsPlus();
            } else {
              await deleteAllSongs(activeBand.id);
              loadSongs();
            }
          }
        }
      ]
    );
  };

  // Vyhledávání bez diakritiky
  const removeAccents = (str: string) => {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  };

  const processSongsForView = (songList: Song[]) => {
    

    return songList.filter(song => {
      if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
        if (filterMode === 1 && song.isPreferred !== true) return false; // Oblíbené (pouze s isPreferred: true)
        if (filterMode === 2 && song.isPreferred === true) return false; // Ostatní
      } else {
        if (filterMode === 1 && song.isLive === false) return false; // Hrajeme
        if (filterMode === 2 && song.isLive !== false) return false; // Nehrajeme
      }

      if (!debouncedSearchText.trim()) return true;
      const rawQuery = debouncedSearchText.trim();
      const query = removeAccents(fixCzechDiacritics(rawQuery));

      const songTitleClean = fixCzechDiacritics(song.title);
      const songArtistClean = fixCzechDiacritics(song.artist || '');

      const matchTitle = removeAccents(songTitleClean).includes(query);
      const matchArtist = removeAccents(songArtistClean).includes(query);

      return matchTitle || matchArtist;
    });
  };

  const activeSongList = repertoireTab === 'zpevnik_plus' ? songsPlus : ((repertoireTab as string) === 'my_songbook' ? mySongs : songs);

  const liveCount = repertoireTab === 'zpevnik_plus'
    ? activeSongList.filter(s => s.isPreferred === true).length
    : activeSongList.filter(s => s.isLive !== false).length;

  const notLiveCount = activeSongList.length - liveCount;

  const filteredSongs = useMemo(() => {
    const base = processSongsForView(activeSongList);
    return base.sort((a, b) => {
      if (sortMode === 'title_desc') {
        return (b.title || '').localeCompare(a.title || '', 'cs', { numeric: true, sensitivity: 'base' });
      } else if (sortMode === 'created_desc') {
        const timeA = a.createdAt || 0;
        const timeB = b.createdAt || 0;
        return timeB - timeA;
      } else if (sortMode === 'last_opened_desc') {
        const openA = lastOpenedMap[a.id] || a.lastOpenedAt || 0;
        const openB = lastOpenedMap[b.id] || b.lastOpenedAt || 0;
        return openB - openA;
      } else {
        return (a.title || '').localeCompare(b.title || '', 'cs', { numeric: true, sensitivity: 'base' });
      }
    });
  }, [activeSongList, repertoireTab, filterMode, debouncedSearchText, sortMode, lastOpenedMap]);

  // Resetovat viditelný počet při změně hledání nebo záložky
  useEffect(() => {
    setVisibleSongsCount(15);
  }, [searchText, filterMode, repertoireTab]);

  const displayedSongs = useMemo(() => {
    return filteredSongs.slice(0, visibleSongsCount);
  }, [filteredSongs, visibleSongsCount]);

  const titleMap: Record<string, string> = {
    nase_pisne: t('nav.ourSongs'),
    zpevnik_plus: t('nav.songbookPlus'),
    my_songbook: t('nav.mySongbook') || 'Můj zpěvník',
    audio_zapisnik: t('nav.audioNotepad'),
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        <PageHeader title={titleMap[repertoireTab as string] || t('nav.repertoire')} />

        <ScrollView
          contentContainerStyle={styles.content}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
            const isNearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 400;
            if (isNearBottom && displayedSongs.length < filteredSongs.length) {
              setVisibleSongsCount(prev => Math.min(filteredSongs.length, prev + 40));
            }
          }}
        >
          {/* SEKCE NAŠE PÍSNĚ A ZPĚVNÍK + */}
          {(repertoireTab === 'nase_pisne' || repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') && (
            <View style={styles.sectionContainer}>
              {/* Hlavička s tlačítky pro Obnovení, Rychlou editaci, Smazání všech a Přidání */}
              <View style={styles.sectionHeader}>
                <ThemedText type="subtitle" style={{ fontSize: 18 }}>
                  {repertoireTab === 'zpevnik_plus' ? t('nav.songbookPlus') : t('repertoire.list.repertoire')} ({filteredSongs.length})
                </ThemedText>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
                  {/* Tlačítko Řazení skladeb (4 režimy) */}
                  <Pressable
                    style={[styles.circleAddBtn, { backgroundColor: sortMode !== 'title_asc' ? '#2196f3' : 'rgba(150,150,150,0.2)' }]}
                    onPress={() => setShowSortModal(true)}
                  >
                    <SymbolView name={{ ios: 'arrow.up.arrow.down', android: 'sort', web: 'sort' }} size={18} tintColor={sortMode !== 'title_asc' ? '#fff' : theme.text} />
                  </Pressable>

                  {/* Tlačítko Znovunačtení z Firebase */}
                  <Pressable
                    style={[styles.circleAddBtn, { backgroundColor: 'rgba(150,150,150,0.2)' }]}
                    onPress={() => {
                      if (repertoireTab === 'zpevnik_plus' || (repertoireTab as string) === 'my_songbook') {
                        loadSongsPlus();
                      } else {
                        loadSongs();
                      }
                    }}
                  >
                    <SymbolView name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }} size={18} tintColor={theme.text} />
                  </Pressable>

                  {/* Tlačítko Rychlá editace (Tužka) - Žlutě pokud aktivní, bíle/standardně pokud neaktivní */}
                  {activeRoleView !== 'fan' && (
                    <Pressable
                      style={[
                        styles.circleAddBtn,
                        {
                          backgroundColor: isQuickEditMode ? '#ffc107' : 'rgba(150,150,150,0.2)',
                          borderColor: isQuickEditMode ? '#ffc107' : 'transparent',
                          borderWidth: isQuickEditMode ? 1 : 0,
                        }
                      ]}
                      onPress={() => setIsQuickEditMode(!isQuickEditMode)}
                    >
                      <SymbolView
                        name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                        size={18}
                        tintColor={isQuickEditMode ? '#000' : theme.text}
                      />
                    </Pressable>
                  )}

                  {/* Tlačítko Smazat vše (s vyžadováním potvrzení) */}
                  {(activeRoleView !== 'fan' || (repertoireTab as string) === 'my_songbook') && activeSongList.length > 0 && (
                    <Pressable
                      style={[styles.circleAddBtn, { backgroundColor: 'rgba(233,30,99,0.15)' }]}
                      onPress={handleClearAllSongs}
                    >
                      <SymbolView name={{ ios: 'trash.fill', android: 'delete_forever', web: 'delete_forever' }} size={18} tintColor="#e91e63" />
                    </Pressable>
                  )}

                  {/* PŮVODNÍ TLAČÍTKO + PRO JEDNOTLIVÉ PŘIDÁNÍ */}
                  {(activeRoleView !== 'fan' || (repertoireTab as string) === 'my_songbook') && (
                    <Pressable
                      style={[styles.circleAddBtn, { backgroundColor: theme.text }]}
                      onPress={() => setShowSourcePickerModal(true)}
                    >
                      <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={18} tintColor={theme.background} />
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Vyhledávací lišta */}
              <View style={[styles.searchBar, { backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}>
                <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={18} tintColor={theme.textSecondary} />
                <TextInput
                  style={[styles.searchInput, { color: theme.text }]}
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder={t('repertoire.searchPlaceholder')}
                  placeholderTextColor={theme.textSecondary}
                />
                {searchText !== '' && (
                  <Pressable onPress={() => setSearchText('')}>
                    <SymbolView name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={18} tintColor={theme.textSecondary} />
                  </Pressable>
                )}
              </View>

              {/* Filtrovací štítky: Vše / Hrajeme / Nehrajeme nebo Oblíbené (Skryto pro Můj zpěvník) */}
              {(repertoireTab as string) !== 'my_songbook' && (
                <View style={styles.filterRow}>
                  {repertoireTab === 'zpevnik_plus' ? [
                    { mode: 0, label: `${t('repertoire.filter.all')} (${activeSongList.length})` },
                    { mode: 1, label: `${t('repertoire.filter.favorite')} (${liveCount})` },
                  ].map(item => {
                    const isActive = filterMode === item.mode;
                    return (
                      <Pressable
                        key={item.mode}
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: isActive ? '#e91e63' : 'rgba(200,200,200,0.18)',
                            borderColor: isActive ? '#e91e63' : 'rgba(200,200,200,0.3)',
                          }
                        ]}
                        onPress={() => setFilterMode(item.mode)}
                      >
                        <ThemedText
                          type="smallBold"
                          style={{ color: isActive ? '#fff' : theme.text, fontSize: 11 }}
                        >
                          {item.label}
                        </ThemedText>
                      </Pressable>
                    );
                  }) : [
                    { mode: 0, label: `${t('repertoire.filter.all')} (${activeSongList.length})` },
                    { mode: 1, label: `${t('repertoire.filter.wePlay')} (${liveCount})` },
                    { mode: 2, label: `${t('repertoire.filter.weDontPlay')} (${notLiveCount})` },
                  ].map(item => {
                    const isActive = filterMode === item.mode;
                    return (
                      <Pressable
                        key={item.mode}
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: isActive ? '#4caf50' : 'rgba(200,200,200,0.18)',
                            borderColor: isActive ? '#4caf50' : 'rgba(200,200,200,0.3)',
                          }
                        ]}
                        onPress={() => setFilterMode(item.mode)}
                      >
                        <ThemedText
                          type="smallBold"
                          style={{ color: isActive ? '#fff' : theme.text, fontSize: 11 }}
                        >
                          {item.label}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {/* Seznam skladeb s Rychlou editací */}
              <View style={styles.list}>
                {displayedSongs.map((song: Song, index: number) => (
                  <Pressable key={song.id} onPress={() => openLyricsViewer(index)}>
                    <ThemedView type="backgroundElement" style={styles.songRowCard}>
                      {/* Pro Naše Písně v rychlé editaci: Modrá hvězdička a Žluté srdíčko */}
                      {repertoireTab === 'nase_pisne' && isQuickEditMode && (
                        <>
                          <Pressable
                            style={{ paddingRight: 6, paddingVertical: 4 }}
                            hitSlop={8}
                            onPress={() => handleToggleLiveQuick(song)}
                          >
                            <SymbolView
                              name={{
                                ios: song.isLive !== false ? 'star.fill' : 'star',
                                android: song.isLive !== false ? 'star' : 'star_outline',
                                web: song.isLive !== false ? 'star' : 'star_outline'
                              }}
                              size={20}
                              tintColor={song.isLive !== false ? '#2196f3' : 'rgba(150,150,150,0.4)'}
                            />
                          </Pressable>
                          <Pressable
                            style={{ paddingRight: 8, paddingVertical: 4 }}
                            hitSlop={8}
                            onPress={() => handleTogglePreferredQuick(song)}
                          >
                            <SymbolView
                              name={{
                                ios: song.isPreferred ? 'heart.fill' : 'heart',
                                android: song.isPreferred ? 'favorite' : 'favorite_border',
                                web: song.isPreferred ? 'favorite' : 'favorite_border'
                              }}
                              size={20}
                              tintColor={song.isPreferred ? '#ffc107' : 'rgba(150,150,150,0.4)'}
                            />
                          </Pressable>
                        </>
                      )}

                      {/* Pro Zpěvník+ VŽDY zobrazujeme Červené srdíčko (Oblíbené) pro rychlé přepnutí */}
                      {repertoireTab === 'zpevnik_plus' && (
                        <Pressable
                          style={{ paddingRight: 10, paddingVertical: 4 }}
                          hitSlop={12}
                          onPress={() => handleTogglePreferredQuick(song)}
                        >
                          <SymbolView
                            name={{
                              ios: song.isPreferred ? 'heart.fill' : 'heart',
                              android: song.isPreferred ? 'favorite' : 'favorite',
                              web: song.isPreferred ? 'favorite' : 'favorite'
                            }}
                            size={24}
                            tintColor={song.isPreferred ? '#e91e63' : 'rgba(150,150,150,0.3)'}
                          />
                        </Pressable>
                      )}

                      {/* Název písničky a autor */}
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <ThemedText
                            type="default"
                            style={{
                              fontWeight: 'bold',
                              fontSize: 16,
                              color: (repertoireTab === 'nase_pisne' && song.isLive === false) ? theme.textSecondary : theme.text,
                              opacity: (repertoireTab === 'nase_pisne' && song.isLive === false) ? 0.6 : 1.0,
                              textDecorationLine: 'none',
                            }}
                            numberOfLines={1}
                          >
                            {capitalizeFirstLetter(song.title)}
                          </ThemedText>

                          {/* Mimo rychlou editaci pro Naše Písně: Malé žluté srdíčko pro preferované */}
                          {repertoireTab === 'nase_pisne' && !isQuickEditMode && song.isPreferred && (
                            <SymbolView name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={14} tintColor="#ffc107" />
                          )}
                        </View>

                        {song.artist ? (
                          <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12, marginTop: 1 }}>
                            {fixCzechDiacritics(song.artist)}
                          </ThemedText>
                        ) : null}

                        {/* Dynamicky rozšiřované štítky členů kapely se zpěvem */}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, alignItems: 'center' }}>
                          {singerMembers.map(m => {
                            const rawName = getMemberDisplayName(m);
                            const singerName = capitalizeFirstLetter(rawName);
                            const isSelected = song.singers?.some(s =>
                              s === rawName ||
                              s === singerName ||
                              s === m.id ||
                              s === m.nickname ||
                              s === m.firstName
                            );

                            if (isQuickEditMode) {
                              return (
                                <Pressable
                                  key={m.id}
                                  style={[
                                    styles.miniSingerChip,
                                    {
                                      backgroundColor: isSelected ? 'rgba(33,150,243,0.25)' : 'rgba(200,200,200,0.12)',
                                      borderColor: isSelected ? '#2196f3' : 'rgba(200,200,200,0.25)',
                                    }
                                  ]}
                                  onPress={() => handleToggleSingerQuick(song, m)}
                                >
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                                    <SymbolView
                                      name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }}
                                      size={12}
                                      tintColor={isSelected ? '#2196f3' : theme.textSecondary}
                                    />
                                    <ThemedText
                                      type="smallBold"
                                      style={{
                                        fontSize: 11,
                                        color: isSelected ? '#2196f3' : theme.textSecondary,
                                      }}
                                    >
                                      {singerName}
                                    </ThemedText>
                                  </View>
                                </Pressable>
                              );
                            }

                            if (!isSelected) return null;

                            return (
                              <View key={m.id} style={styles.miniSingerBadge}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                                  <SymbolView
                                    name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }}
                                    size={12}
                                    tintColor="#2196f3"
                                  />
                                  <ThemedText type="smallBold" style={{ fontSize: 11, color: '#2196f3' }}>
                                    {singerName}
                                  </ThemedText>
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      </View>

                      {/* Ikonka tužky pro plnou úpravu formuláře */}
                      {(activeRoleView !== 'fan' || (repertoireTab as string) === 'my_songbook') && (
                        <Pressable onPress={() => openEditSong(song)} style={{ padding: 6 }} hitSlop={6}>
                          <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={20} tintColor={theme.textSecondary} />
                        </Pressable>
                      )}
                    </ThemedView>
                  </Pressable>
                ))}

                {isLoadingSongs ? (
            <View style={{ paddingVertical: 40, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator size="large" color="#2196f3" />
              <ThemedText type="smallBold" themeColor="textSecondary" style={{ marginTop: 12 }}>
                {repertoireTab === 'zpevnik_plus'
                  ? (t('repertoire.loadingSongsPlus') || 'Načítám písně ze Zpěvníku+...')
                  : (t('repertoire.loadingSongs') || 'Načítám písně...')}
              </ThemedText>
            </View>
          ) : null}

                {displayedSongs.length < filteredSongs.length && (
                  <Pressable
                    style={{ paddingVertical: 14, alignItems: 'center', backgroundColor: 'rgba(200,200,200,0.12)', borderRadius: 10, marginVertical: 10 }}
                    onPress={() => setVisibleSongsCount(prev => Math.min(filteredSongs.length, prev + 50))}
                  >
                    <ThemedText type="smallBold" style={{ color: '#2196f3' }}>
                      Zobrazit dalších 50 skladeb (Zobrazeno {displayedSongs.length} z {filteredSongs.length})
                    </ThemedText>
                  </Pressable>
                )}

                {filteredSongs.length === 0 && (!isLoadingSongs) && (
                  <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: 20 }}>
                    {repertoireTab === 'zpevnik_plus' && !searchText.trim() ? (t('repertoire.loadingDatabase') || 'Načítám databázi skladeb...') : t('repertoire.empty.filter')}
                  </ThemedText>
                )}
              </View>
            </View>
          )}

          {repertoireTab === 'audio_zapisnik' && (
            <View style={{ flex: 1, marginTop: Spacing.two }}>
              <AudioRecorder />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      {/* Full-screen prohlížeč textu a akordů (Lyrics Viewer z Naplech Koncerty) */}
      <Modal visible={showLyricsViewerModal} animationType="slide" presentationStyle="fullScreen">
        <SongLyricsViewer
          isMySongbook={(repertoireTab as string) === 'my_songbook'}
          songs={filteredSongs}
          initialIndex={selectedLyricsIndex}
          onClose={async () => {
            if (activeRoleView === 'admin' && activeBand?.id && isLiveSyncActive) {
              await liveSyncService.endLiveSession(activeBand.id);
              setIsLiveSyncActive(false);
            }
            setShowLyricsViewerModal(false);
          }}
          onUpdateSong={async (songId, updates) => {
            const existsInMySongs = mySongs.some(s => s.id === songId);
            if (existsInMySongs || (repertoireTab as string) === 'my_songbook' || songId.startsWith('my_song_')) {
              const updatedMySongs = mySongs.map(s => s.id === songId ? { ...s, ...updates, fileUri: '' } : s);
              setMySongs(updatedMySongs);
              await saveMySongsToDisk(updatedMySongs);
              if ((repertoireTab as string) === 'my_songbook') return;
            }

            if (repertoireTab === 'zpevnik_plus') {
              setSongsPlus(prev => prev.map(s => s.id === songId ? { ...s, ...updates } : s));
              try { await updateSongPlus(songId, updates); } catch(e){}
              return;
            }

            if (activeBand) {
              setSongs(prev => prev.map(s => s.id === songId ? { ...s, ...updates } : s));
              try { await updateSong(activeBand.id, songId, updates); } catch(e){}
            }
          }}
        />
      </Modal>

      
      {/* MODAL PRO VOLBU ŘAZENÍ SKLADEB */}
      <Modal visible={showSortModal} transparent animationType="fade" onRequestClose={() => setShowSortModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowSortModal(false)}>
          <View style={[styles.dialogModal, { backgroundColor: theme.background, borderColor: theme.backgroundElement }]}>
            <ThemedText type="subtitle" style={{ fontSize: 18, marginBottom: 14, textAlign: 'center' }}>
              {t('repertoire.sort.title') || 'Možnosti řazení'}
            </ThemedText>

            <View style={{ gap: 8, width: '100%' }}>
              {[
                { key: 'title_asc', label: t('repertoire.sort.titleAsc') || '🔤 Abecedně (A ➔ Z)' },
                { key: 'title_desc', label: t('repertoire.sort.titleDesc') || '🔤 Abecedně (Z ➔ A)' },
                { key: 'created_desc', label: t('repertoire.sort.createdDesc') || '📅 Podle data přidání' },
                { key: 'last_opened_desc', label: t('repertoire.sort.lastOpenedDesc') || '👁️ Podle posledních otevřených' },
              ].map(opt => {
                const isSel = sortMode === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    style={[
                      styles.bandSelectCard,
                      {
                        backgroundColor: isSel ? 'rgba(33,150,243,0.2)' : 'rgba(200,200,200,0.12)',
                        borderColor: isSel ? '#2196f3' : 'rgba(200,200,200,0.3)',
                      }
                    ]}
                    onPress={() => {
                      setSortMode(opt.key as any);
                      setShowSortModal(false);
                    }}
                  >
                    <ThemedText type="smallBold" style={{ fontSize: 14, color: isSel ? '#2196f3' : theme.text, flex: 1 }}>
                      {opt.label}
                    </ThemedText>
                    {isSel && (
                      <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={20} tintColor="#2196f3" />
                    )}
                  </Pressable>
                );
              })}
            </View>

            <Pressable style={[styles.cancelModalBtn, { marginTop: 14 }]} onPress={() => setShowSortModal(false)}>
              <ThemedText type="smallBold" style={{ color: '#e91e63' }}>{t('home.misc.cancel') || 'Zrušit'}</ThemedText>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Modal pro výběr zdroje souboru / ruční zápis */}
      <Modal visible={showSourcePickerModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowSourcePickerModal(false)}>
          <ThemedView type="backgroundElement" style={styles.sourcePickerModal}>
            <ThemedText type="subtitle" style={{ fontSize: 18, textAlign: 'center', marginBottom: Spacing.three }}>
              {t('repertoire.action.addSongToRep')}
            </ThemedText>

            {/* Ruční zápis z klávesnice */}
            <Pressable
              style={[styles.sourceModalOption, { backgroundColor: 'rgba(255,193,7,0.18)', borderColor: 'rgba(255,193,7,0.4)', borderWidth: 1 }]}
              onPress={() => {
                setShowSourcePickerModal(false);
                setEditingSong(null);
                setShowEditSongModal(true);
              }}
            >
              <SymbolView name={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }} size={22} tintColor="#ffc107" />
              <ThemedText type="smallBold" style={{ marginLeft: 10, fontSize: 15, color: theme.text }}>
                {t('repertoire.action.manualEntry')}
              </ThemedText>
            </Pressable>

            <Pressable
              style={[styles.sourceModalOption, { backgroundColor: 'rgba(200,200,200,0.18)' }]}
              onPress={() => handleImportFileDirectly('local')}
            >
              <SymbolView name={{ ios: 'folder', android: 'folder', web: 'folder' }} size={22} tintColor={theme.text} />
              <ThemedText type="smallBold" style={{ marginLeft: 10, fontSize: 13, flex: 1 }}>
                {t('repertoire.action.fromDisk')}
              </ThemedText>
            </Pressable>

            <Pressable style={styles.cancelModalBtn} onPress={() => setShowSourcePickerModal(false)}>
              <ThemedText type="smallBold" style={{ color: '#e91e63' }}>{t('home.misc.cancel')}</ThemedText>
            </Pressable>
          </ThemedView>
        </Pressable>
      </Modal>

      {/* Modal s průběhem hromadného nahrávání */}
      <Modal visible={isImportingBatch} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <ThemedView type="backgroundElement" style={styles.progressModal}>
            <SymbolView name={{ ios: 'square.and.arrow.down.fill', android: 'cloud_download', web: 'cloud_download' }} size={32} tintColor="#4caf50" />
            <ThemedText type="subtitle" style={{ marginTop: 8, fontSize: 18, textAlign: 'center' }}>
              Hromadné nahrávání skladeb...
            </ThemedText>
            <ThemedText type="default" style={{ fontWeight: 'bold', marginTop: 4, color: '#4caf50' }}>
              Nahrávám {importProgress.current} z {importProgress.total} skladeb
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: 4 }}>
              Probíhá nahrávání na Firebase a extrakce textů. Prosím počkejte...
            </ThemedText>
          </ThemedView>
        </View>
      </Modal>

      {/* Modal pro úpravu / editaci písně */}
      <Modal visible={showEditSongModal} animationType="slide" presentationStyle="pageSheet">
        <ThemedView style={{ flex: 1 }}>
          <AddSongForm
            initialSong={editingSong || undefined}
            isZpevnikPlus={repertoireTab === 'zpevnik_plus'}
            onSave={handleSaveSongUpdate}
            onDelete={editingSong ? () => handleDeleteSong(editingSong.id) : undefined}
            onCancel={() => {
              setShowEditSongModal(false);
              setEditingSong(null);
            }}
          />
        </ThemedView>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  content: { paddingHorizontal: 4, paddingBottom: Spacing.six },
  sectionContainer: { marginTop: Spacing.two },
  liveHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  liveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.two },
  circleAddBtn: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 8,
    borderRadius: Spacing.two,
    borderWidth: 1,
    marginBottom: Spacing.two,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15 },
  filterRow: { flexDirection: 'row', gap: 6, marginBottom: Spacing.three },
  filterChip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  list: { gap: Spacing.two },
  songRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: Spacing.four },
  sourcePickerModal: { width: '100%', padding: Spacing.four, borderRadius: Spacing.three, gap: Spacing.three },
  progressModal: { width: '85%', padding: Spacing.four, borderRadius: Spacing.three, alignItems: 'center' },
  sourceModalOption: { flexDirection: 'row', alignItems: 'center', padding: Spacing.three, borderRadius: Spacing.two },
  cancelModalBtn: { alignItems: 'center', paddingVertical: Spacing.two, marginTop: Spacing.one },
  dialogModal: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  bandSelectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  miniSingerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  miniSingerBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(33,150,243,0.15)',
  },
});