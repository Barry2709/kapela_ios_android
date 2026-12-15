import React, { useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { View, StyleSheet, TextInput, ScrollView, Pressable, Alert, Platform } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ThemedText } from './themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/utils/i18n';
import { useAppStore } from '@/store/useAppStore';
import { Inquiry } from '@/types';

const EVENT_TYPES = [
  'Festival',
  'Zábava',
  'Country bál',
  'Městská akce',
  'Soukromá',
  'Jiné',
];

interface Props {
  existingEvents?: Array<{ date: string; title: string }>;
  followedBands?: any[];
  onSave: (inquiry: Omit<Inquiry, 'id'>) => void;
  onCancel: () => void;
}

export function AddInquiryForm({ existingEvents = [], followedBands = [], onSave, onCancel }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { currentUser } = useAppStore();

  const [selectedBandId, setSelectedBandId] = useState<string>(
    (followedBands && followedBands.length > 0 ? followedBands[0].id : '') || ''
  );
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState('Festival');
  const [location, setLocation] = useState('');

  // Datum a časy
  const [dateObj, setDateObj] = useState(new Date());
  const [startTimeObj, setStartTimeObj] = useState(() => {
    const d = new Date();
    d.setHours(18, 0, 0, 0);
    return d;
  });
  const [endTimeObj, setEndTimeObj] = useState(() => {
    const d = new Date();
    d.setHours(22, 0, 0, 0);
    return d;
  });

  const [activePicker, setActivePicker] = useState<'date' | 'startTime' | 'endTime' | null>(null);

  // Kontakty - e-mail se automaticky doplní z přihlášeného účtu
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [offeredPrice, setOfferedPrice] = useState('');
  const [notes, setNotes] = useState('');

  // Formátování data a času
  const formatDateDDMMYYYY = (d: Date) => {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  const formatTime = (d: Date) => {
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  const getPickerDate = (): Date => {
    switch (activePicker) {
      case 'date':
        return dateObj;
      case 'startTime':
        return startTimeObj;
      case 'endTime':
        return endTimeObj;
      default:
        return new Date();
    }
  };

  const getPickerMode = (): 'date' | 'time' => {
    return activePicker === 'date' ? 'date' : 'time';
  };

  const handlePickerChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setActivePicker(null);
    }
    if (selectedDate) {
      switch (activePicker) {
        case 'date':
          setDateObj(selectedDate);
          break;
        case 'startTime':
          setStartTimeObj(selectedDate);
          break;
        case 'endTime':
          setEndTimeObj(selectedDate);
          break;
      }
    }
  };

  // Kontrola konfliktu na vybrané datum
  const formattedSelectedDate = formatDateDDMMYYYY(dateObj);
  const conflictingEvent = existingEvents.find(e => {
    if (!e.date) return false;
    let d = e.date;
    if (d.includes('-')) {
      const parts = d.split('-');
      if (parts.length === 3) d = `${parts[2].padStart(2, '0')}.${parts[1].padStart(2, '0')}.${parts[0]}`;
    }
    return d === formattedSelectedDate;
  });

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert(t('home.attendance.errorTitle'), t('form.inquiry.errorTitle'));
      return;
    }
    if (!location.trim()) {
      Alert.alert(t('home.attendance.errorTitle'), t('form.inquiry.errorLocation'));
      return;
    }
    if (!phone.trim() && !email.trim()) {
      Alert.alert(t('home.attendance.errorTitle'), t('form.inquiry.errorContacts'));
      return;
    }

    onSave({
      bandId: selectedBandId || '',
      title: title.trim(),
      eventType,
      location: location.trim(),
      date: formattedSelectedDate,
      startTime: formatTime(startTimeObj),
      endTime: formatTime(endTimeObj),
      phone: phone.trim(),
      email: email.trim(),
      offeredPrice: offeredPrice.trim(),
      notes: notes.trim(),
      createdByUid: currentUser?.uid,
      status: 'pending',
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ThemedText type="subtitle" style={styles.title}>{t('form.inquiry.title')}</ThemedText>

      {/* Výběr cílové kapely pro poptávku */}
      {followedBands && followedBands.length > 0 && (
        <View style={{ marginBottom: Spacing.two }}>
          <ThemedText type="smallBold">Vyberte kapelu, které posíláte poptávku:</ThemedText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.one }}>
            {followedBands.map(b => {
              const isSel = selectedBandId === b.id;
              return (
                <Pressable
                  key={b.id}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isSel ? '#2196f3' : 'rgba(200,200,200,0.18)',
                      borderColor: isSel ? '#2196f3' : 'rgba(200,200,200,0.3)',
                    }
                  ]}
                  onPress={() => setSelectedBandId(b.id)}
                >
                  <ThemedText
                    type="smallBold"
                    style={{ color: isSel ? '#fff' : theme.text, fontSize: 12 }}
                  >
                    {isSel ? `✓ ${b.name}` : b.name}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}


      {/* Název akce (povinné) */}
      <ThemedText type="smallBold">{t('form.inquiry.name')}</ThemedText>
      <TextInput
        style={[styles.input, { color: theme.text, backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
        value={title}
        onChangeText={setTitle}
        placeholder={t('form.inquiry.namePlaceholder')}
        placeholderTextColor={theme.textSecondary}
      />

      {/* Druh akce (štítky) */}
      <ThemedText type="smallBold" style={{ marginTop: Spacing.two }}>{t('form.inquiry.eventType')}</ThemedText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.one, marginBottom: Spacing.two }}>
        {EVENT_TYPES.map(type => {
          const isSelected = eventType === type;

          return (
            <Pressable
              key={type}
              style={[
                styles.chip,
                {
                  backgroundColor: isSelected ? '#4caf50' : 'rgba(200,200,200,0.18)',
                  borderColor: isSelected ? '#4caf50' : 'rgba(200,200,200,0.3)',
                }
              ]}
              onPress={() => setEventType(type)}
            >
              <ThemedText
                type="smallBold"
                style={{ color: isSelected ? '#fff' : theme.text, fontSize: 12 }}
              >
                {isSelected ? `✓ ${type}` : type}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {/* Místo konání (povinné) */}
      <ThemedText type="smallBold" style={{ marginTop: Spacing.one }}>{t('form.inquiry.location')}</ThemedText>
      <TextInput
        style={[styles.input, { color: theme.text, backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
        value={location}
        onChangeText={setLocation}
        placeholder={t('form.inquiry.locationPlaceholder')}
        placeholderTextColor={theme.textSecondary}
      />

      {/* Datum (DatePicker - povinné) */}
      <ThemedText type="smallBold" style={{ marginTop: Spacing.two }}>{t('form.inquiry.dateLabel')}</ThemedText>
      <Pressable
        style={[styles.pickerButton, { backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
        onPress={() => setActivePicker('date')}
      >
        <SymbolView name={{ ios: 'calendar', android: 'event', web: 'event' }} size={18} tintColor={theme.textSecondary} />
        <ThemedText type="smallBold" style={{ marginLeft: 6 }}>
          {formattedSelectedDate}
        </ThemedText>
      </Pressable>

      {/* Čas od a Čas do (TimePicker - povinné) */}
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <ThemedText type="smallBold">{t('form.inquiry.timeFrom')}</ThemedText>
          <Pressable
            style={[styles.pickerButton, { backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
            onPress={() => setActivePicker('startTime')}
          >
            <SymbolView name={{ ios: 'clock', android: 'schedule', web: 'schedule' }} size={18} tintColor={theme.textSecondary} />
            <ThemedText type="smallBold" style={{ marginLeft: 6 }}>
              {formatTime(startTimeObj)}
            </ThemedText>
          </Pressable>
        </View>

        <View style={{ flex: 1 }}>
          <ThemedText type="smallBold">{t('form.inquiry.timeTo')}</ThemedText>
          <Pressable
            style={[styles.pickerButton, { backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
            onPress={() => setActivePicker('endTime')}
          >
            <SymbolView name={{ ios: 'clock', android: 'schedule', web: 'schedule' }} size={18} tintColor={theme.textSecondary} />
            <ThemedText type="smallBold" style={{ marginLeft: 6 }}>
              {formatTime(endTimeObj)}
            </ThemedText>
          </Pressable>
        </View>
      </View>

      {/* Kontakty: Telefon a E-mail (alespoň jeden povinný) */}
      <ThemedText type="smallBold" style={{ marginTop: Spacing.two }}>{t('form.inquiry.phone')}</ThemedText>
      <TextInput
        style={[styles.input, { color: theme.text, backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
        value={phone}
        onChangeText={setPhone}
        placeholder={t('form.inquiry.phonePlaceholder')}
        placeholderTextColor={theme.textSecondary}
        keyboardType="phone-pad"
      />

      <ThemedText type="smallBold">{t('form.inquiry.email')}</ThemedText>
      <TextInput
        style={[styles.input, { color: theme.text, backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
        value={email}
        onChangeText={setEmail}
        placeholder={t('form.inquiry.emailPlaceholder')}
        placeholderTextColor={theme.textSecondary}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      {/* Nabízená cena */}
      <ThemedText type="smallBold">{t('form.inquiry.price')}</ThemedText>
      <TextInput
        style={[styles.input, { color: theme.text, backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
        value={offeredPrice}
        onChangeText={setOfferedPrice}
        placeholder={t('form.inquiry.pricePlaceholder')}
        placeholderTextColor={theme.textSecondary}
      />

      {/* Poznámka */}
      <ThemedText type="smallBold">{t('form.inquiry.notes')}</ThemedText>
      <TextInput
        style={[styles.input, styles.multilineInput, { color: theme.text, backgroundColor: 'rgba(200,200,200,0.18)', borderColor: 'rgba(200,200,200,0.3)' }]}
        value={notes}
        onChangeText={setNotes}
        placeholder={t('form.inquiry.notesPlaceholder')}
        placeholderTextColor={theme.textSecondary}
        multiline
        numberOfLines={3}
      />

      {/* Upozornění na předcházející plánovanou akci v daný termín */}
      {conflictingEvent && (
        <View style={styles.warningBox}>
          <SymbolView name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }} size={20} tintColor="#d84315" />
          <ThemedText type="small" style={{ color: '#d84315', flex: 1, marginLeft: 8 }}>
            Na tento termín ({formattedSelectedDate}) již máme naplánovanou jinou akci ({conflictingEvent.title}). Zadejte poptávku a my se vám ozveme, zda je možné časově stíhat.
          </ThemedText>
        </View>
      )}

      {/* Zobrazení DateTimePickeru */}
      {activePicker && (
        <DateTimePicker
          value={getPickerDate()}
          mode={getPickerMode()}
          is24Hour={true}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handlePickerChange}
        />
      )}

      {/* IOS: tlačítko hotovo pro zavření pickeru */}
      {Platform.OS === 'ios' && activePicker && (
        <Pressable
          style={{ alignSelf: 'flex-end', padding: 8, marginTop: -8 }}
          onPress={() => setActivePicker(null)}
        >
          <ThemedText type="smallBold" style={{ color: '#2196f3' }}>Hotovo</ThemedText>
        </Pressable>
      )}

      {/* Akční tlačítka */}
      <View style={styles.buttons}>
        <Pressable style={[styles.button, { backgroundColor: '#e91e63' }]} onPress={onCancel}>
          <ThemedText type="smallBold" style={{ color: '#fff' }}>{t('home.misc.cancel')}</ThemedText>
        </Pressable>
        <Pressable style={[styles.button, { backgroundColor: '#4caf50' }]} onPress={handleSave}>
          <ThemedText type="smallBold" style={{ color: '#fff' }}>
            {t('form.inquiry.sendBtn')}
          </ThemedText>
        </Pressable>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.four, paddingBottom: Spacing.six * 2 },
  title: { marginBottom: Spacing.four, textAlign: 'center' },
  row: { flexDirection: 'row', gap: Spacing.three, marginTop: Spacing.two },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: Spacing.two,
    borderWidth: 1,
    marginTop: Spacing.one,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.three,
    marginTop: Spacing.one,
    marginBottom: Spacing.two,
    fontSize: 16,
  },
  multilineInput: { height: 70, textAlignVertical: 'top' },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    borderWidth: 1,
    borderColor: '#ffe0b2',
    borderRadius: Spacing.two,
    padding: Spacing.three,
    marginTop: Spacing.three,
    marginBottom: Spacing.two,
  },
  buttons: { flexDirection: 'row', gap: Spacing.three, marginTop: Spacing.four },
  button: {
    flex: 1,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
});