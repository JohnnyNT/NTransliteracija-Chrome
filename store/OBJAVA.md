# Објава у Chrome веб-продавници

Овде је све што треба за објаву додатка у Chrome веб-продавници (Chrome Web Store): редослед корака и готови текстови за поља која се попуњавају. Текстови су на српском и на енглеском, јер продавница приказује оба језика.

Изглед контролне табле се повремено мења, па неко поље може да се зове мало другачије него овде.

## Шта је већ спремно

| Шта | Где је |
|---|---|
| Пакет за слање (zip) | `dist/ntransliteracija-chrome-<верзија>-za-chrome-web-store.zip`, прави га `npm run package` |
| Иконица 128 × 128 | `store/slike/ikonica-128.png` (иста је и у пакету) |
| Слике екрана, 1280 × 800, на српском | `store/slike/sr/1.png` до `4.png` |
| Слике екрана, 1280 × 800, на енглеском | `store/slike/en/1.png` до `4.png` |
| Мала промотивна слика, 440 × 280 | `store/slike/promo-440x280.png` |
| Велика промотивна слика, 1400 × 560 | `store/slike/marquee-1400x560.png` |
| Изјава о приватности | `PRIVATNOST.md`, и иста као веб-страна `store/privatnost.html` |

Сајт, вести и људи на сликама су измишљени, а текст на њима је пресловио сам додатак.

## Шта остаје теби

Ово може само власник налога:

1. Отвори налог програмера и плати једнократну таксу.
2. Постави изјаву о приватности на јавну адресу.
3. Пошаљи пакет, попуни поља текстовима одоздо и пошаљи на преглед.

## Кораци

### 1. Налог програмера

1. Отвори https://chrome.google.com/webstore/devconsole и пријави се Google налогом са којим желиш да објављујеш.
2. Google наплаћује једнократну таксу за регистрацију (5 америчких долара у тренутку писања овог упутства).
3. На Google налогу мора да буде укључена потврда у два корака (2-Step Verification), иначе објава није дозвољена.
4. На картици **Account** упиши име издавача (на пример „Никола Томић“) и потврди имејл адресу за контакт. Та адреса се види у продавници.
5. За кориснике из Европске уније продавница тражи изјаву да ли си трговац (trader) или ниси. Бесплатан додатак који објављује приватно лице по правилу је „non-trader“, али ту изјаву дајеш ти.

### 2. Изјава о приватности на јавној адреси

Продавница тражи адресу на којој пише како додатак поступа са подацима. Имаш два начина:

- Постави фајл `store/privatnost.html` на свој сајт, на пример на `https://ntransliterate.dzoni.net/privatnost.html`.
- Или, када репозиторијум постане јаван, употреби адресу `https://github.com/JohnnyNT/NTransliteracija-Chrome/blob/main/PRIVATNOST.md`.

### 3. Слање пакета

1. У контролној табли кликни **New item** (или **Add new item**).
2. Изабери фајл `ntransliteracija-chrome-<верзија>-za-chrome-web-store.zip`. То је пакет у коме је `manifest.json` на врху. Други zip, без „za-chrome-web-store“ у називу, служи само за ручну пробу.

Назив и кратак опис продавница чита из пакета, на оба језика, па се не уписују ручно:

- српски: „НТранслитерација - Из латинице у Ћирилицу“
- енглески: „NTransliteracija - Serbian Latin to Cyrillic“

### 4. Картица Store listing

Основни језик је српски. Енглеске текстове и слике додајеш тако што у падајућој листи језика изабереш English.

| Поље | Шта уписати |
|---|---|
| Description | текст из одељка „Опис“ одоздо, за сваки језик свој |
| Category | Tools (ако је нема, најближа је Accessibility) |
| Language | Serbian |
| Store icon | `store/slike/ikonica-128.png` |
| Screenshots | за српски `store/slike/sr/1.png` до `4.png`, за енглески `store/slike/en/1.png` до `4.png` |
| Small promo tile | `store/slike/promo-440x280.png` |
| Marquee promo tile | `store/slike/marquee-1400x560.png` (није обавезна) |
| Homepage URL | `https://ntransliterate.dzoni.net/` |
| Support URL | може да остане празно; када репозиторијум буде јаван: `https://github.com/JohnnyNT/NTransliteracija-Chrome/issues` |
| Mature content | No |

### 5. Картица Privacy practices

Ова поља се попуњавају на енглеском, јер их читају прегледачи из Google-а. Текстови су у одељку „Приватност“ одоздо.

### 6. Картица Distribution

- Payments: **Free**
- Visibility: **Public**
- Regions: **All regions**

### 7. Слање на преглед

Кликни **Submit for review**. Преглед обично траје од једног до неколико дана, а понекад и дуже. Додаци који могу да раде на свим сајтовима прегледају се пажљивије. Овај додатак ту дозволу не тражи при инсталацији, него тек када је корисник сам затражи, и то је објашњено у текстовима одоздо.

Ако Google одбије објаву, у имејлу наводи разлог. Тај разлог проследи, па се исправља оно што траже.

### 8. Свака следећа верзија

1. Повећај број верзије у `package.json`.
2. Покрени `npm run package`.
3. У контролној табли отвори додатак, кликни **Package**, па **Upload new package**, и поново пошаљи на преглед.

## Опис

### Српски

```
НТранслитерација пресловљава српски текст на веб-странама са латинице на ћирилицу и обрнуто. Довољан је један клик.

ШТА РАДИ
• Цела страна: клик на дугме додатка (или Alt+Shift+L) и цела страна је у другом писму. Још један клик враћа оригинал.
• Само део текста: означите текст, десни клик, „Преслови означени текст“ (или Alt+Shift+S). Ради и у пољима у која сами куцате.
• Сам препознаје писмо: латиницу пребацује у ћирилицу, а ћирилицу у латиницу.
• Памти сајт: када пресловите целу страну, тај сајт се убудуће сам приказује у изабраном писму, на свим својим странама.
• Не квари оно што није српски: енглеске реченице и речи, веб-адресе, имејл адресе, мерне јединице и римски бројеви остају какви јесу. Ко жели да се пресловљава баш све, то може да укључи у подешавањима.
• Зна за изузетке: „инјекција“, „конјункција“, „Танјуг“, „надживети“ и сличне речи пресловљава исправно.
• Не дира поља у која куцате ни програмски кôд на странама.

ПРИВАТНОСТ
Све се ради у вашем прегледачу. Додатак ништа не шаље на интернет и не прикупља податке. Нема налога, огласа ни праћења. Дозволу за сајт Chrome тражи тек када први пут пресловите целу страну на њему, и само за тај сајт.

ПОДЕШАВАЊА
Подешавања су на српском, а једним кликом могу да се пребаце на енглески. Тамо можете да искључите препознавање страних речи, да искључите памћење сајтова и да видите и уклоните запамћене сајтове.

ШТА ТРЕБА ЗНАТИ
Додатак нема речник свих имена на свету, па се понеко страно име преслови слово по слово. Текст писан без квачица („sta“ уместо „šta“) остаје без њих.

БЕСПЛАТНО И СЛОБОДНО
Додатак је бесплатан, а програмски кôд је јавно власништво. Аутор је Никола Томић. Постоји и веб апликација: https://ntransliterate.dzoni.net/
```

### Енглески

```
NTransliteracija converts Serbian text on web pages from Latin to Cyrillic script and back. One click is enough.

WHAT IT DOES
• The whole page: click the extension's button (or press Alt+Shift+L) and the whole page is in the other script. Click again to restore the original.
• Only a part of the text: select it, right-click, "Transliterate the selected text" (or press Alt+Shift+S). This also works in the fields you type in.
• Detects the script by itself: Latin becomes Cyrillic, and Cyrillic becomes Latin.
• Remembers a site: once you convert a whole page, that site shows up in the chosen script by itself from then on, on all of its pages.
• Leaves alone what is not Serbian: English sentences and words, web and email addresses, units and Roman numerals stay as they are. If you want everything converted, you can turn that on in the settings.
• Knows the exceptions: words such as "injekcija", "konjunkcija", "Tanjug" and "nadživeti" are converted correctly.
• Does not touch the fields you type in or program code on pages.

PRIVACY
Everything happens in your browser. The extension sends nothing to the internet and collects no data. There are no accounts, ads or tracking. Chrome asks for permission for a site only the first time you convert a whole page on it, and only for that site.

SETTINGS
The settings page is in Serbian and can be switched to English with one click. There you can turn off the recognition of foreign words, turn off remembering sites, and see and remove the remembered sites.

GOOD TO KNOW
The extension has no dictionary of every name in the world, so some foreign names are converted letter by letter. Text written without diacritics ("sta" instead of "šta") stays without them.

FREE AND OPEN
The extension is free and its code is in the public domain. The author is Nikola Tomić. There is also a web app: https://ntransliterate.dzoni.net/
```

## Приватност

### Single purpose

```
Transliterates Serbian text on web pages between the Latin and Cyrillic scripts, for the whole page or for the selected text.
```

### Permission justification

**activeTab**

```
Lets the extension convert the text of the page the user is looking at, at the moment the user clicks the toolbar button, uses the keyboard shortcut or picks the context menu item. Access is limited to that tab.
```

**scripting**

```
Used to run the extension's own bundled content script in the page, which replaces Serbian Latin text with Cyrillic (or the reverse), and to register that same script for the sites the user asked to be remembered. No remote code is loaded.
```

**contextMenus**

```
Adds "Transliterate the selected text" and "Transliterate the whole page" to the right-click menu of a page, and a link to the author's web app to the menu of the toolbar button.
```

**storage**

```
Stores the user's settings (two switches and the language of the settings page), the list of sites the user chose to always show in a given script, and the sites where the user refused the permission. Everything is kept locally with chrome.storage.local and is never sent anywhere.
```

**Host permission** (за `*://*/*`, која је у пакету необавезна дозвола)

```
The host permission is optional and is never granted at installation. When the user converts a whole page for the first time on a site, the extension asks for access to that one site, so that the site can be shown in the chosen script automatically on later visits. On the settings page the user may instead allow all sites at once, to avoid being asked site by site. If the user refuses, the extension still works on a click through activeTab.
```

### Remote code

Изабери **No, I am not using remote code**.

### Data usage

Моја препорука је да овде означиш само **Website content**. Додатак чита текст стране да би га пресловио. То ради искључиво у прегледачу и ништа не шаље, али Google у својим правилима каже да се обрада података пријављује и када остаје на уређају. Остале ставке остају неозначене: додатак не зна ко је корисник, не чита лозинке, поруке ни локацију и не прати шта корисник отвара.

Затим се потврђују све три изјаве, и све три су тачне за овај додатак:

- подаци се не продају нити уступају трећим лицима;
- подаци се не користе за сврхе које немају везе са наменом додатка;
- подаци се не користе за процену кредитне способности.

Ове изјаве потписујеш ти, па их прочитај пре него што их потврдиш.

### Privacy policy URL

Адреса из корака 2.
