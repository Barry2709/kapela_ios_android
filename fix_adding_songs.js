const fs = require('fs');

let file = 'src/app/(tabs)/repertoire.tsx';
let c = fs.readFileSync(file, 'utf8');

// 1. Odstraníme import chybějící funkce
c = c.replace(
  /, uploadSongPlusTextToStorage /g,
  " "
);

// 2. Odstraníme volání chybějící funkce při hromadném importu
const oldImportBlock = `if (repertoireTab === 'zpevnik_plus') {
            newSongId = await addSongPlus(activeBand.id, newSongData);
            if (item.lyrics) {
              uploadSongPlusTextToStorage(activeBand.id, item.title, item.lyrics, item.fileName)
                .then(res => updateSongPlus(activeBand.id, newSongId, { lyrics: res.storageUrl }))
                .catch(e => console.log(e));
            }
          } else {`;

const newImportBlock = `if (repertoireTab === 'zpevnik_plus') {
            newSongId = await addSongPlus(activeBand.id, newSongData);
          } else {`;

c = c.replace(oldImportBlock, newImportBlock);

fs.writeFileSync(file, c);
console.log('Removed dead Firebase Storage upload code from repertoire.tsx!');
