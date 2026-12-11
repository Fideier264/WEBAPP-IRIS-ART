/** German UI strings (default). */
const de = {
  // Shared
  'common.back': 'Zurück',
  'common.shop': 'Shop',
  'common.scan': 'Scan',
  'common.gallery': 'Galerie',
  'common.account': 'Konto',
  'common.login': 'Anmelden',
  'common.loading': '…',
  'common.errorGeneric': 'Etwas ist schiefgelaufen.',
  'common.selected': 'Gewählt',

  // Bottom bar / chrome
  'nav.gallery': 'Galerie',
  'nav.scan': 'Scan',
  'nav.shop': 'Shop',

  // Account
  'account.title': 'Konto',
  'account.signedIn': 'Angemeldet',
  'account.orders': 'Meine Bestellungen',
  'account.ordersHint': 'Status und digitales Motiv zum Speichern',
  'account.signOut': 'Abmelden',
  'account.deleteTitle': 'Konto löschen',
  'account.deleteBody':
    'Löscht dein Konto, gespeicherte Iris-Bilder und die zugehörige Analyse in IrisArt. Abgeschlossene Druckbestellungen können aus gesetzlichen Gründen bei Zahlungs- und Versandpartnern bleiben.',
  'account.deleteCta': 'Konto löschen',
  'account.deleteConfirmTitle': 'Endgültig löschen?',
  'account.deleteConfirmBody':
    'Das kann nicht rückgängig gemacht werden. Galerie, Login und gespeicherte Analysen werden entfernt.',
  'account.deleteConfirmCta': 'Ja, Konto endgültig löschen',
  'account.deleteCancel': 'Abbrechen',
  'account.deleteBusy': 'Konto wird gelöscht…',
  'account.deletedInfo': 'Konto gelöscht.',
  'account.deleteFailed': 'Löschen fehlgeschlagen',
  'account.saveGalleryTitle': 'Iris-Galerie speichern',
  'account.saveGalleryBody':
    'Login ist optional. Scan, Veredelung und Shop funktionieren ohne Konto. Melde dich mit E-Mail, Apple oder Google an, wenn du Renderings in der Galerie speichern willst. Du kannst das Konto jederzeit hier löschen.',
  'account.email': 'E-Mail',
  'account.password': 'Passwort (min. 6 Zeichen)',
  'account.signIn': 'Anmelden',
  'account.createAccount': 'Konto erstellen',
  'account.continueGoogle': 'Weiter mit Google',
  'account.continueApple': 'Mit Apple anmelden',
  'account.signedInInfo': 'Angemeldet.',
  'account.createdInfo':
    'Konto erstellt. Du kannst dich jetzt anmelden (E-Mail ggf. im Projekt bestätigen).',
  'account.forgotPassword': 'Passwort vergessen?',
  'account.forgotPasswordTitle': 'Passwort zurücksetzen',
  'account.forgotPasswordBody':
    'Wir senden dir einen Link an deine E-Mail-Adresse. Öffne den Link, um ein neues Passwort zu setzen (öffnet die Website).',
  'account.forgotPasswordCta': 'Link senden',
  'account.forgotPasswordSent':
    'E-Mail gesendet. Prüfe dein Postfach (auch Spam) und tippe auf den Link — er öffnet die Website zum Setzen eines neuen Passworts.',
  'account.resetPasswordTitle': 'Neues Passwort',
  'account.resetPasswordBody': 'Wähle ein neues Passwort für dein IrisArt-Konto (min. 6 Zeichen).',
  'account.resetPasswordCta': 'Passwort speichern',
  'account.resetPasswordDone': 'Passwort gespeichert. Du kannst dich jetzt anmelden.',
  'account.newPassword': 'Neues Passwort (min. 6 Zeichen)',
  'account.newPasswordConfirm': 'Passwort wiederholen',
  'account.confirmEmailSent':
    'Bestätigungs-E-Mail gesendet. Öffne den Link in der E-Mail (beliebiges Gerät/Browser), danach kannst du dich anmelden.',
  'account.confirmEmailResent':
    'Neue Bestätigungs-Mail gesendet. Der Link öffnet https://irisart.app — nicht die leere supabase.co-Seite.',
  'account.resendConfirmEmail': 'Bestätigungs-Mail erneut senden',
  'account.authCallbackWorking': 'Anmeldung wird bestätigt…',
  'account.authCallbackTitle': 'E-Mail bestätigt',
  'account.authCallbackSignedIn': 'Dein Konto ist aktiv. Du kannst fortfahren.',
  'account.authCallbackConfirmed':
    'Deine E-Mail ist bestätigt. Melde dich jetzt in der App oder hier mit E-Mail und Passwort an.',
  'account.authCallbackErrorTitle': 'Bestätigung fehlgeschlagen',
  'account.authCallbackErrorBody':
    'Der Link ist ungültig oder abgelaufen. Bitte erneut registrieren oder Support kontaktieren.',
  'account.openAccount': 'Zum Konto',
  'account.error.invalidCredentials': 'E-Mail oder Passwort ist falsch.',
  'account.error.emailNotConfirmed':
    'Bitte bestätige zuerst deine E-Mail-Adresse (Link in der Registrierungs-Mail).',
  'account.error.userAlreadyRegistered': 'Diese E-Mail ist bereits registriert. Bitte anmelden.',
  'account.error.weakPassword': 'Passwort zu kurz — mindestens 6 Zeichen.',
  'account.error.invalidEmail': 'Bitte gib eine gültige E-Mail-Adresse ein.',
  'account.error.rateLimit': 'Zu viele Versuche. Bitte warte kurz und versuche es erneut.',
  'account.error.network': 'Netzwerkfehler. Bitte Internetverbindung prüfen.',
  'account.error.googleCancelled': 'Google-Anmeldung abgebrochen.',
  'account.error.appleCancelled': 'Apple-Anmeldung abgebrochen.',
  'account.error.passwordMismatch': 'Die Passwörter stimmen nicht überein.',
  'account.error.redirectNotAllowed':
    'Passwort-Reset blockiert: In Supabase unter Authentication → URL Configuration die Redirect-URL https://irisart.app/auth/reset-password erlauben.',
  'account.error.generic': 'Anmeldung fehlgeschlagen. Bitte Eingaben prüfen.',
  'account.language': 'Sprache',
  'account.languageHint': 'App-Sprache für alle Texte.',
  'account.lang.de': 'Deutsch',
  'account.lang.en': 'English',
  'account.background': 'Hintergrund',
  'account.backgroundHint': 'Nur der Seitenhintergrund — Karten und Inhalte bleiben hell und gut lesbar.',
  'account.bg.light': 'Hell',
  'account.bg.dark': 'Dunkel',
  'account.legalTitle': 'Rechtliches',
  'account.legalBody':
    'Datenschutz (inkl. Iris-/Biometrie-Hinweise) und AGB — in der App und unter /privacy bzw. /terms im Web.',
  'account.privacy': 'Datenschutz',
  'account.terms': 'AGB',
  'account.support': 'Support / Kontakt',
  'account.aiConsentTitle': 'KI-Datenverarbeitung',
  'account.aiConsentBody':
    'Für Iris-Veredelung und Farbanalyse wird der zugeschnittene Iris-Ausschnitt an Google Gemini gesendet. Du kannst zustimmen oder widerrufen.',
  'account.aiConsentStatusOn': 'Status: zugestimmt',
  'account.aiConsentStatusOff': 'Status: nicht zugestimmt',
  'account.aiConsentAccept': 'Zustimmen',
  'account.aiConsentRevoke': 'Zustimmung widerrufen',
  'account.aiConsentRevokedInfo': 'KI-Zustimmung widerrufen. Beim nächsten Scan wirst du erneut gefragt.',
  'account.aiConsentAcceptedInfo': 'KI-Zustimmung gespeichert.',

  'support.title': 'Support',
  'support.heading': 'Hilfe & Kontakt',
  'support.body':
    'Fragen zu IrisArt, Konto, Bestellungen oder Datenschutz? Schreib uns eine E-Mail — wir antworten so schnell wie möglich.',
  'support.emailLabel': 'E-Mail',
  'support.operatorLabel': 'Anbieter',
  'support.emailCta': 'E-Mail schreiben',

  // Home / scan
  'home.tagline': 'Die Wissenschaft deines Auges',
  'home.sub':
    'Nimm ein Makro-Foto deiner Iris auf. Wir extrahieren dominante Farben und ein unterhaltsames Seltenheitsprofil — und verwandeln deine Iris in Premium-Kunst. Keine medizinische oder genetische Bewertung.',
  'home.tip1Title': 'Makro-Aufnahmetipp',
  'home.tip1Body': 'Richte die Iris im Ring aus für beste Farbgenauigkeit.',
  'home.tip2Title': 'Farbprofil',
  'home.tip2Body': 'Primäre und sekundäre HEX-Palette aus dem Iris-Kern.',
  'home.tip3Title': 'Kunstwerk → Leinwand',
  'home.tip3Body': 'Styles wählen, dann physischen Druck bestellen.',
  'home.pricingTitle': 'Preise & Downloads',
  'home.pricingClassic': 'Classic-Motive: digitales Bild ist gratis',
  'home.pricingOther': 'Alle anderen Designs: digitales Bild kommt mit dem Leinwand-Kauf',
  'home.cta': 'Iris-Scan starten',
  'home.foot': 'Tipp: Beste Ergebnisse mit Rückkamera, Blitz und Spiegel.',
  'home.legalPrivacy': 'Datenschutz',
  'home.legalTerms': 'AGB',

  // Capture
  'capture.back': 'Zurück',
  'capture.upload': 'Hochladen',
  'capture.uploading': 'Lädt…',
  'capture.torchOn': 'Blitz an',
  'capture.torchOff': 'Blitz aus',
  'capture.flipCamera': 'Kamera drehen',
  'capture.permissionTitle': 'Kamerazugriff',
  'capture.permissionBody': 'Als Nächstes kannst du die Kamera für Iris-Aufnahmen freigeben.',
  'capture.allowCamera': 'Weiter',
  'capture.openSettings': 'Einstellungen öffnen',
  'capture.permissionBlockedBody':
    'Kamerazugriff wurde zuvor abgelehnt. Öffne die Einstellungen, aktiviere die Kamera für IrisArt, und kehre danach zurück.',
  'capture.uploadInstead': 'Stattdessen hochladen',
  'capture.hint': 'Halte still und zentriere die Iris im Ring.',
  'capture.zoom': 'Zoom',
  'capture.cropTitle': 'Augenbereich zuschneiden',
  'capture.cropHint': 'Rahmen so setzen, dass Lid und Braue mit erfasst sind.',
  'capture.exampleCaption': 'So sollte das Foto aussehen',
  'capture.retake': 'Erneut',
  'capture.usePhoto': 'Foto verwenden',
  'capture.cameraError': 'Kamerafehler',
  'capture.uploadError': 'Upload-Fehler',
  'capture.permissionNeeded': 'Berechtigung nötig',
  'capture.permissionPhotos': 'Erlaube Fotozugriff, um ein Augenbild hochzuladen.',

  // Legal / App Store
  'disclaimer.homeTitle': 'Kein medizinischer Service',
  'disclaimer.homeBody':
    'IrisArt ist Unterhaltung und Kunst. Farbprofil, Seltenheit und Vererbungshinweise sind KI-generierte Schätzungen — keine Diagnose, kein Gentest und kein Ersatz für ärztlichen Rat.',
  'disclaimer.resultsTitle': 'Disclaimer',
  'disclaimer.resultsBody':
    'Diese Auswertung ist keine medizinische, genetische oder iridologische Diagnose. Prozentangaben und Texte sind kreative Schätzungen eines Algorithmus, keine wissenschaftlichen Messergebnisse.',
  'disclaimer.captureBody':
    'Fotos nur für Kunst — die Analyse ist Unterhaltung, keine medizinische Untersuchung.',
  'disclaimer.accountTitle': 'Daten & Analyse',
  'disclaimer.accountBody':
    'Bei Login speichern wir deine Iris-Renderings und optional die Farbanalyse in deinem Konto. Beides kannst du jederzeit löschen — einzelne Bilder in der Galerie oder das gesamte Konto hier.',

  'aiConsent.title': 'KI-Verarbeitung zustimmen',
  'aiConsent.lead':
    'Bevor wir dein Augenbild veredeln oder analysieren, brauchen wir deine Erlaubnis, Daten an einen KI-Dienst zu senden.',
  'aiConsent.cardSummary':
    'Für Veredelung und Analyse wird dein zugeschnittener Iris-Ausschnitt an Google Gemini gesendet. Tippe auf „Mehr lesen“ für Details.',
  'aiConsent.readDetails': 'Mehr lesen',
  'aiConsent.hideDetails': 'Weniger anzeigen',
  'aiConsent.whatTitle': 'Welche Daten werden gesendet?',
  'aiConsent.whatBody':
    'Der zugeschnittene Augen-/Iris-Ausschnitt deines Fotos (kein vollständiges Gesicht erforderlich). Optional Metadaten zur technischen Verarbeitung.',
  'aiConsent.whoTitle': 'An wen?',
  'aiConsent.whoBody':
    'Google Gemini (Google AI / Generative Language API) über unsere Supabase-Serverfunktionen. Google verarbeitet das Bild, um die Veredelung bzw. Farbanalyse zu erzeugen.',
  'aiConsent.whyTitle': 'Wofür?',
  'aiConsent.whyBody':
    'Nur für IrisArt-Funktionen: KI-Veredelung der Iris und optionale Unterhaltungs-Farbanalyse — nicht zur Identitätsprüfung.',
  'aiConsent.note':
    'Details stehen in der Datenschutzerklärung. Du kannst die Zustimmung später widerrufen, indem du die App-Daten löschst oder uns kontaktierst.',
  'aiConsent.accept': 'Zustimmen und fortfahren',
  'aiConsent.decline': 'Nicht erlauben',
  'aiConsent.declinedHomeHint':
    'Ohne KI-Zustimmung ist der Iris-Scan nicht möglich. Tippe auf „Iris-Scan starten“, um erneut zuzustimmen — oder unter Konto.',
  'aiConsent.requiredForScan':
    'Für den Iris-Scan werden Fotos an Google Gemini gesendet. Dafür brauchst du die KI-Zustimmung.',

  // Iris enhance
  'iris.back': 'Zurück',
  'iris.titleLoading': 'KI-Iris-Veredelung',
  'iris.titleReady': 'Iris veredelt',
  'iris.enhancing': 'Iris wird veredelt…',
  'iris.failed': 'Veredelung fehlgeschlagen',
  'iris.sourceCrop': 'Quell-Ausschnitt',
  'iris.sourceHint': 'Das zugeschnittene Auge vor der KI-Veredelung.',
  'iris.artGallery': 'Kunst-Galerie',
  'iris.regenerate': 'Neu generieren',
  'iris.analyze': 'Farbprofil analysieren',
  'iris.retake': 'Foto erneut aufnehmen',
  'iris.missingPhoto': 'Kein Foto vorhanden.',
  'iris.enhanceFailed': 'Iris-Veredelung fehlgeschlagen.',
  'iris.noEyeDetected':
    'Kein Auge erkannt. Bitte ein klares Nahaufnahme-Foto deines Auges machen (Iris sichtbar) und erneut versuchen.',
  'iris.billingDepleted':
    'KI-Guthaben aufgebraucht. Bitte in Google AI Studio Credits aufladen (Projekt-Billing für NANO_BANANA_2_API_KEY).',
  'iris.quotaExceeded': 'KI-Kontingent oder Rate-Limit erreicht. Bitte später erneut versuchen.',
  'iris.configKeyError':
    'App-Konfiguration ungültig. In EAS muss EXPO_PUBLIC_SUPABASE_ANON_KEY der legacy anon JWT (beginnt mit eyJ…) sein — danach neu bauen und zu TestFlight hochladen.',

  // Review (legacy)
  'review.back': 'Zurück',
  'review.title': 'Iris-Textur-Vorschau',
  'review.missing': 'Iris-Textur fehlt',
  'review.missingBody': 'Zurückgehen und erneut aufnehmen.',
  'review.chooseStyle': 'Kunststil wählen',
  'review.preview': 'Kunstwerk-Vorschau',
  'review.black': 'Schwarz',
  'review.white': 'Weiß',
  'review.cleanIris': 'Reine Iris (isoliert)',
  'review.analyze': 'Farbprofil analysieren',
  'review.retake': 'Foto erneut aufnehmen',

  // Results / analysis
  'results.back': 'Zurück',
  'results.titleLoading': 'Analyse',
  'results.titleReady': 'Farbprofil (Unterhaltung)',
  'results.analyzing': 'Iris wird analysiert',
  'results.analyzingBody': 'Farbprofil und Seltenheitsschätzung werden berechnet…',
  'results.failed': 'Analyse fehlgeschlagen',
  'results.retry': 'Analyse erneut versuchen',
  'results.retake': 'Foto erneut aufnehmen',
  'results.geminiSection': 'Auswertung (keine Diagnose)',
  'results.baseRarity': 'Seltenheit der Grundfarbe (Schätzung)',
  'results.features': 'Besonderheiten',
  'results.combinedRarity': 'Kombinierte Seltenheit (Schätzung)',
  'results.uniqueStructure': 'Einzigartige Struktur',
  'results.uniqueStructureFallback': 'Jede Iris weist einzigartige Strukturen auf.',
  'results.inheritance': 'Schätzung der Vererbungschance (beta)',
  'results.inheritanceYourColor': 'Deine geschätzte Augenfarbe: {{color}}',
  'results.inheritancePartnerLabel': 'Augenfarbe des Partners',
  'results.inheritancePickPartner':
    'Wähle die Augenfarbe deines Partners, um statistische Vererbungschancen zu sehen.',
  'results.inheritancePairIntro':
    'Statistische Chancen für die Augenfarbe des Kindes ({{self}} × {{partner}}):',
  'results.inheritanceColorBrown': 'Braun',
  'results.inheritanceColorGreen': 'Grün',
  'results.inheritanceColorBlueGray': 'Blau / Grau',
  'results.inheritanceHeterozygousNote':
    '* Gilt, wenn braunäugige Elternteile hellere Farbgene verdeckt tragen (heterozygot). Bei reinbraunen Eltern liegt die Chance auf Grün/Blau nahe 0 %.',
  'results.inheritanceCitation':
    'Basierend auf vereinfachten genetischen Modellen (2-Gen-Modell nach Davenport).',
  'results.analyzeAnother': 'Weiteres Auge analysieren',
  'results.palette': 'Iris-Farbpalette',
  'results.toGallery': 'Zur Kunst-Galerie',
  'results.missingPhoto': 'Kein Foto vorhanden.',

  // Library
  'library.title': 'Meine Galerie',
  'library.subSignedIn':
    'Alle gespeicherten Iris-Renderings. Tippe auf eine Iris für Analyse oder Shop.',
  'library.subSignedOut': 'Zum Speichern und Anzeigen deiner Iris-Bilder bitte anmelden.',
  'library.loginRequired':
    'Anmeldung nötig, um deine Iris-Galerie zu speichern und anzusehen. Die Generierung funktioniert auch ohne Konto.',
  'library.loginCta': 'Anmelden / Konto erstellen',
  'library.analyze': 'Analyse',
  'library.shop': 'Shop',
  'library.dualShop': 'Zwei Augen',
  'library.dualHint': 'Zwei Iris antippen (1. = links/oben, 2. = rechts/unten), dann weiter.',
  'library.dualContinue': 'Weiter mit 2 Augen',
  'library.dualCancel': 'Abbrechen',
  'library.dualNeedTwo': 'Bitte genau zwei Iris auswählen.',
  'library.multiShop': 'Mehrere Augen',
  'library.multiHint': '{{count}} Iris antippen (Reihenfolge = Platzierung), dann weiter.',
  'library.multiHintMore': 'Noch {{need}} Iris wählen (insgesamt {{total}}).',
  'library.multiContinue': 'Weiter mit {{count}} Augen',
  'library.delete': 'Löschen',
  'library.empty':
    'Noch keine Iris gespeichert. Starte einen neuen Scan — fertige Renderings werden automatisch in deinem Account gespeichert.',

  // Shop / gallery templates
  'shop.back': 'Zurück',
  'shop.title': 'Shop',
  'shop.noTexture': 'Keine Iris-Textur',
  'shop.noTextureBody': 'Bitte zuerst scannen und verfeinern.',
  'shop.orderCanvas': 'Leinwand bestellen',
  'shop.orderSub': 'Template: {{title}} · Größe & Adresse in der App',
  'shop.orderSubPick': 'Vorlage wählen · Größe & Adresse in der App',
  'shop.orderSubNeedSecond': 'Zwei-Augen-Template — zweite Iris in der Galerie wählen',
  'shop.orderSubNeedMore': '{{count}}-Augen-Template — weitere Iris in der Galerie wählen',
  'shop.downloadFree': 'Gratis herunterladen',
  'shop.downloadBusy': 'Bild wird vorbereitet…',
  'shop.downloadFailed': 'Download fehlgeschlagen',
  'shop.pricingTitle': 'Was kostet was?',
  'shop.digitalRulesClassic': 'Classic-Motive: digitales Bild ist gratis',
  'shop.digitalRulesOther': 'Alle anderen Designs: digitales Bild kommt mit dem Leinwand-Kauf',
  'shop.digitalRules':
    'Classic-Motive: digitales Bild ist gratis. Alle anderen Designs: digitales Bild kommt mit dem Leinwand-Kauf.',
  'shop.largeCanvasHint':
    'Empfehlung: Bei 3 oder mehr Augen die 40 × 40 cm Leinwand wählen — so bleibt jede Iris gut lesbar.',
  'shop.expandDuo': 'Duo · 2 Augen',
  'shop.expandTrio': 'Trio · 3 Augen',
  'shop.expandQuattro': 'Quattro · 4 Augen',
  'shop.expandFive': 'Fünf · 5 Augen',
  'shop.eyeOrderTitle': 'Iris-Reihenfolge',
  'shop.eyeOrderHint': 'Nummer = Platz im Motiv. Mit ← → tauschen.',
  'shop.eyeOrderDupes':
    'Hinweis: Mindestens zwei Slots nutzen dieselbe Iris. In der Galerie erneut 5 verschiedene wählen.',
  'shop.intro':
    'Templates mit transparentem Loch legen sich über deine Iris — Skalierung & Position aus den Metadaten.',
  'shop.filterMatch': 'Passend zur Farbe',
  'shop.filterAll': 'Alle Templates',
  'shop.secondaryColor': 'Sekundärfarbe',
  'shop.secondaryColorOn': 'An',
  'shop.secondaryColorOff': 'Aus',
  'shop.secondaryColorHint': 'Aus: nur Primärfarbe. An: zusätzlich die zweite Iris-Farbe im Overlay.',
  'shop.families': 'Erkannte Farbfamilien',
  'shop.familiesLoading': 'Analyse…',
  'shop.familiesError': 'Farb-Filter nicht verfügbar — „Alle Templates“ nutzen.',
  'shop.preview': 'Vorschau: {{title}}',
  'shop.templates': 'Vorlagen',
  'shop.dualBadge': '2 Augen',
  'shop.multiBadge': '{{count}} Augen',
  'shop.dualNeedSecond':
    'Dieses Template braucht zwei Iris. In der Galerie „Mehrere Augen“ wählen oder eine zweite Iris mitbringen.',
  'shop.dualPickSecond': 'Zweite Iris in Galerie wählen',
  'shop.multiNeedMore':
    'Dieses Template braucht {{count}} Iris (aktuell {{have}}). Weitere in der Galerie wählen.',
  'shop.multiPickMore': '{{count}} Iris in Galerie wählen',
  'shop.noTemplates':
    'Kein Template für diese Farbe — „Alle Templates“ wählen oder neue Vorlagen anlegen.',
  'shop.colorAnalyzer': 'Farbanalyse',
  'shop.holeMeta':
    'Loch: x {{x}} y {{y}} w {{w}} h {{h}} · {{mode}} · scale {{scale}}',
  'shop.holeMetaDual': '{{count}} Löcher · {{mode}} · scale {{scale}}',
  'shop.overlayPlaceholder': 'Eigenes Overlay-PNG (Loch transparent)',

  // Checkout
  'checkout.back': 'Zurück',
  'checkout.title': 'Bestellen',
  'checkout.noImage': 'Kein Bild',
  'checkout.noImageBody': 'Bitte vom Shop aus „Leinwand bestellen“ wählen.',
  'checkout.noTemplate': 'Kein Template',
  'checkout.noTemplateBody':
    'Bitte im Shop eine Vorlage wählen und erneut „Leinwand bestellen“ tippen.',
  'checkout.errNoSecondIris':
    'Zwei-Augen-Template: bitte zwei Iris in der Galerie auswählen.',
  'checkout.errNoMultiIris':
    'Dieses Template braucht {{count}} Iris — bitte in der Galerie auswählen.',
  'checkout.canceledTitle': 'Zahlung abgebrochen',
  'checkout.canceledBody':
    'Produkt wählen und Adresse prüfen, danach erneut zur Zahlung.',
  'checkout.catalogNoSku': 'Produktkatalog ohne SKU',
  'checkout.catalogNoSkuBody':
    'Es läuft der Demo-Katalog (Quelle: {{source}}). Bearbeite productCatalog.json oder setze EXPO_PUBLIC_MERCHONE_CATALOG und starte einen neuen Deploy.',
  'checkout.printMotif': 'Druckmotiv',
  'checkout.printHint':
    'Beim Kauf einer Leinwand erhältst du zusätzlich das digitale Motiv in hoher Qualität. Das Motiv wird gedruckt und an dich verschickt.',
  'checkout.pickProduct': 'Produkt wählen',
  'checkout.digitalIncluded':
    'Inklusive: digitales Bild in der App unter Bestellungen (am besten vorher anmelden).',
  'checkout.emailFromAccount': 'Übernommen von deinem Konto — so erscheint die Bestellung in der App.',
  'checkout.selection': 'Auswahl',
  'checkout.shipping': 'Lieferadresse',
  'checkout.email': 'E-Mail',
  'checkout.firstName': 'Vorname',
  'checkout.lastName': 'Nachname',
  'checkout.company': 'Firma (optional)',
  'checkout.street': 'Straße, Nr.',
  'checkout.street2': 'Adresszusatz',
  'checkout.postcode': 'PLZ',
  'checkout.city': 'Stadt',
  'checkout.country': 'Land (ISO-2, z. B. DE)',
  'checkout.region': 'Region/Bundesland (Pflicht für US/CA)',
  'checkout.telephone': 'Telefon',
  'checkout.payFailed': 'Zahlung nicht gestartet',
  'checkout.uploading': 'Druckmotiv wird hochgeladen…',
  'checkout.redirecting': 'Weiterleitung zu Stripe…',
  'checkout.payCta': 'Weiter zur Zahlung',
  'checkout.payCtaPrice': 'Weiter zur Zahlung — {{price}}',
  'checkout.legal':
    'Sichere Zahlung über Stripe. Nach erfolgreicher Zahlung wird die Druckbestellung automatisch bei merchOne angelegt. Es gelten Datenschutz und AGB (Konto bzw. /privacy und /terms).',
  'checkout.errNoArt':
    'Kein Kunstwerk gefunden. Bitte vom Shop aus „Leinwand bestellen“ wählen.',
  'checkout.errNoTemplate':
    'Kein Template gewählt. Bitte im Shop eine Vorlage auswählen und erneut bestellen.',
  'checkout.errNoProduct': 'Bitte ein Produkt auswählen.',
  'checkout.errNoSku':
    'Für dieses Produkt fehlt noch die merchOne-SKU. Trage den Katalog ein und baue die App neu.',
  'checkout.errCountry': 'Land als ISO-2 Code (z. B. DE).',
  'checkout.errRegion': 'Bundesland/Region für US/CA erforderlich.',
  'checkout.errRequired': 'Bitte alle Pflichtfelder der Lieferadresse ausfüllen.',

  // Order success
  'orderSuccess.title': 'Danke',
  'orderSuccess.heading': 'Zahlung erfolgreich',
  'orderSuccess.body':
    'Deine Zahlung ist eingegangen. Die Druckbestellung wird angelegt. Das digitale Motiv findest du unter Konto → Meine Bestellungen (mit derselben E-Mail anmelden).',
  'orderSuccess.session': 'Stripe Session: {{id}}',
  'orderSuccess.downloadDigital': 'Digitales Bild speichern',
  'orderSuccess.downloadBusy': 'Bild wird vorbereitet…',
  'orderSuccess.downloadFailed': 'Download fehlgeschlagen',
  'orderSuccess.toOrders': 'Zu meinen Bestellungen',
  'orderSuccess.toGallery': 'Zur Galerie',
  'orderSuccess.newScan': 'Neuer Scan',

  'orders.title': 'Bestellungen',
  'orders.needLoginTitle': 'Anmelden',
  'orders.needLogin':
    'Melde dich an, um Bestellungen und das digitale Motiv zu sehen. Gastkäufe erscheinen, wenn die Checkout-E-Mail mit dem Konto übereinstimmt.',
  'orders.emptyTitle': 'Noch keine Bestellungen',
  'orders.emptyBody': 'Nach einem Leinwand-Kauf erscheinen sie hier mit Status und Download.',
  'orders.emailHint': 'Tipp: Dieselbe E-Mail wie beim Checkout verwenden.',
  'orders.retry': 'Erneut laden',
  'orders.saveDigital': 'Digitales Bild speichern',
  'orders.downloadFailed': 'Download fehlgeschlagen',
  'orders.digitalPending': 'Digitales Motiv wird noch vorbereitet…',
  'orders.statusPaid': 'Bezahlt',
  'orders.statusOrdered': 'In Produktion',
  'orders.statusShipped': 'Unterwegs',
  'orders.statusCancelled': 'Storniert / erstattet',
  'orders.statusFailed': 'Druckauftrag fehlgeschlagen',
  'orders.etaEu': 'Voraussichtliche Lieferung: ca. 5–12 Werktage (EU).',
  'orders.shippedHint': 'Versendet — Tracking folgt i. d. R. per E-Mail von merchOne.',
  'orders.cancelledHint': 'Diese Bestellung wurde storniert bzw. das Geld erstattet.',
  'orders.untitled': 'IrisArt Bestellung',

  // Catalog labels
  'catalog.canvas': 'Leinwand',
  'catalog.galleryCanvas': 'Galerie-Leinwand',

  // Not found
  'notFound.title': 'Diese Seite gibt es nicht.',
  'notFound.home': 'Zur Startseite',
} as const;

export type TranslationKey = keyof typeof de;
export default de;
