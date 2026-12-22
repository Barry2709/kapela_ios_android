# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Závazná pravidla projektu a předvolby uživatele

1. **Jazyk komunikace (VŽDY ČESKY):**
   - Veškerá komunikace s uživatelem — odpovědi, návrhy, shrnutí i vnitřní uvažování — musí být vždy v češtině.

2. **Pravidlo „Návrh ➔ Schválení ➔ Realizace“:**
   - Před jakoukoliv úpravou kódu vždy nejprve předlož stručný a jasný návrh řešení a počkej na výslovné odsouhlasení uživatele (*„ok“*, *„ano“*, *„realizuj“*).

3. **100% Internacionalizace (7 jazyků):**
   - Žádný nový UI text nesmí být zapsán natvrdo česky v komponentách. Všechny nové texty musí být ihned doplněny do `src/utils/i18n.ts` pro všech 7 jazyků (`cs`, `sk`, `en`, `de`, `pl`, `es`, `fr`).

4. **Povinná EAS aktualizace po každé úpravě (NATVRDO):**
   - Po každé schválené a dokončené úpravě kódu **musíš vždy provést EAS OTA aktualizaci** na produkční větev (`production`), s proměnnou `EAS_SKIP_AUTO_FINGERPRINT=1`:
     - PowerShell: `$env:EAS_SKIP_AUTO_FINGERPRINT='1'; eas.cmd update --branch production --environment production --non-interactive --message "<stručný popis změny>"`
     - CMD / npm: `npm run update:prod`
   - Aktualizaci spouštěj neblokujícím způsobem (nebo s jasným hlášením po dokončení) a zkontroluj, že proběhla úspěšně.

5. **Automatická synchronizace na GitHub:**
   - Po každé schválené úpravě proveď `git add .`, `git commit -m "<popis>"` a `git push origin master`.

6. **Nedotknutelnost fungujícího kódu a okamžitá odezva UI:**
   - Nerozbíjet existující fungující komponenty ani struktury ve Firebase Firestore; u interaktivních akcí zachovat okamžitou odezvu UI (Optimistic Updates).
