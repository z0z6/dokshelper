# Asystent IPET

Aplikacja dla zespołów nauczycieli i specjalistów w SOSW (Windows, Linux, Android). Z agentem AI w tle automatyzuje tworzenie dokumentacji ucznia z orzeczeniem o potrzebie kształcenia specjalnego. Obsługuje niepełnosprawność intelektualną w stopniu lekkim, umiarkowanym i znacznym, autyzm, zespół Aspergera, zespół Downa i niepełnosprawności sprzężone.

1. **Dodajesz skan, zdjęcie lub PDF orzeczenia** z poradni psychologiczno-pedagogicznej. Na Androidzie możesz też zrobić zdjęcie aparatem.
2. **Aplikacja odczytuje je lokalnie (OCR, język polski).** Rozpoznaje dane ucznia (imię, nazwisko, PESEL z kontrolą sumy, datę urodzenia, rodziców, adres, szkołę, klasę, numer i datę orzeczenia, poradnię, okres), rodzaj niepełnosprawności i etap edukacyjny.
3. **Proponuje wszystkie dokumenty, które wynikają z orzeczenia:**
   - WOPFU i IPET,
   - szkolną ocenę funkcjonalną w 9 obszarach ICF,
   - oceny funkcjonalne pedagoga, psychologa, logopedy i fizjoterapeuty oraz profil sensoryczny,
   - programy zajęć: rewalidacyjnych, rozwijających umiejętności społeczne i komunikacyjne (KES) oraz AAC,
   - wskazówki dla rodziców, ocenę efektywności, zawiadomienie rodziców i protokół zespołu.
4. **Agent AI w tle** analizuje orzeczenie i wyszukuje w internecie aktualną wiedzę specjalistyczną (przepisy, podstawy programowe, metody). Potem opracowuje każdy dokument indywidualnie. Zanim agent skończy (albo gdy konto AI nie jest jeszcze połączone), w aplikacji są już wersje wzorcowe z wbudowanej bazy wiedzy.
5. **Dane osobowe są wstawiane lokalnie.** Dokumenty edytujesz w aplikacji i eksportujesz do Word (.docx).

> Dokumenty przygotowane przez AI są **propozycją do weryfikacji** przez zespół. Zespół uzupełnia je własnymi obserwacjami i zatwierdza na posiedzeniu.

## Ochrona danych uczniów

| Co | Gdzie |
|---|---|
| Skany i zdjęcia orzeczeń | tylko na urządzeniu; OCR (Tesseract + pdf.js) działa lokalnie, obrazy **nigdy** nie są wysyłane |
| Dane osobowe ucznia, rodziców, zespołu | tylko na urządzeniu (folder danych aplikacji) |
| Treść wysyłana do AI | opis funkcjonowania po **pseudonimizacji**: imiona (z odmianą i zdrobnieniami), nazwiska, PESEL, daty, adresy, telefony, e-maile, numery orzeczeń, poradnie, szkoły i nazwiska specjalistów są zastąpione znacznikami `{{IMIE}}`, `{{UCZEN}}` … |
| Wyszukiwanie w internecie | tylko wiedza ogólna (rodzaj niepełnosprawności, etap edukacyjny), bez danych ucznia |

- **Strażnik prywatności.** Każde zapytanie do AI (w Electronie w procesie głównym) jest sprawdzane pod kątem danych **wszystkich** uczniów zapisanych w aplikacji. Jeśli strażnik coś wykryje, wysyłka zostaje zablokowana.
- **Okno aplikacji (Electron) nie ma dostępu do internetu.** Sieć jest zablokowana na poziomie sesji, a połączenia z AI wykonuje wyłącznie proces główny.
- **Programy AI (Codex CLI, Antigravity CLI, Claude Code) działają w pustym katalogu tymczasowym, bez narzędzi do plików i poleceń.** Mają dostęp najwyżej do wyszukiwania w sieci (Codex: tryb tylko do odczytu i wyłączona powłoka; Antigravity: piaskownica, brak dostępu poza pusty katalog; Claude Code: tylko WebSearch/WebFetch).
- **Przed pierwszym uruchomieniem agenta widzisz dokładną treść**, która może trafić do AI, i możesz ją edytować.
- **Zakładka „Prywatność” zawiera dziennik wysyłek** z podglądem każdej wysłanej treści oraz tester strażnika.
- **Na Androidzie kopia zapasowa w chmurze Google jest wyłączona** (`allowBackup=false`).

Zalecenie: trzymaj folder danych na zaszyfrowanym dysku (BitLocker, LUKS). Na telefonie używaj blokady ekranu.

## Połączenie z AI

W **Ustawieniach → AI** są trzy konta, jedno pod drugim. Domyślnie aplikacja korzysta z **darmowych** kont:

| Konto | Program (oficjalny) | Plan |
|---|---|---|
| **ChatGPT** (OpenAI) – domyślne | Codex CLI | wystarczy darmowe konto ChatGPT |
| **Google Gemini** | Antigravity CLI (następca Gemini CLI) | wystarczy darmowe konto Google (Gmail) |
| **Claude** (Anthropic) | Claude Code | wymaga planu Pro lub Max |

Przycisk **„Połącz”** daje dwie drogi:
- **„Zrób to za mnie”** – po zaznaczeniu zgody aplikacja instaluje oficjalny program producenta (do folderu użytkownika, bez uprawnień administratora), otwiera stronę logowania w przeglądarce, czeka na zalogowanie i sprawdza połączenie. Hasło wpisujesz wyłącznie na stronie producenta. ChatGPT można też połączyć kodem (logowanie na innym urządzeniu), a Gemini loguje się w małym okienku terminala, które aplikacja otwiera sama.
- **„Poprowadź mnie krok po kroku”** – instrukcja z poleceniami do skopiowania i przyciskiem „Sprawdź połączenie”.

Można połączyć kilka kont. Darmowe plany mają limity dzienne lub tygodniowe – gdy limit się wyczerpie, agent sam przełącza się na kolejne połączone konto (opcja „Gdy skończy się limit…”).

W „Ustawieniach zaawansowanych” wybierzesz model dla każdego konta, wskażesz program ręcznie albo użyjesz **klucza API Claude** z [platform.claude.com](https://platform.claude.com/settings/keys) (rozliczanego za zużycie). Klucz API to jedyna opcja na Androidzie.

Na darmowych kontach dostawcy mogą wykorzystywać przesłane treści do ulepszania modeli. Dlatego do AI trafia wyłącznie tekst bez danych osobowych; okno zgody zawiera link do ustawień prywatności konta.

## Zamykanie aplikacji

Przycisk zamknięcia okna **kończy pracę aplikacji** (razem z uruchomionymi programami AI). Dokumenty przerwane w trakcie opracowywania agent dokończy przy następnym uruchomieniu. Jeśli wolisz, by agent pracował po zamknięciu okna, włącz **Ustawienia → Agent → „Działaj w tle po zamknięciu okna”** – wtedy aplikację zamyka polecenie „Zakończ” w menu ikony w zasobniku.

## Pobieranie

GitHub Actions buduje przy każdym pushu na `main`. Pliki są w zakładce **Actions → najnowszy przebieg → Artifacts**:
- `Asystent-IPET-linux-AppImage`: nadaj prawo wykonywania (`chmod +x`) i uruchom,
- `Asystent-IPET-windows-instalator`: instalator `.exe` (instalacja dla bieżącego użytkownika, bez uprawnień administratora),
- `Asystent-IPET-windows-Microsoft-Store`: pakiet MSIX do wysłania w Microsoft Store (patrz niżej),
- `Asystent-IPET-android-APK`: zainstaluj na telefonie lub tablecie (zezwól na instalację z nieznanych źródeł).

Tag `v*` (np. `git tag v1.0.0 && git push --tags`) tworzy Release ze wszystkimi plikami.

### Windows 11: dlaczego system blokuje aplikację i jak to naprawić

Najnowsze wersje Windows 11 mają **Smart App Control** i **SmartScreen**. Blokują one programy, które **nie mają podpisu cyfrowego** od zaufanego wydawcy – niezależnie od tego, czy są to pliki `.exe` przenośne, czy instalatory. Kodu aplikacji nie da się zmienić tak, by to obejść; potrzebny jest podpis. Są dwie drogi:

1. **Microsoft Store (zalecane, bezpłatne).** Microsoft sam podpisuje pakiety MSIX ze Sklepu, hostuje je i aktualizuje – Windows traktuje taką aplikację jako zaufaną, a szkoły mogą ją instalować tak jak każdą inną ze Sklepu.
   1. Załóż bezpłatne konto dewelopera indywidualnego: [storedeveloper.microsoft.com](https://storedeveloper.microsoft.com) (weryfikacja dowodem tożsamości).
   2. W [Partner Center](https://partner.microsoft.com/dashboard/apps-and-games/overview) wybierz **Nowy produkt → Aplikacja MSIX lub PWA** i zarezerwuj nazwę „Asystent IPET”.
   3. W **Zarządzanie produktem → Tożsamość produktu** odczytaj `Package/Identity/Name`, `Package/Identity/Publisher` i `Package/Properties/PublisherDisplayName`.
   4. W repozytorium: **Settings → Secrets and variables → Actions → Variables** dodaj zmienne `APPX_IDENTITY_NAME`, `APPX_PUBLISHER` (np. `CN=1A2B3C4D-…`) i `APPX_PUBLISHER_DISPLAY_NAME`.
   5. Po kolejnym buildzie pobierz artefakt `Asystent-IPET-windows-Microsoft-Store` i wyślij plik `.appx` w zgłoszeniu w Partner Center (kategoria: Edukacja, wiek: dorośli/nauczyciele). W „Uwagach dla certyfikacji” warto napisać, że aplikacja – na wyraźne żądanie i za zgodą użytkownika – instaluje oficjalne programy OpenAI/Google/Anthropic do logowania do konta AI.
2. **Podpis certyfikatem (instalator `.exe`).** Usługa [Azure Artifact Signing](https://azure.microsoft.com/products/artifact-signing) (ok. 10 USD/mies.) daje podpis honorowany przez Smart App Control. Obecnie jest dostępna dla **organizacji** z UE (np. szkoły lub organu prowadzącego) – osoby prywatne spoza USA i Kanady nie mogą jej założyć. Po utworzeniu konta podpisywania dodaj sekrety `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_SIGNING_ENDPOINT` (np. `https://weu.codesigning.azure.net`), `AZURE_SIGNING_ACCOUNT`, `AZURE_SIGNING_PROFILE` i `AZURE_SIGNING_PUBLISHER` – CI zacznie podpisywać instalator automatycznie.

Dopóki aplikacja nie jest podpisana: na komputerze z wyłączonym Smart App Control niepodpisany instalator da się uruchomić przez **„Więcej informacji → Uruchom mimo to”**. Gdy Smart App Control jest włączony, Windows w ogóle nie pozwala uruchomić niepodpisanej aplikacji. Od kwietniowej aktualizacji Windows 11 (2026) da się go wyłączyć i ponownie włączyć w **Zabezpieczenia Windows → Kontrola aplikacji i przeglądarki**, ale wyłączanie ochrony na szkolnych komputerach nie jest dobrym rozwiązaniem – dlatego zalecamy Microsoft Store.

Przenosisz dane z dawnej wersji przenośnej? Skopiuj zawartość folderu „Asystent IPET - dane” (obok starego pliku `.exe`) do folderu pokazanego w **Ustawienia → Wygląd i dane → Folder danych**, gdy aplikacja jest zamknięta.

### Android: stały klucz podpisu (ważne przy aktualizacjach)

Bez sekretów powstaje APK testowy podpisany kluczem debug. Ten klucz jest inny w każdym buildzie, więc aktualizacja wymaga odinstalowania aplikacji, **a to usuwa dane**. Żeby aktualizacje zachowywały dane, utwórz raz własny klucz:

```bash
keytool -genkeypair -v -keystore asystent-ipet.jks -alias asystentipet -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 asystent-ipet.jks   # wynik wklej jako sekret ANDROID_KEYSTORE_BASE64
```

Następnie w repozytorium otwórz **Settings → Secrets and variables → Actions** i dodaj sekrety: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (np. `asystentipet`) i `ANDROID_KEY_PASSWORD`. Plik `.jks` przechowuj bezpiecznie.

## Podstawy prawne uwzględnione w bazie wiedzy (stan: listopad 2026)

- Rozporządzenie MEN z 9 sierpnia 2017 r. w sprawie warunków organizowania kształcenia … (IPET, WOPFU) oraz rozporządzenie w sprawie pomocy psychologiczno-pedagogicznej.
- Nowe przepisy o orzeczeniach poradni (od 13 kwietnia 2026 r.).
- Podstawa programowa dla SP (Dz.U. 2026 poz. 378), w tym dla uczniów z NI w stopniu umiarkowanym lub znacznym. Od 1.09.2026 obowiązuje 6 zajęć edukacyjnych: porozumiewanie się, edukacja środowiskowa, edukacja społeczna, edukacja osobista i zdrowotna, edukacja artystyczna, wychowanie fizyczne. Planowanie opiera się na 9 obszarach ICF.
- Podstawa programowa szkoły specjalnej przysposabiającej do pracy (Dz.U. 2026 poz. 1012).

Agent przy każdym uczniu sprawdza w internecie, czy przepisy się nie zmieniły.

## Rozwój

```bash
npm install          # instaluje zależności i kopiuje biblioteki OCR/PDF/DOCX do src/renderer/vendor
npm start            # uruchomienie (Electron)
npm test             # testy logiki: parser orzeczeń, PESEL, pseudonimizacja, strażnik, katalog dokumentów
npm run dist:linux   # AppImage
npm run dist:win         # instalator .exe (NSIS, dla bieżącego użytkownika)
npm run dist:win:store   # pakiet MSIX dla Microsoft Store
npx cap add android && python3 scripts/android-setup.py && npx cap sync android   # projekt Android
```

Struktura:
- `src/main/`: Electron (okno, protokół `app://`, blokada sieci, strażnik):
  - `ai/providers.js`: ChatGPT (Codex CLI), Gemini (Antigravity CLI), Claude (Claude Code), klucz API; przełączanie przy limicie,
  - `ai/cli-tools.js`: wyszukiwanie programów, uruchamianie, okno terminala do logowania,
  - `accounts.js`: instalacja, logowanie, stan i wylogowanie kont,
- `src/renderer/lib/`: logika wspólna dla wszystkich platform:
  - `orzeczenie.js`: parser orzeczeń,
  - `privacy.js`: pseudonimizacja i strażnik,
  - `knowledge.js`: baza wiedzy,
  - `catalog.js`: dokumenty i wersje wzorcowe,
  - `prompts.js`: zadania AI,
- `src/renderer/`: interfejs:
  - `app.js`: widoki,
  - `agent.js`: agent w tle,
  - `ocr.js`: odczyt orzeczeń,
  - `docx-export.js`: eksport do Word,
  - `platform-android.js`: Capacitor.
