const fs = require('fs');

// 1. Zavedeme chytřejší fetchSongTextFromStorage, aby pro Zpěvník+ hledal i ve staré složce "Zpevnik_plus" pro ty staré tisíce souborů
let fbFile = 'src/services/firebaseService.ts';
let fbCode = fs.readFileSync(fbFile, 'utf8');

if (!fbCode.includes('pathLegacyPlus')) {
  fbCode = fbCode.replace(
    /const pathPlus = \`\$\{BANDS_COLLECTION\}\/Zpevnik_plus_kapela\/\$\{storageFilename\}\`;/,
    "const pathPlus = `${BANDS_COLLECTION}/Zpevnik_plus_kapela/${storageFilename}`;\n      const pathLegacyPlus = `Zpevnik_plus/${storageFilename}`;"
  );

  const fallbackPlus = `// Zkusit starou legacy složku s 5000 soubory (Zpevnik_plus)
      try {
        const legacyRef = ref(storage, pathLegacyPlus);
        const downloadUrl = await getDownloadURL(legacyRef);
        if (downloadUrl) {
          const resp = await fetch(downloadUrl);
          if (resp.ok) {
            const text = await resp.text();
            if (text && text.trim().length > 0) {
              return { text: fixCzechDiacritics(text), isOffline: false };
            }
          }
        }
      } catch (legacyErr) {}`;

  fbCode = fbCode.replace(
    /\/\/ Zkustit složku konkrétní kapely/,
    `${fallbackPlus}\n\n      // Zkustit složku konkrétní kapely`
  );
}

// 2. Přidáme Cloud-to-Cloud sync funkci, která propíše starou Storage do Firestore
const cloudSyncFn = `
// --- CLOUD-TO-CLOUD SYNC (PŘENOS TISÍCŮ SOUBORŮ DO DATABÁZE BEZ STANOVÁNÍ DO MOBILU) ---
export const syncStorageToFirestoreBatch = async (
  onProgress?: (msg: string) => void
): Promise<void> => {
  try {
    if (onProgress) onProgress('Hledám soubory ve Storage (Zpevnik_plus)...');

    // Nejprve získáme seznam už uložených písní ve Firestore, abychom nevytvářeli duplikáty
    const colRef = collection(db, 'Zpevnik_plus_kapela');
    const existingSnap = await getDocs(colRef);
    const existingFileNames = new Set(existingSnap.docs.map(d => (d.data() as Song).fileName));

    let folderRef = ref(storage, 'Zpevnik_plus');
    let pageToken: string | undefined = undefined;
    let totalProcessed = 0;
    let totalAdded = 0;

    // Musíme importovat writeBatch
    const { writeBatch } = require('firebase/firestore');

    do {
      // Firebase Storage API list s limitovanými výsledky
      const res: any = await list(folderRef, { maxResults: 100, pageToken });
      pageToken = res.nextPageToken;

      if (res.items && res.items.length > 0) {
        const batch = writeBatch(db);
        let batchCount = 0;

        for (const itemRef of res.items) {
          totalProcessed++;
          const rawName = itemRef.name;

          if (existingFileNames.has(rawName)) continue;
          if (rawName.startsWith('.')) continue; // skryté soubory ignorujeme

          let title = rawName.replace(/\\.(chordpro|pro|txt|chopro)$/i, '');
          title = capitalizeFirstLetter(fixCzechDiacritics(title));

          const docRef = doc(colRef);
          batch.set(docRef, {
            id: docRef.id,
            bandId: 'global_zpevnik_plus',
            title,
            artist: '',
            lyrics: '', // Přečte se dynamicky po otevření, abychom ušetřili místo
            fileName: rawName,
            fileUri: '',
            fileSource: 'gdrive',
            isLive: true,
            createdAt: Date.now(),
          });

          existingFileNames.add(rawName);
          batchCount++;
          totalAdded++;
        }

        if (batchCount > 0) {
          await batch.commit();
        }

        if (onProgress) onProgress(\`Zpracovávám: \${totalProcessed} skladeb... (Přidáno: \${totalAdded})\`);
      }
    } while (pageToken);

    if (onProgress) onProgress(\`Hotovo! Nově přidáno do databáze: \${totalAdded} skladeb.\`);
  } catch (e: any) {
    console.error('Chyba při cloud synchronizaci:', e);
    if (onProgress) onProgress(\`Chyba: \${e.message}\`);
  }
};
`;

if (!fbCode.includes('syncStorageToFirestoreBatch')) {
  fbCode += `\n${cloudSyncFn}\n`;
  fs.writeFileSync(fbFile, fbCode);
  console.log('Added syncStorageToFirestoreBatch to firebaseService.ts!');
} else {
  fs.writeFileSync(fbFile, fbCode);
}


// 3. Updatneme repertoire.tsx - Přidáme speciální tlačítko Blesk "Sync 5000"
let repFile = 'src/app/(tabs)/repertoire.tsx';
let repCode = fs.readFileSync(repFile, 'utf8');

if (!repCode.includes('syncStorageToFirestoreBatch')) {
  repCode = repCode.replace(
    /uploadSongPlusFileToStorage,/g,
    "uploadSongPlusFileToStorage, syncStorageToFirestoreBatch,"
  );
}

const syncBtn = `
                  {/* BLESKOVÝ CLOUD IMPORT 5000+ SOUBORŮ ZE STARÉ SLOŽKY */}
                  {activeRoleView !== 'fan' && repertoireTab === 'zpevnik_plus' && (
                    <Pressable
                      style={[styles.circleAddBtn, { backgroundColor: '#2196f3', paddingHorizontal: 12, width: 'auto', marginRight: 8 }]}
                      onPress={async () => {
                        setIsImportingBatch(true);
                        setInitialSyncMessage('Připojuji se k Firebase Storage...');
                        try {
                          await syncStorageToFirestoreBatch((msg) => {
                            setInitialSyncMessage(msg);
                          });

                          // Po 2 vteřinách modal zavřeme a obnovíme
                          setTimeout(() => {
                            setIsImportingBatch(false);
                            setInitialSyncMessage(null);
                            loadSongsPlus();
                          }, 2500);
                        } catch (e) {
                          setIsImportingBatch(false);
                          setInitialSyncMessage(null);
                          console.error("Sync zrušen:", e);
                        }
                      }}
                    >
                      <SymbolView name={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }} size={16} tintColor="#fff" />
                      <ThemedText type="smallBold" style={{ color: '#fff', marginLeft: 6 }}>5000+ Sync</ThemedText>
                    </Pressable>
                  )}
`;

if (!repCode.includes('5000+ Sync')) {
  repCode = repCode.replace(
    /\{activeRoleView !== 'fan' && repertoireTab === 'zpevnik_plus' && \(\s*<Pressable/g,
    `${syncBtn}\n                  {activeRoleView !== 'fan' && repertoireTab === 'zpevnik_plus' && (\n                    <Pressable`
  );
  fs.writeFileSync(repFile, repCode);
  console.log('Added 5000+ Sync button to repertoire.tsx!');
}
