// Translations. Supported languages: Finnish and English. Any other system language falls back
// to English. The same module runs in the main process and in the UI; each sets its own
// language (setLang).
//
// A value is either a string or a plural form { one, other }, chosen by the variable n.
// Variables are written in braces: {n}, {error}.

export type Lang = 'fi' | 'en'
export type LangPref = 'auto' | Lang
export const LANGS: Lang[] = ['fi', 'en']

type Entry = string | { one: string; other: string }

const fi = {
  // General
  'app.name': 'Photo Picker for Immich',
  'common.cancel': 'Peruuta',
  'common.loading': 'Haetaan…',
  'common.noMatches': 'Ei osumia.',
  photos: { one: '{n} kuva', other: '{n} kuvaa' },
  items: { one: '{n} kohde', other: '{n} kohdetta' },
  'action.addToBasket': 'Lisää koriin',

  // Main process: errors and dialogs
  'err.invalidKey': 'API-avain ei kelpaa',
  'err.forbidden': 'API-avaimelta puuttuu oikeus tähän toimintoon',
  'err.server': 'Palvelin vastasi virheellä {status}',
  'err.unreachable': 'Palvelimeen ei saatu yhteyttä ({detail})',
  'err.notConnected': 'Ei yhteyttä: aseta palvelimen osoite ja API-avain',
  'err.noConnection': 'Ei yhteyttä palvelimeen',
  'err.emptyResponse': 'Tyhjä vastaus palvelimelta',
  'err.insecureHttp': 'Salaamatonta http://-osoitetta ei voi käyttää etäpalvelimelle (vain paikallinen osoite käy). Käytä https://-osoitetta.',
  'err.fileTooLarge': 'Tiedosto on liian suuri ladattavaksi ({size} Mt)',
  'err.invalidId': 'Virheellinen tunniste',
  'warn.version': 'Palvelimen versio {version} poikkeaa testatusta ({supported}). Kaikki näkymät eivät välttämättä toimi.',
  'dialog.chooseFolder': 'Valitse korin kansio',
  'dialog.clear.title': 'Tyhjennä kori',
  'dialog.clear.message': { one: 'Tyhjennetäänkö kori ({n} kuva)?', other: 'Tyhjennetäänkö kori ({n} kuvaa)?' },
  'dialog.clear.detail':
    'Poista myös ladatut tiedostot vain, jos olet valmis niiden kanssa. Ohjelma, johon raahasit kuvat, saattaa tarvita tiedostot vielä, esimerkiksi kunnes kuvakirja on tilattu.',
  'dialog.clear.keep': 'Tyhjennä kori, säilytä tiedostot',
  'dialog.clear.delete': 'Tyhjennä ja poista tiedostot',

  // App shell
  'nav.timeline': 'Aikajana',
  'nav.albums': 'Albumit',
  'nav.people': 'Ihmiset',
  'nav.places': 'Paikat',
  'app.connecting': 'Yhdistetään…',
  'offline.title': 'Palvelimeen ei saatu yhteyttä',
  'offline.retry': 'Yritä uudelleen',
  'offline.settings': 'Muuta asetuksia',
  'sidebar.thumbSize': 'Kuvakoko',
  'sidebar.settings': 'Asetukset',
  'toast.settingsSaved': 'Asetukset tallennettu',

  // Sign-in and settings
  'login.intro': 'Yhdistä omaan Immich-palvelimeesi. Valitse kuvat kuvakoriin ja raahaa alkuperäiset tiedostot suoraan toiseen ohjelmaan.',
  'field.server': 'Palvelimen osoite',
  'field.apiKey': 'API-avain',
  'login.keySaved': 'Tallennettu avain',
  'login.keyPaste': 'Liitä avain tähän',
  'login.help':
    'Luo avain Immichissä: oma profiili → Tilin asetukset → API-avaimet. Anna vain lukuoikeudet kuviin (asset.read, asset.view, asset.download), albumeihin, henkilöihin ja käyttäjätietoihin.',
  'login.connect': 'Yhdistä',
  'settings.title': 'Asetukset',
  'settings.connectedAs': 'Yhdistetty: {user} · Immich {version}',
  'settings.user': 'käyttäjä',
  'settings.keyUnchanged': 'Jätä tyhjäksi, jos ei muutu',
  'settings.keyPlainWarning':
    'Järjestelmän salaus ei ole käytössä, joten API-avain tallennetaan salaamattomana asetustiedostoon. Asetustiedosto on suojattu vain tiedosto-oikeuksilla.',
  'settings.folder': 'Korin kansio',
  'settings.choose': 'Valitse…',
  'settings.cache': 'Pikkukuvien välimuisti (Mt)',
  'settings.language': 'Kieli',
  'settings.langAuto': 'Järjestelmän kieli',
  'settings.logout': 'Kirjaudu ulos',
  'settings.save': 'Tallenna',
  'settings.saving': 'Tallennetaan…',

  // Photo basket
  'basket.title': 'Kuvakori',
  'basket.empty': 'Tyhjä',
  'basket.status': '{photos} · {ready} valmiina',
  'basket.loading': ' · {n} latautuu',
  'basket.dragSelected': 'Raahaa valitut ({n})',
  'basket.dragAllReady': 'Raahaa kaikki valmiit ({n})',
  'basket.dragHint': 'Vedä tästä toisen ohjelman ikkunaan',
  'basket.dragTitle': 'Raahaa toiseen ohjelmaan',
  'basket.failed': { one: '{n} lataus epäonnistui.', other: '{n} latausta epäonnistui.' },
  'basket.retry': 'Yritä uudelleen',
  'basket.emptyHelp1': 'Valitse kuvia ja paina',
  'basket.emptyHelp2': ', tai raahaa ne tähän. Kuvat ladataan alkuperäisinä, ja ne voi sitten raahata toiseen ohjelmaan.',
  'basket.removeSelected': 'Poista valitut korista',
  'basket.openFolder': 'Avaa kansio',
  'basket.clear': 'Tyhjennä kori',
  'toast.cleared': 'Kori tyhjennetty',
  'toast.clearedFiles': { one: 'Kori tyhjennetty, {n} tiedosto poistettu', other: 'Kori tyhjennetty, {n} tiedostoa poistettu' },
  'toast.added': { one: 'Lisätty koriin {n} kuva', other: 'Lisätty koriin {n} kuvaa' },
  'toast.addedDup': ' ({n} oli jo korissa)',
  'toast.allInBasket': 'Kuvat olivat jo korissa',
  'drag.stillLoading': 'Kuvat latautuvat vielä. Odota, että ne ovat valmiita.',
  'drag.basketEmpty': 'Kori on tyhjä',
  'drag.skipped': {
    one: '{n} kuva latautuu vielä, se jäi pois raahauksesta',
    other: '{n} kuvaa latautuu vielä, ne jäivät pois raahauksesta'
  },
  'tile.queued': 'Jonossa',
  'tile.error': 'Virhe',
  'tile.ready': 'Valmis',
  'tile.used': 'Käytetty',
  'tile.remove': 'Poista korista',
  'tile.markUnused': 'Merkitse käyttämättömäksi',

  // Mini basket
  'mini.open': 'Pienoiskori',
  'mini.openHint': 'Pidä kori muiden ikkunoiden päällä',
  'mini.openTitle': 'Pienennä kori kapeaksi palkiksi, joka pysyy muiden ikkunoiden päällä ({key})',
  'mini.usedCount': '{used}/{total} käytetty',
  'mini.back': 'Palaa koko näkymään ({key})',
  'mini.dragUnused': { one: 'Raahaa {n} käyttämätön', other: 'Raahaa {n} käyttämätöntä' },
  'mini.dragUnusedTitle': 'Raahaa kaikki käyttämättömät toiseen ohjelmaan',
  'mini.empty': 'Kori on tyhjä. Lisää kuvia koko näkymässä.',
  'mini.allUsed': 'Kaikki kuvat on käytetty.',
  'mini.stillLoading': 'Kuva latautuu vielä',
  'mini.skipped': '{n} latautuu vielä, jäi pois',
  'mini.hideUsed': 'Piilota käytetyt',
  'mini.resetMarks': 'Nollaa merkinnät',
  'mini.backButton': 'Koko näkymä',
  'mini.backHint': 'tai tuplaklikkaa',

  // Basket sort order
  'sort.label': 'Järjestys',
  'sort.addedAsc': 'Lisätty, vanhin ensin',
  'sort.addedDesc': 'Lisätty, uusin ensin',
  'sort.takenAsc': 'Kuvattu, vanhin ensin',
  'sort.takenDesc': 'Kuvattu, uusin ensin',

  // Gallery
  'thumb.inBasket': 'Korissa',
  'day.select': 'Valitse päivä ({n})',
  'day.deselect': 'Poista päivän valinta',
  'month.select': 'Valitse kuukausi',
  'month.deselect': 'Poista kuukauden valinta',
  'toolbar.back': 'Takaisin',
  'toolbar.selected': { one: '{n} valittu', other: '{n} valittua' },
  'toolbar.clearSelection': 'Poista valinta',
  'view.loadFailed': 'Kuvia ei voitu hakea: {error}',
  'view.loadingPhotos': 'Haetaan kuvia…',
  'view.noPhotos': 'Ei kuvia.',
  'years.label': 'Vuodet',

  // Albums, people, places
  'albums.title': 'Albumit',
  'albums.count': { one: '{n} albumi', other: '{n} albumia' },
  'albums.loadFailed': 'Albumeita ei voitu hakea: {error}',
  'albums.loading': 'Haetaan albumeita…',
  'albums.none': 'Ei albumeita.',
  'albums.untitled': 'Nimetön albumi',
  'albums.shared': 'jaettu',
  'albums.sharedBy': 'Jakanut {name}',
  'albums.sharedWithMe': 'jaettu sinulle',
  'albums.filter': 'Näytä albumit',
  'albums.filter.all': 'Kaikki',
  'albums.filter.mine': 'Omat',
  'albums.filter.shared': 'Jaettu minulle',
  'albums.addAll': 'Lisää koko albumi koriin',
  'people.title': 'Ihmiset',
  'people.count': { one: '{n} nimetty henkilö', other: '{n} nimettyä henkilöä' },
  'people.search': 'Etsi nimellä',
  'people.loadFailed': 'Henkilöitä ei voitu hakea: {error}',
  'people.loading': 'Haetaan henkilöitä…',
  'people.none': 'Ei nimettyjä henkilöitä. Nimeä henkilöt Immichin verkkoversiossa.',
  'people.addAll': 'Lisää kaikki kuvat koriin',
  'places.title': 'Paikat',
  'places.count': { one: '{n} kaupunki', other: '{n} kaupunkia' },
  'places.search': 'Etsi kaupunkia tai maata',
  'places.loadFailed': 'Paikkoja ei voitu hakea: {error}',
  'places.loading': 'Haetaan paikkoja…',
  'places.none': 'Kuvissa ei ole sijaintitietoja.',
  'places.addAll': 'Lisää kaikki koriin',

  // Updates
  'update.title': 'Päivitykset',
  'update.version': 'Versio {version}',
  'update.auto': 'Tarkista päivitykset automaattisesti käynnistettäessä ja kerran päivässä',
  'update.checkNow': 'Tarkista nyt',
  'update.checking': 'Tarkistetaan päivityksiä…',
  'update.upToDate': 'Käytössä on uusin versio.',
  'update.lastChecked': 'Tarkistettu viimeksi {time}.',
  'update.available': 'Versio {version} on saatavilla.',
  'update.whatsNew': 'Mitä uutta?',
  'update.updateNow': 'Päivitä nyt',
  'update.later': 'Myöhemmin',
  'update.downloading': 'Ladataan versiota {version}… {percent} %',
  'update.ready': 'Versio {version} on valmis asennettavaksi. Se asennetaan viimeistään, kun suljet sovelluksen.',
  'update.restart': 'Käynnistä uudelleen ja päivitä',
  'update.checkError': 'Päivitysten tarkistus epäonnistui: {error}',
  'update.downloadError': 'Päivityksen lataus epäonnistui: {error}',
  'update.retry': 'Yritä uudelleen',
  'update.unsupported': 'Päivitykset ovat käytössä asennetussa Windows-sovelluksessa.',
  'update.releaseNotes': 'Julkaisutiedot',
  'update.download': 'Lataa',
  'settings.raw': 'RAW-kuvat: muunnetaanko JPG:ksi?',
  'settings.rawAsk': 'Kysy',
  'settings.rawYes': 'Kyllä, muunna JPG:ksi',
  'settings.rawNo': 'Ei, säilytä RAW-tiedosto',
  'settings.rawHint': 'Kuvakirja- ja muut ohjelmat eivät yleensä avaa kameran RAW-tiedostoja (NEF, CR2, ARW, DNG…).',
  'raw.promptTitle': { one: '1 RAW-kuva ({formats})', other: '{n} RAW-kuvaa ({formats})' },
  'raw.promptText': 'Muut ohjelmat eivät yleensä avaa RAW-tiedostoja. Muunnetaanko ne JPG:ksi?',
  'raw.convert': 'Muunna JPG:ksi',
  'raw.keep': 'Säilytä RAW',
  'raw.remember': 'Muista valinta',
  'raw.settingHint': 'Voit muuttaa tätä asetuksista kohdasta RAW-kuvat.',
  'raw.convertedToast': { one: 'RAW-kuva muunnettiin JPG:ksi.', other: '{n} RAW-kuvaa muunnettiin JPG:ksi.' },
  'raw.badgeConverted': 'Muunnettu {format}-tiedostosta JPG:ksi',
  'raw.badgeKept': 'Alkuperäinen {format}-tiedosto',
  'err.rawNoJpeg': 'RAW-tiedostosta ei löytynyt kuvaa, josta tehdä JPG. Voit ladata alkuperäisen RAW-tiedoston valitsemalla asetuksista RAW-kuville Ei.',
  'notes.title': 'Mitä uutta',
  'notes.updated': 'Päivitetty versioon {version}',
  'notes.seeWhatsNew': 'Katso mitä uutta',
  'notes.dismiss': 'Piilota',
  'notes.installed': 'Asennettu versio {version}',
  'notes.version': 'Versio {version}',
  'notes.current': 'Käytössä',
  'notes.unreleased': 'Julkaisemattomat muutokset',
  'notes.englishOnly': 'Julkaisutiedot ovat englanniksi.',
  'notes.loading': 'Ladataan…',
  'notes.none': 'Julkaisutietoja ei ole saatavilla.',

  // Preview
  'preview.inBasket': 'Korissa',
  'preview.close': 'Sulje'
} satisfies Record<string, Entry>

export type MsgKey = keyof typeof fi

const en: Record<MsgKey, Entry> = {
  'app.name': 'Photo Picker for Immich',
  'common.cancel': 'Cancel',
  'common.loading': 'Loading…',
  'common.noMatches': 'No matches.',
  photos: { one: '{n} photo', other: '{n} photos' },
  items: { one: '{n} item', other: '{n} items' },
  'action.addToBasket': 'Add to basket',

  'err.invalidKey': 'The API key is not valid',
  'err.forbidden': 'The API key does not have permission for this action',
  'err.server': 'The server returned error {status}',
  'err.unreachable': 'Could not reach the server ({detail})',
  'err.notConnected': 'Not connected: set the server address and API key',
  'err.noConnection': 'No connection to the server',
  'err.emptyResponse': 'Empty response from the server',
  'err.insecureHttp': 'Plain http:// cannot be used for a remote server (only a local address is allowed). Use an https:// URL.',
  'err.fileTooLarge': 'The file is too large to download ({size} MB)',
  'err.invalidId': 'Invalid id',
  'warn.version': 'Server version {version} differs from the tested version ({supported}). Some views may not work.',
  'dialog.chooseFolder': 'Choose the basket folder',
  'dialog.clear.title': 'Clear basket',
  'dialog.clear.message': { one: 'Clear the basket ({n} photo)?', other: 'Clear the basket ({n} photos)?' },
  'dialog.clear.detail':
    'Only delete the downloaded files once you are done with them. The app you dragged the photos into may still need them, for example until your photobook has been ordered.',
  'dialog.clear.keep': 'Clear basket, keep files',
  'dialog.clear.delete': 'Clear and delete files',

  'nav.timeline': 'Timeline',
  'nav.albums': 'Albums',
  'nav.people': 'People',
  'nav.places': 'Places',
  'app.connecting': 'Connecting…',
  'offline.title': 'Could not connect to the server',
  'offline.retry': 'Try again',
  'offline.settings': 'Change settings',
  'sidebar.thumbSize': 'Thumbnail size',
  'sidebar.settings': 'Settings',
  'toast.settingsSaved': 'Settings saved',

  'login.intro': 'Connect to your own Immich server. Collect photos in the photo basket and drag the original files straight into another app.',
  'field.server': 'Server address',
  'field.apiKey': 'API key',
  'login.keySaved': 'Saved key',
  'login.keyPaste': 'Paste the key here',
  'login.help':
    'Create a key in Immich: your profile → Account Settings → API Keys. Grant read-only access to assets (asset.read, asset.view, asset.download), albums, people and user info.',
  'login.connect': 'Connect',
  'settings.title': 'Settings',
  'settings.connectedAs': 'Connected: {user} · Immich {version}',
  'settings.user': 'user',
  'settings.keyUnchanged': 'Leave empty to keep the current key',
  'settings.keyPlainWarning':
    'System encryption is unavailable, so the API key is stored unencrypted in the settings file. The settings file is protected by file permissions only.',
  'settings.folder': 'Basket folder',
  'settings.choose': 'Choose…',
  'settings.cache': 'Thumbnail cache (MB)',
  'settings.language': 'Language',
  'settings.langAuto': 'System language',
  'settings.logout': 'Sign out',
  'settings.save': 'Save',
  'settings.saving': 'Saving…',

  'basket.title': 'Photo basket',
  'basket.empty': 'Empty',
  'basket.status': '{photos} · {ready} ready',
  'basket.loading': ' · {n} downloading',
  'basket.dragSelected': 'Drag selected ({n})',
  'basket.dragAllReady': 'Drag all ready ({n})',
  'basket.dragHint': 'Drag from here into another app',
  'basket.dragTitle': 'Drag into another app',
  'basket.failed': { one: '{n} download failed.', other: '{n} downloads failed.' },
  'basket.retry': 'Retry',
  'basket.emptyHelp1': 'Select photos and click',
  'basket.emptyHelp2': ', or drag them here. Photos are downloaded as originals and can then be dragged into another app.',
  'basket.removeSelected': 'Remove selected',
  'basket.openFolder': 'Open folder',
  'basket.clear': 'Clear basket',
  'toast.cleared': 'Basket cleared',
  'toast.clearedFiles': { one: 'Basket cleared, {n} file deleted', other: 'Basket cleared, {n} files deleted' },
  'toast.added': { one: 'Added {n} photo to the basket', other: 'Added {n} photos to the basket' },
  'toast.addedDup': ' ({n} already in the basket)',
  'toast.allInBasket': 'The photos were already in the basket',
  'drag.stillLoading': 'The photos are still downloading. Wait until they are ready.',
  'drag.basketEmpty': 'The basket is empty',
  'drag.skipped': {
    one: '{n} photo is still downloading and was left out',
    other: '{n} photos are still downloading and were left out'
  },
  'tile.queued': 'Queued',
  'tile.error': 'Error',
  'tile.ready': 'Ready',
  'tile.used': 'Used',
  'tile.remove': 'Remove from basket',
  'tile.markUnused': 'Mark as unused',

  'mini.open': 'Mini basket',
  'mini.openHint': 'Keep the basket on top of other windows',
  'mini.openTitle': 'Shrink the basket into a narrow strip that stays on top of other windows ({key})',
  'mini.usedCount': '{used}/{total} used',
  'mini.back': 'Back to full view ({key})',
  'mini.dragUnused': { one: 'Drag {n} unused', other: 'Drag {n} unused' },
  'mini.dragUnusedTitle': 'Drag all unused photos into another app',
  'mini.empty': 'The basket is empty. Add photos in the full view.',
  'mini.allUsed': 'All photos have been used.',
  'mini.stillLoading': 'The photo is still downloading',
  'mini.skipped': '{n} still downloading, left out',
  'mini.hideUsed': 'Hide used',
  'mini.resetMarks': 'Reset marks',
  'mini.backButton': 'Full view',
  'mini.backHint': 'or double-click',

  'sort.label': 'Sort order',
  'sort.addedAsc': 'Added, oldest first',
  'sort.addedDesc': 'Added, newest first',
  'sort.takenAsc': 'Taken, oldest first',
  'sort.takenDesc': 'Taken, newest first',

  'thumb.inBasket': 'In basket',
  'day.select': 'Select day ({n})',
  'day.deselect': 'Deselect day',
  'month.select': 'Select month',
  'month.deselect': 'Deselect month',
  'toolbar.back': 'Back',
  'toolbar.selected': { one: '{n} selected', other: '{n} selected' },
  'toolbar.clearSelection': 'Clear selection',
  'view.loadFailed': 'Could not load photos: {error}',
  'view.loadingPhotos': 'Loading photos…',
  'view.noPhotos': 'No photos.',
  'years.label': 'Years',

  'albums.title': 'Albums',
  'albums.count': { one: '{n} album', other: '{n} albums' },
  'albums.loadFailed': 'Could not load albums: {error}',
  'albums.loading': 'Loading albums…',
  'albums.none': 'No albums.',
  'albums.untitled': 'Untitled album',
  'albums.shared': 'shared',
  'albums.sharedBy': 'Shared by {name}',
  'albums.sharedWithMe': 'shared with you',
  'albums.filter': 'Show albums',
  'albums.filter.all': 'All',
  'albums.filter.mine': 'Mine',
  'albums.filter.shared': 'Shared with me',
  'albums.addAll': 'Add whole album to basket',
  'people.title': 'People',
  'people.count': { one: '{n} named person', other: '{n} named people' },
  'people.search': 'Search by name',
  'people.loadFailed': 'Could not load people: {error}',
  'people.loading': 'Loading people…',
  'people.none': 'No named people. Name people in the Immich web app.',
  'people.addAll': 'Add all photos to basket',
  'places.title': 'Places',
  'places.count': { one: '{n} city', other: '{n} cities' },
  'places.search': 'Search city or country',
  'places.loadFailed': 'Could not load places: {error}',
  'places.loading': 'Loading places…',
  'places.none': 'The photos have no location data.',
  'places.addAll': 'Add all to basket',

  'update.title': 'Updates',
  'update.version': 'Version {version}',
  'update.auto': 'Check for updates automatically at startup and once a day',
  'update.checkNow': 'Check now',
  'update.checking': 'Checking for updates…',
  'update.upToDate': 'You have the latest version.',
  'update.lastChecked': 'Last checked {time}.',
  'update.available': 'Version {version} is available.',
  'update.whatsNew': "What's new?",
  'update.updateNow': 'Update now',
  'update.later': 'Later',
  'update.downloading': 'Downloading version {version}… {percent}%',
  'update.ready': 'Version {version} is ready to install. It will also be installed when you close the app.',
  'update.restart': 'Restart and update',
  'update.checkError': 'Could not check for updates: {error}',
  'update.downloadError': 'Could not download the update: {error}',
  'update.retry': 'Try again',
  'update.unsupported': 'Updates are available in the installed Windows app.',
  'update.releaseNotes': 'Release notes',
  'update.download': 'Download',
  'settings.raw': 'RAW photos: convert to JPG?',
  'settings.rawAsk': 'Ask',
  'settings.rawYes': 'Yes, convert to JPG',
  'settings.rawNo': 'No, keep the RAW file',
  'settings.rawHint': 'Photobook and other apps usually cannot open camera RAW files (NEF, CR2, ARW, DNG…).',
  'raw.promptTitle': { one: '1 RAW photo ({formats})', other: '{n} RAW photos ({formats})' },
  'raw.promptText': 'Other apps usually cannot open RAW files. Convert them to JPG?',
  'raw.convert': 'Convert to JPG',
  'raw.keep': 'Keep RAW',
  'raw.remember': 'Remember my choice',
  'raw.settingHint': 'You can change this in Settings under RAW photos.',
  'raw.convertedToast': { one: 'A RAW photo was converted to JPG.', other: '{n} RAW photos were converted to JPG.' },
  'raw.badgeConverted': 'Converted from {format} to JPG',
  'raw.badgeKept': 'Original {format} file',
  'err.rawNoJpeg': 'No image to make a JPG from was found in the RAW file. To download the original RAW file, set RAW photos to No in Settings.',
  'notes.title': "What's new",
  'notes.updated': 'Updated to version {version}',
  'notes.seeWhatsNew': "See what's new",
  'notes.dismiss': 'Dismiss',
  'notes.installed': 'Installed version {version}',
  'notes.version': 'Version {version}',
  'notes.current': 'Installed',
  'notes.unreleased': 'Unreleased changes',
  'notes.englishOnly': 'The release notes are in English.',
  'notes.loading': 'Loading…',
  'notes.none': 'No release notes available.',

  'preview.inBasket': 'In basket',
  'preview.close': 'Close'
}

const dicts: Record<Lang, Record<MsgKey, Entry>> = { fi, en }

let current: Lang = 'en'

export function setLang(lang: Lang): void {
  current = lang
}

export function getLang(): Lang {
  return current
}

/** Language from the system locale: Finnish for a Finnish system, otherwise English. */
export function langFromLocale(locale: string | undefined | null): Lang {
  const code = (locale ?? '').toLowerCase().split(/[-_]/)[0]
  return (LANGS as string[]).includes(code) ? (code as Lang) : 'en'
}

export function resolveLang(pref: LangPref | undefined, systemLocale: string | undefined | null): Lang {
  return pref && pref !== 'auto' ? pref : langFromLocale(systemLocale)
}

/** Locale used for formatting dates. */
export function dateLocale(): string {
  return current === 'fi' ? 'fi-FI' : 'en-GB'
}

export function t(key: MsgKey, vars?: Record<string, string | number>): string {
  const entry = dicts[current][key] ?? fi[key]
  const text = typeof entry === 'string' ? entry : vars?.n === 1 ? entry.one : entry.other
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (vars && name in vars ? String(vars[name]) : m))
}
