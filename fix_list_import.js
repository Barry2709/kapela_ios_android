const fs = require('fs');

// Fix firebaseService.ts import for 'list'
let fbFile = 'src/services/firebaseService.ts';
let fbCode = fs.readFileSync(fbFile, 'utf8');

if (!fbCode.includes(' list } from \'firebase/storage\'')) {
  fbCode = fbCode.replace(
    /import \{ ref, uploadBytes, uploadString, getDownloadURL, listAll, deleteObject \} from 'firebase\/storage';/,
    "import { ref, uploadBytes, uploadString, getDownloadURL, listAll, deleteObject, list } from 'firebase/storage';"
  );
  fs.writeFileSync(fbFile, fbCode);
  console.log('Added list import to firebaseService.ts');
}

// Fix repertoire.tsx import for 'syncStorageToFirestoreBatch'
let repFile = 'src/app/(tabs)/repertoire.tsx';
let repCode = fs.readFileSync(repFile, 'utf8');

if (!repCode.includes('import { uploadSongPlusFileToStorage, syncStorageToFirestoreBatch')) {
  repCode = repCode.replace(
    /import \{ uploadSongPlusFileToStorage, getSongs/,
    "import { uploadSongPlusFileToStorage, syncStorageToFirestoreBatch, getSongs"
  );

  // also replace any implicitly typed arguments
  repCode = repCode.replace(/await syncStorageToFirestoreBatch\(\(msg\) => \{/g, 'await syncStorageToFirestoreBatch((msg: string) => {');

  fs.writeFileSync(repFile, repCode);
  console.log('Added syncStorageToFirestoreBatch import to repertoire.tsx');
}
