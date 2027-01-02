![Logo](../../admin/pushover.png)

# ioBroker.pushover

## Konfiguration

1. Erstelle ein Konto auf [pushover.net](https://pushover.net/)
2. Erstelle eine neue Applikation
3. Konfiguriere das Applikations-Token und den Benutzer- oder Gruppenschlüssel in Deiner Pushover-Instanz

![Pushover configuration](./img/pushover-applications.png)

![API Token](./img/pushover-appkey.png)

![Gruppen- oder Benutzerschlüssel](./img/pushover-userkey.png)

Statt sie in der Instanz einzutragen, können Gruppen- oder Benutzerschlüssel und Token auch aus der zentralen Zugangsdatenverwaltung des Admins kommen (`Einstellungen` -> `Zugangsdaten`): Lege für jeden Wert Zugangsdaten mit einem Schlüssel (nicht Login und Passwort) an und wähle sie unter „Zugangsdaten für den Gruppen- oder Benutzerschlüssel“ und „Zugangsdaten für das Token“ aus. Beide sind optional - ein Wert ohne Zugangsdaten wird aus dem Feld der Instanz genommen. Einen Benutzerschlüssel, den mehrere Pushover-Instanzen verwenden, musst Du so nur einmal pflegen. Werden ausgewählte Zugangsdaten geändert, gelöscht oder später angelegt, startet die Instanz neu.

## Usage

Push-Notifications mit dem JavaScript-Adapter zu versenden:

```javascript
// send notification to all instances of pushover adapter
sendTo('pushover', 'message body');

// send notification to specific instance of pushover adapter
sendTo('pushover.1', 'message body');

// To specify subject or other options
sendTo('pushover', {
    message:  'Test text', // mandatory - your text message
    title:    'SweetHome', // optional  - your message's title, otherwise your app's name is used
    sound:    'magic',     // optional  - the name of one of the sounds supported by device clients to override the user's default sound choice
                           //    pushover, bike, bugle, cashregister, classical, cosmic, falling,
                           //    gamelan, incoming, intermission, magic, mechanical, pianobar, siren,
                           //    spacealarm, tugboat, alien, climb, persistent, echo, updown, none
    priority: -1,          // optional
                           //    -1 to always send as a quiet notification,
                           //    1 to display as high-priority and bypass the user's quiet hours, or
                           //    2 to also require confirmation from the user
    token: 'API/KEY token' // optional
                           // add other than configured token to the call  
    url,                   // optional  - a supplementary URL to show with your message
    url_title,             // optional  - a title for your supplementary URL, otherwise just the URL is shown
    device,                // optional  - your user's device name to send the message directly to that device, rather than all of the user's devices
    timestamp,             // optional  - a Unix timestamp of your message's date and time to display to the user, rather than the time your message is received by our API
    html,                  // optional  - 1 to enable parsing of HTML formatting for bold, italic, underlined and font color
    monospace,             // optional  - 1 to display the message in monospace font
                           //    either html or monospace is allowed
    file:                  '/opt/picture.png', // optional - attachment 
    file:                  { name: '/opt/picture.png', data: fs.readFileSync('/opt/picture.png') }, // optional - attachment 
});

// Example for HTML format in the message
sendTo('pushover', {
    message: 'This message includes <b>bold</b>, <i>italic</i> and <u>underlined</u> text <font color=green>in</font> <font color=#ffa500>different</font> <font color=red>colors</font>.',
    html: 1
});

// Example for monospace font in the message
sendTo('pushover', {
    message: 'This message is in monospace font.',
    monospace: 1
});
```

## Ende-zu-Ende-Verschlüsselung (E2EE)

Pushover kann die Nachrichten Ende-zu-Ende verschlüsseln ([pushover.net/api#e2ee](https://pushover.net/api#e2ee)): Der
Text wird in ioBroker verschlüsselt, und nur die Pushover-Apps (iOS und Android) mit demselben Schlüssel können ihn
lesen - nicht die Server von Pushover. Trage den Schlüssel Deiner Pushover-Apps (64 Hex-Zeichen) in der Instanz unter
„Schlüssel für Ende-zu-Ende-Verschlüsselung (E2EE)“ ein. Ab dann werden Text, Titel und Link (`message`, `title`,
`url`, `url_title`) jeder Nachricht an den Benutzer oder die Gruppe der Instanz verschlüsselt; der Button „Testen“
verwendet den Schlüssel aus dem Formular. Ist der Schlüssel in den Einstellungen ungültig, wird keine Nachricht
gesendet (auch nicht unverschlüsselt).

Nicht verschlüsselt werden: das Bild (`file`), die übrigen Felder (`sound`, `priority`, `device`, ...) und Glances.
Eine Nachricht an einen anderen Benutzer (`user` in der Nachricht) wird nicht mit dem Schlüssel der Instanz
verschlüsselt, weil dessen Apps einen anderen Schlüssel haben - gib seinen Schlüssel mit `e2eeKey` an:

```javascript
// mit eigenem Schlüssel, z. B. für einen anderen Benutzer
sendTo('pushover', { message: 'Geheim', user: 'OTHER_USER_KEY', token: 'TOKEN', e2eeKey: '64 Hex-Zeichen' });

// diese Nachricht unverschlüsselt, obwohl ein Schlüssel in den Einstellungen steht
sendTo('pushover', { message: 'Nicht geheim', encrypted: 0 });
```

`encrypted: 1` bedeutet, dass das Skript die Felder selbst verschlüsselt hat: Die Nachricht wird unverändert weitergegeben.

## Systembenachrichtigungen

Der Adapter kann die Systembenachrichtigungen von ioBroker (z. B. "Adapter wurde zu oft neu gestartet"
oder "Festplatte läuft voll") über den Notification-Manager empfangen. Dazu wird die Pushover-Instanz
in der Konfiguration des Notification-Manager-Adapters ausgewählt. Die Nachricht enthält Name und
Beschreibung der Kategorie, den Host und die neueste Meldung jeder betroffenen Instanz.

## Glances

Mit Pushover Glances können dauerhaft sichtbare Informationen versendet werden. Diese können zum Beispiel auf einer Apple Watch dargestellt werden.

```javascript
sendTo('pushover', 'glances', {
    message:  'Test text',    // mandatory - (100 characters) - the main line of data, used on most screens
    title:    'SweetHome',    // optional  - (100 characters) - a description of the data being shown, such as "Widgets Sold"
    token:    'API/KEY token' // optional  - add other than configured token to the call  
    subtext:  'Second line',  // optional  - (100 characters) - a second line of data
    count:    3,              // optional  - (integer, may be negative) - shown on smaller screens; useful for simple counts
    percent:  90,             // optional  - (integer 0 through 100, inclusive) - shown on some screens as a progress bar/circle
    device:   'DEVICE_NAME',  // optional  - a user's device name to restrict messages to the widget on that device, otherwise leave blank to send messages to all available widgets of that user
});
```
