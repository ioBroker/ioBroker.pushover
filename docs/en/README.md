![Logo](../../admin/pushover.png)

# ioBroker.pushover

## Configuration

1. Create a new account on [pushover.net](https://pushover.net/)
2. Create a new application
3. Configure the application token and user token in your pushover instance

![Pushover configuration](./img/pushover-applications.png)

![API Token](./img/pushover-appkey.png)

![Group or User Token](./img/pushover-userkey.png)

Instead of entering them in the instance, the group or user key and the token can also come from the central credential storage of the admin (`Settings` -> `Credentials`): create a credential with a key (not login and password) for each of them and select it in "Credential for the group or user key" and "Credential for the token". Each one is optional - a key without credential is taken from the field of the instance. A user key which is used by several pushover instances has to be stored only once. When a selected credential is changed, deleted or created later, the instance restarts.

## Usage

Send notification by using the JavaScript adapter:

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

## End-to-end encryption (E2EE)

Pushover can encrypt the messages end-to-end ([pushover.net/api#e2ee](https://pushover.net/api#e2ee)): the text is
encrypted in ioBroker, and only the Pushover apps (iOS and Android) with the same key can read it - not the servers of
Pushover. Enter the key of your Pushover apps (64 hex characters) in "Key for end-to-end encryption (E2EE)" of the
instance. From then on the text, the title and the link (`message`, `title`, `url`, `url_title`) of every message
to the user or group of the instance are encrypted; the "Test" button uses the key of the form. If the key in the
settings is invalid, no message is sent (not even unencrypted).

Not encrypted are: the picture (`file`), the other fields (`sound`, `priority`, `device`, ...) and Glances. A message
to another user (`user` in the message) is not encrypted with the key of the instance, because the apps of this user
have another key - give its key with `e2eeKey`:

```javascript
// with its own key, e.g. for another user
sendTo('pushover', { message: 'Secret', user: 'OTHER_USER_KEY', token: 'TOKEN', e2eeKey: '64 hex characters' });

// this message unencrypted, although a key is in the settings
sendTo('pushover', { message: 'Not secret', encrypted: 0 });
```

`encrypted: 1` means that the script encrypted the fields itself: the message is passed on unchanged.

## System notifications

The adapter can receive the system notifications of ioBroker (e.g. "adapter was restarted too often"
or "disk is running full") via the notification-manager. Select the pushover instance in the configuration
of the notification-manager adapter. The message contains the name and description of the category,
the host and the newest message of each affected instance.

## Glances

With Pushover's Glances, you can push small bits of data directly to a constantly-updated screen, 
referred to as a widget, such as a complication on your smartwatch or a widget on your phone's lock screen.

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
