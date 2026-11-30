const fs = require('fs');

let file = 'src/app/(tabs)/repertoire.tsx';
let c = fs.readFileSync(file, 'utf8');

const searchTarget = `{/* Tlačítko Přidat novou píseň */}
                  {activeRoleView !== 'fan' && (
                    <Pressable
                      style={[styles.circleAddBtn, { backgroundColor: theme.text }]}
                      onPress={() => setShowSourcePickerModal(true)}
                    >
                      <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={18} tintColor={theme.background} />
                    </Pressable>
                  )}`;

const newButtons = `{/* ZELENÉ TLAČÍTKO PLUS PRO HROMADNÝ UPLOAD DO ZPEVNIK PLUS */}
                  {activeRoleView !== 'fan' && repertoireTab === 'zpevnik_plus' && (
                    <Pressable
                      style={[styles.circleAddBtn, { backgroundColor: '#4caf50', paddingHorizontal: 12, width: 'auto' }]}
                      onPress={async () => {
                        try {
                          const result = await DocumentPicker.getDocumentAsync({
                            type: '*/*',
                            copyToCacheDirectory: true,
                            multiple: true,
                          });

                          if (!result.canceled && result.assets && result.assets.length > 0) {
                            setIsLoadingSongs(true);
                            setInitialSyncMessage('Nahrávám soubory na Storage...');

                            for (const asset of result.assets) {
                              const autoTitle = asset.name.replace(/\\.[^/.]+\$/, '');
                              const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '_');

                              try {
                                const textContent = await FileSystem.readAsStringAsync(asset.uri);
                                await uploadSongPlusTextToStorage(autoTitle, textContent, safeName, false);

                                await addSongPlus({
                                  title: capitalizeFirstLetter(fixCzechDiacritics(autoTitle)),
                                  artist: '',
                                  lyrics: '',
                                  fileUri: '',
                                  fileName: safeName,
                                  fileSource: 'local',
                                  isLive: true,
                                });
                              } catch(err) {
                                console.log('Chyba u uploadu:', err);
                              }
                            }
                            loadSongsPlus();
                          }
                        } catch (e) {
                          console.error("Vybirani zruseno:", e);
                        }
                      }}
                    >
                      <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} tintColor="#fff" />
                      <ThemedText type="smallBold" style={{ color: '#fff', marginLeft: 6 }}>Plus</ThemedText>
                    </Pressable>
                  )}

                  {/* PŮVODNÍ TLAČÍTKO + PRO JEDNOTLIVÉ PŘIDÁNÍ */}
                  {activeRoleView !== 'fan' && (
                    <Pressable
                      style={[styles.circleAddBtn, { backgroundColor: theme.text }]}
                      onPress={() => setShowSourcePickerModal(true)}
                    >
                      <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={18} tintColor={theme.background} />
                    </Pressable>
                  )}`;

if (c.includes(searchTarget)) {
  c = c.replace(searchTarget, newButtons);
  fs.writeFileSync(file, c);
  console.log('HOTOOVO: Zelené tlačítko Plus bylo NAPEWNO úspěšně vloženo do repertoire.tsx!');
} else {
  console.log('CHYBA: Nenašel jsem přesný řádek na nahrazení!');
}
