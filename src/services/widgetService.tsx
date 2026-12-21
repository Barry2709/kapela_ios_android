import React from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const updateAppWidget = async (concert: {
  bandName?: string;
  title?: string;
  date?: string;
  startTime?: string;
  location?: string;
} | null) => {
  try {
    if (!concert) {
      await AsyncStorage.removeItem('widgetConcertData');
      return;
    }

    const data = {
      bandName: concert.bandName || 'Kapela',
      concertTitle: concert.title || 'Nadcházející koncert',
      dateStr: concert.date || '',
      timeStr: concert.startTime || '',
      locationStr: concert.location || '',
    };

    await AsyncStorage.setItem('widgetConcertData', JSON.stringify(data));
  } catch (e) {
    console.error("Chyba při ukládání dat widgetu:", e);
  }
};
