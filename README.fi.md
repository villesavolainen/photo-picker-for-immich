<p align="center"><img src="resources/logo.svg" width="112" height="112" alt="Photo Picker for Immich -logo"></p>

# Photo Picker for Immich

*[In English](README.md)*

Työpöytäsovellus, jolla poimitaan kuvia omasta [Immich](https://immich.app)-kirjastosta ja raahataan **alkuperäiset tiedostot** suoraan toiseen työpöytäohjelmaan, esimerkiksi kuvakirjaohjelmaan, valokuvatilausohjelmaan tai taitto-ohjelmaan.

<p align="center"><a href="docs/demo/demo.mp4"><img src="docs/demo/demo.gif" width="960" alt="Esittely: Immich-kirjaston selaus, kuvien lisääminen koriin ja raahaus pienoiskorista kuvakirjaohjelmaan"></a></p>
<p align="center"><sub>50 sekunnin esittely (englanniksi). <a href="docs/demo/demo.mp4">Video täysilaatuisena</a>. Videon kuvakirjaohjelma on esimerkkisovellus.</sub></p>

## Mihin ongelmaan sovellus on tehty

Monet työpöytäohjelmat, erityisesti kuvakirja- ja valokuvatilausohjelmat, ottavat kuvat vastaan vain paikallisina tiedostoina: ne raahataan Resurssienhallinnasta tai valitaan kansiosta. Kun kuvat ovat Immich-palvelimella, niiden vieminen tällaiseen ohjelmaan on työlästä:

1. Kuvat etsitään Immichistä selaimessa.
2. Ne ladataan yksi kerrallaan tai zip-pakettina, joka pitää purkaa.
3. Ladatut tiedostot etsitään uudelleen Resurssienhallinnasta.
4. Vasta sitten ne raahataan ohjelmaan.

Kuvan raahaaminen suoraan Immichin verkkosivulta ei auta, koska mukana tulee pienennetty esikatselukuva tai pelkkä linkki, ei alkuperäinen tiedosto.

Photo Picker poistaa välivaiheet. Kirjastoa selataan samaan tapaan kuin Immichissä, kuvat kerätään **kuvakoriin**, ja sovellus lataa alkuperäiset tiedostot taustalla. Korista ne raahataan toiseen ohjelmaan oikeina tiedostoina, aivan kuin Resurssienhallinnasta.

## Ominaisuudet

- **Näkymät:** aikajana (kuukaudet ladataan vieritettäessä, vuoteen voi hypätä suoraan), albumit (omat ja muiden sinulle jakamat; suodatin *Kaikki / Omat / Jaettu minulle*, ja jaetuissa näkyy jakajan nimi), nimetyt ihmiset sekä paikat kaupungeittain.
- **Valinta:** klikkaus, Ctrl+klikkaus, Shift+klikkaus, *Valitse päivä*, *Valitse kuukausi*, Ctrl+A ja Esc. Koko albumin tai henkilön kuvat voi lisätä koriin yhdellä napilla.
- **Kuvakori:** lataa alkuperäiset kolme kerrallaan, näyttää edistymisen ja säilyy uudelleenkäynnistyksen yli. Kuvia voi myös raahata galleriasta koriin. Korin voi järjestää lisäysjärjestykseen tai kuvausajan mukaan, vanhin tai uusin ensin, ja kuvat raahataan ulos näkyvässä järjestyksessä.
- **Raahaus ulos:** yksittäisen kuvan, valitut tai kaikki valmiit voi raahata toiseen ohjelmaan. Vielä latautuvat jätetään pois, ja siitä kerrotaan. Raahatut kuvat himmennetään ja merkitään *Käytetty*-merkinnällä.
- **Pienoiskori:** **Ctrl+M** tai *Pienoiskori*-nappi pienentää sovelluksen kapeaksi palkiksi näytön oikeaan reunaan, ja palkki pysyy aina muiden ikkunoiden päällä. Kohdeohjelma voi olla koko näytön kokoisena palkin alla, ja kuvat raahataan palkista suoraan siihen. Palkkia voi siirtää ja leventää, ja sijainti muistetaan. Käytetyt kuvat voi piilottaa. Koko näkymään palataan yläreunan *Koko näkymä* -napista, Ctrl+M:llä, tuplaklikkaamalla missä tahansa palkissa tai tehtäväpalkista.
- **RAW-kuvat:** kameran RAW-tiedostot (NEF, CR2, CR3, ARW, DNG, RAF, ORF, RW2 ja muut) tunnistetaan korissa. Useimmat muut ohjelmat eivät avaa niitä, joten sovellus voi muuntaa ne JPG:ksi. Asetus *RAW-kuvat: muunnetaanko JPG:ksi?* on *Kysy* (oletus), *Kyllä* tai *Ei*. *Kysy*-asetuksella koriin tulee kysymys, kun RAW-kuvia lisätään ensimmäisen kerran, ja *Muista valinta* tallentaa vastauksen asetukseksi. Muunnetut kuvat merkitään *NEF → JPG*, ja muunnoksesta kerrotaan lyhyellä ilmoituksella. JPG on Immichin täysikokoinen kuva, jos palvelin on luonut sellaisen, ja muuten kameran RAW-tiedostoon tallentama täysikokoinen JPEG. Kuvan suunta ja kuvausaika säilyvät.
- **Esikatselu:** kaksoisklikkaus avaa kuvan, ja nuolinäppäimillä selataan.
- **Päivitä:** sivupalkin *Päivitä*-painike (tai **F5**) hakee uudet albumit ja kuvat palvelimelta ilman sovelluksen uudelleenkäynnistystä. Avoinna oleva albumi, henkilö tai paikka pysyy auki.
- **Automaattiset päivitykset:** sovellus tarkistaa uuden version aina käynnistyessään ja kerran päivässä, jos se on pitkään auki (tarkistuksen voi kytkeä pois) tai kun asetuksista valitaan *Tarkista nyt*. Kun uusi versio löytyy, yläreunaan tulee palkki, jossa on *Päivitä nyt* -nappi. Latauksen jälkeen *Käynnistä uudelleen ja päivitä* asentaa sen. Ladattu päivitys asennetaan myös, kun sovellus suljetaan. macOS:ssä sovellus kertoo uudesta versiosta ja antaa latauslinkin, mutta ei asenna päivitystä itse (ks. alla).
- **Mitä uutta:** päivityksen jälkeen sivupalkkiin tulee pieni muistutus, josta pääsee julkaisutietoihin. Mitään ei avaudu itsestään. Kaikkien versioiden julkaisutiedot löytyvät aina kohdasta *Asetukset → Päivitykset → Julkaisutiedot* tai klikkaamalla versionumeroa sivupalkin alareunassa. Julkaisutiedot ovat englanniksi.
- **Kielet:** suomi ja englanti. Sovellus käyttää käyttöjärjestelmän kieltä, ja jos sitä ei tueta, englantia. Kielen voi vaihtaa asetuksista.
- **Turvallisuus:** API-avain salataan käyttöjärjestelmän omalla salauksella, eikä se poistu sovelluksen pääprosessista; asetustiedosto on luettavissa vain omalla käyttäjätililläsi. Palvelimen osoitteen pitää käyttää HTTPS:ää (salaamaton HTTP käy vain paikalliseen osoitteeseen). Jos käyttöjärjestelmä ei tarjoa salausta (esim. Linux ilman keyringiä), avain tallennetaan salaamattomana ja sovellus näyttää siitä varoituksen. Pikkukuvat välimuistitetaan levylle (oletus 2 Gt).

Sovellus vain lukee Immichiä: se ei lataa palvelimelle, muokkaa eikä poista mitään. Videot jätetään pois.

## Käyttöönotto

1. Lataa sovellus [Releases-sivulta](../../releases):
   - **Windows:** `Photo-Picker-for-Immich-Setup-*.exe`. Aja se. Asennusohjelmaa ei ole allekirjoitettu. Jos Windows näyttää varoituksen "Windows suojasi tietokonettasi", valitse **Lisätietoja → Suorita silti**.
   - **macOS:** `Photo-Picker-for-Immich-*-mac.dmg` (sama sovellus Apple silicon- ja Intel-Maceille). Avaa se ja raahaa sovellus *Ohjelmat*-kansioon. Sovellusta ei ole allekirjoitettu Applen kehittäjätunnuksella, joten ensimmäisellä kerralla macOS ilmoittaa, ettei se voi tarkistaa sovellusta. Sulje ilmoitus, avaa **Järjestelmäasetukset → Tietosuoja ja turvallisuus** ja valitse Photo Picker for Immichin kohdalta **Avaa silti**.
2. Luo käyttäjän API-avain Immichissä (ohje alla).
3. Käynnistä sovellus ja anna Immich-palvelimen osoite ja API-avain.

Alkuperäiset kuvat ladataan oletuksena kansioon `Kuvat\Photo Picker` (macOS: `Kuvat/Photo Picker`). Kansion voi vaihtaa asetuksista.

### API-avain

Luo käyttäjän API-avain Immichissä: oma profiili → **Tilin asetukset → API-avaimet**. Lukuoikeudet riittävät:

- kuvat: `asset.read`, `asset.view`, `asset.download`
- albumit: `album.read`
- henkilöt: `person.read`
- käyttäjä: `user.read` (näyttää nimen sovelluksessa; ei pakollinen)

Tarkat oikeuksien nimet näkyvät Immichin avainnäkymässä. Sovellus on tehty Immich 3.x:lle ja testattu 3.4.2:n rajapintaa vasten.

## Tunnetut rajoitukset

- Tuetut alustat ovat Windows ja macOS. macOS-sovellusta ei ole allekirjoitettu: se pitää avata kerran **Avaa silti** -valinnalla, ja päivitykset ladataan ja asennetaan käsin (raahaa uusi sovellus *Ohjelmat*-kansioon vanhan tilalle). Päivityksen jälkeen macOS voi kysyä kerran, saako sovellus käyttää avainnippuun tallennettua avaintaan. Valitse *Salli aina*.
- macOS:ssä pienoiskoria siirretään yläosasta kuten Windowsissa. Koko näkymään palataan tuplaklikkaamalla yläosaa (tai mitä tahansa kohtaa korissa).
- Se, hyväksyykö kohdeohjelma HEIC-kuvat, riippuu ohjelmasta.
- Sovellus ei saa tietoa siitä, pudotettiinko kuva vai peruttiinko raahaus, joten kuva merkitään käytetyksi heti raahauksen alkaessa. Merkinnän saa pois klikkaamalla sitä tai napilla *Nollaa merkinnät*.
- Osa ohjelmista vain viittaa tiedostoihin eikä kopioi niitä. Säilytä korin kansio, kunnes projekti on valmis.

## Kehitys

Vaatii Node.js 22:n.

```bash
npm install
npm run dev          # käynnistää sovelluksen kehitystilassa
npm test             # testit mock-palvelinta vasten
npm run typecheck
npm run dist:win     # Windows-asennusohjelma kansioon dist/
npm run dist:mac     # macOS-.dmg kansioon dist/ (Macilla)
```

Käyttöliittymää voi kokeilla ilman oikeaa palvelinta mock-palvelimella: `node --experimental-strip-types test/mock-server.ts` (osoite `http://127.0.0.1:2283`, avain `test-key`).

Arkkitehtuuri ja käytännöt: [AGENTS.md](AGENTS.md).

## Julkaisut

GitHub Actions rakentaa Windows-asennusohjelman ja macOS-sovelluksen GitHubin Windows- ja Mac-koneilla ja julkaisee molemmat samassa julkaisussa (`.github/workflows/release.yml`):

- **Muutosloki:** jokainen käyttäjälle näkyvä muutos kirjataan [CHANGELOG.md](CHANGELOG.md)-tiedostoon *Unreleased*-otsikon alle samalla kun se tehdään.
- **Julkaisu:** *Actions → Release → Run workflow* `main`-haarassa ja versioksi esimerkiksi `1.1.0`. Tagin `v1.1.0` pushaaminen tekee saman. Työnkulku rakentaa Windows-asennusohjelman ja macOS-`.dmg`:n ja julkaisee ne automaattisesti. Julkaisutiedotteeseen tulevat muutoslokin *Unreleased*-kohdat, asennusohjeet ja linkki kaikkiin muutoksiin. Samat tiedot rakennetaan sovellukseen sen *Mitä uutta* -näkymää varten. Julkaisun jälkeen työnkulku siirtää kohdat uuden version alle `CHANGELOG.md`:ssä ja committaa sen `main`iin (tee pull ennen seuraavaa muutosta). Tähän menee noin 10 minuuttia. `package.json`ia ei tarvitse päivittää etukäteen.
- Jos *Unreleased* on tyhjä, julkaisuun tulee sen sijaan GitHubin muodostama muutoslista.
- Versio, jossa on pääte, esimerkiksi `1.1.0-beta.1`, julkaistaan esiversiona (pre-release). Asennetut sovellukset eivät päivity esiversioihin.
- Julkaisun voi tehdä myös GitHubissa (*Releases → Draft a new release*) uudella tagilla, jolloin asennusohjelma ja päivitystiedostot liitetään siihen. Jos kuvauksen jättää tyhjäksi, siihen täytetään muutoslokin tiedot.
- Asennetut Windows-sovellukset löytävät uuden version julkaisun `latest.yml`-tiedostosta ja Mac-sovellukset GitHubin uusimman julkaisun tiedoista, joten repositorion ja julkaisujen pitää olla julkisia.
- **Kokeiluversio ilman julkaisua:** *Actions → Release → Run workflow* ilman versiota. `.exe` ja `.dmg` löytyvät ajon *Artifacts*-osiosta.
- **Pull requestit** tarkistetaan ja rakennetaan molemmissa järjestelmissä (`.github/workflows/build.yml`). Dependabot avaa niitä haavoittuvista ja vanhentuneista riippuvuuksista; mitään ei yhdistetä eikä julkaista automaattisesti.

## Rakenne

| Polku | Sisältö |
| --- | --- |
| `src/main/immich.ts` | Immich-rajapinnan asiakas (ei riipu Electronista) |
| `src/main/basket.ts` | Kuvakori ja alkuperäisten latausjono |
| `src/main/thumbs.ts` | `immich://`-protokolla pikkukuville ja välimuisti |
| `src/main/settings.ts` | Asetukset ja salattu API-avain |
| `src/main/mini.ts` | Pienoiskori-ikkuna ja Ctrl+M |
| `src/main/updater.ts` | Sovelluspäivitykset GitHub-julkaisuista (`electron-updater`) |
| `src/main/raw.ts` | RAW-kuvien tunnistus ja muunnos JPG:ksi |
| `src/main/index.ts` | Pääikkuna, IPC ja raahaus ulos (`webContents.startDrag`) |
| `src/shared/i18n.ts` | Käännökset (englanti, suomi) |
| `src/preload/` | Käyttöliittymälle tarjottu `window.api` |
| `src/renderer/` | React-käyttöliittymä |
| `test/` | Testit ja mock-palvelin |

## Päivitys varhaisista testiversioista

Varhaiset testiversiot olivat nimeltään *Immich Desktop*. Photo Picker for Immichin asennus päivittää ne, ja asetukset, API-avain ja kori siirtyvät automaattisesti ensimmäisellä käynnistyksellä.

## Lisenssi

[PolyForm Noncommercial License 1.0.0](LICENSE.md). Sovellusta saa käyttää, muokata ja jakaa mihin tahansa ei-kaupalliseen tarkoitukseen, kuten henkilökohtaiseen käyttöön, harrastuksiin, opetukseen ja yleishyödyllisissä järjestöissä. Kaupallinen käyttö vaatii erillisen luvan tekijältä.
