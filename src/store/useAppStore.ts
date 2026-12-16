import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { Band, UserProfile, Role, Song } from '../types';

interface AppState {
  songsPlusCache: Song[];
  setSongsPlusCache: (songs: Song[]) => void;
  // Jazyk aplikace
  language: 'system' | 'cs' | 'sk' | 'en' | 'de' | 'pl' | 'es' | 'fr';
  setLanguage: (lang: 'system' | 'cs' | 'sk' | 'en' | 'de' | 'pl' | 'es' | 'fr') => void;

  // Aktuální uživatel
  currentUser: UserProfile | null;
  setCurrentUser: (user: UserProfile | null) => void;

  // Aktivní kapela
  activeBand: Band | null;
  setActiveBand: (band: Band | null) => void;

  // Nastavení role pro účely testování UI (přepínání pohledů)
  activeRoleView: Role;
  setActiveRoleView: (role: Role) => void;

  // Aktivní podzáložka na stránce Správa kapely ('band' | 'members' | 'tech' | 'settings' | 'fans')
  manageBandTab: 'band' | 'members' | 'tech' | 'settings' | 'fans';
  setManageBandTab: (tab: 'band' | 'members' | 'tech' | 'settings' | 'fans') => void;

  // Aktivní podzáložka na stránce Akce ('akce' | 'poptavky' | 'rezervace' | 'absence')
  eventsTab: 'akce' | 'poptavky' | 'zpevnik' | 'rezervace' | 'absence';
  setEventsTab: (tab: 'akce' | 'poptavky' | 'zpevnik' | 'rezervace' | 'absence') => void;

  // Aktivní podzáložka na stránce Zpěvník ('nase_pisne' | 'zpevnik_plus' | 'audio_zapisnik')
  repertoireTab: 'nase_pisne' | 'zpevnik_plus' | 'my_songbook' | 'audio_zapisnik';
  setRepertoireTab: (tab: 'nase_pisne' | 'zpevnik_plus' | 'my_songbook' | 'audio_zapisnik') => void;

  // Aktivní podzáložka na stránce Pokladna ('prijem' | 'vydej' | 'doklady' | 'kniha_jizd')
  treasuryTab: 'overview' | 'prijem' | 'vydej' | 'doklady' | 'kniha_jizd';
  setTreasuryTab: (tab: 'overview' | 'prijem' | 'vydej' | 'doklady' | 'kniha_jizd') => void;

  // Stav otevření Ladičky nástrojů
  showTunerModal: boolean;
  setShowTunerModal: (show: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  songsPlusCache: [],
  setSongsPlusCache: (songs) => set({ songsPlusCache: songs }),
  language: 'system',
  setLanguage: (lang) => {
    set({ language: lang });
    if (lang) {
      AsyncStorage.setItem('appLanguage', lang).catch(() => {});
      AsyncStorage.setItem('@saved_app_language', lang).catch(() => {});
    }
  },

  currentUser: null,
  setCurrentUser: (user) => set({ currentUser: user }),

  activeBand: {
    id: 'naplech',
    name: 'Naplech',
    genre: 'Country / Rock',
    description: 'Kapela Naplech'
  }, // Zatím hardcodováno pro ukázku
  setActiveBand: (band) => set({ activeBand: band }),

  activeRoleView: 'admin', // Výchozí pohled je Kapelník (Admin)
  setActiveRoleView: (role) => set({ activeRoleView: role }),

  manageBandTab: 'band',
  setManageBandTab: (tab) => set({ manageBandTab: tab }),

  eventsTab: 'akce',
  setEventsTab: (tab) => set({ eventsTab: tab }),

  repertoireTab: 'nase_pisne',
  setRepertoireTab: (tab) => set({ repertoireTab: tab }),

  treasuryTab: 'overview',
  setTreasuryTab: (tab) => set({ treasuryTab: tab }),

  showTunerModal: false,
  setShowTunerModal: (show) => set({ showTunerModal: show }),
}));
