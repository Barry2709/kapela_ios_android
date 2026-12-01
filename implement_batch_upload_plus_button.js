const fs = require('fs');

let file = 'src/app/(tabs)/repertoire.tsx';
let c = fs.readFileSync(file, 'utf8');

const oldBatchUploadLogic = `setIsImportingBatch(true);
                            setImportProgress({ current: 0, total: result.assets.length });

                            let currentIdx = 0;
                            for (const asset of result.assets) {
                              currentIdx++;
                              setImportProgress({ current: currentIdx, total: result.assets.length });

                              const autoTitle = asset.name.replace(/\\.[^/.]+\$/, '');
                              const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '_');

                              try {
                                const textContent = await FileSystem.readAsStringAsync(asset.uri);
                                await uploadSongPlusFileToStorage(safeName, textContent, false);

                                await addSongPlus({
                                  bandId: activeBand?.id || 'global_zpevnik_plus',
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
                            setIsImportingBatch(false);
                            loadSongsPlus();`;

const newBatchUploadLogic = `setIsImportingBatch(true);
                            setImportProgress({ current: 0, total: result.assets.length });

                            // Definování velikosti dávky (kolik souborů nahrávat paralelně, než si proces oddechne)
                            const BATCH_SIZE = 15;
                            const totalFiles = result.assets.length;

                            for (let i = 0; i < totalFiles; i += BATCH_SIZE) {
                              // Vyřízneme aktuální dávku 15 souborů
                              const chunk = result.assets.slice(i, i + BATCH_SIZE);

                              // Všechny v dávce zkusíme nahrát paralelně pro maximální rychlost
                              await Promise.all(
                                chunk.map(async (asset) => {
                                  const autoTitle = asset.name.replace(/\\.[^/.]+\$/, '');
                                  const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '_');

                                  try {
                                    // Přečtení přímo z paměti telefonu a upload přes nativní string na Firebase
                                    const textContent = await FileSystem.readAsStringAsync(asset.uri);

                                    await uploadSongPlusTextToStorage(
                                      capitalizeFirstLetter(fixCzechDiacritics(autoTitle)),
                                      textContent,
                                      safeName
                                    );

                                    // Uložení čisté reference do Firestore
                                    await addSongPlus({
                                      bandId: activeBand?.id || 'global_zpevnik_plus',
                                      title: capitalizeFirstLetter(fixCzechDiacritics(autoTitle)),
                                      artist: '',
                                      lyrics: '', // Tahá se dynamicky pro šetření DB
                                      fileUri: '',
                                      fileName: safeName,
                                      fileSource: 'local',
                                      isLive: true,
                                    });
                                  } catch(err) {
                                    console.log(\`Chyba u hromadného uploadu souboru \${safeName}:\`, err);
                                    // Tichý pád – nezhroutí se zbytek
                                  }
                                })
                              );

                              // Po úspěšném dokončení dávky posuneme ukazatel pro uživatele
                              setImportProgress({ current: Math.min(i + BATCH_SIZE, totalFiles), total: totalFiles });
                            }

                            setIsImportingBatch(false);
                            loadSongsPlus();`;

c = c.replace(oldBatchUploadLogic, newBatchUploadLogic);

// Add missing function to imports if needed
if (!c.includes('uploadSongPlusTextToStorage')) {
  c = c.replace(
    /uploadSongPlusFileToStorage/g,
    "uploadSongPlusFileToStorage, uploadSongPlusTextToStorage"
  );
}

fs.writeFileSync(file, c);
console.log('Successfully updated repertoire.tsx with chunk-based concurrent batch uploading!');
