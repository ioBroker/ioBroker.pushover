![Logo](admin/pushover.png)
# ioBroker.pushover

![Number of Installations](http://iobroker.live/badges/pushover-installed.svg)
![Number of Installations](http://iobroker.live/badges/pushover-stable.svg)
[![NPM version](http://img.shields.io/npm/v/iobroker.pushover.svg)](https://www.npmjs.com/package/iobroker.pushover)

![Test and Release](https://github.com/ioBroker/iobroker.pushover/workflows/Test%20and%20Release/badge.svg)
[![Translation status](https://weblate.iobroker.net/widgets/adapters/-/pushover/svg-badge.svg)](https://weblate.iobroker.net/engage/adapters/?utm_source=widget)
[![Downloads](https://img.shields.io/npm/dm/iobroker.pushover.svg)](https://www.npmjs.com/package/iobroker.pushover)

[Pushover](https://pushover.net) is a service of Pushover, LLC (formerly Superblock, LLC), a private, independently financed software development company based out of Chicago, Illinois. **This ioBroker adapter is not written or supported by Pushover, LLC**.

## Documentation

[🇺🇸 Documentation](./docs/en/README.md)

[🇩🇪 Dokumentation](./docs/de/README.md)

## Messages for scripts and AI agents

`sendTo('pushover.0', 'help', {})` answers `{ help, commands }`: a description of all messages (`send`, `glances` ...)
with their parameters and answers for AI agents (e.g. ioBroker.pi-agent) and script authors, and the list of all
commands with `write` (whether the command has an effect, e.g. sends a message).

## Sentry

**This adapter uses Sentry libraries to automatically report exceptions and code errors to the developers.** For more details and for information how to disable the error reporting see [Sentry-Plugin Documentation](https://github.com/ioBroker/plugin-sentry#plugin-sentry)! Sentry reporting is used starting with js-controller 3.0.

## Changelog

<!--
	Placeholder for the next version (at the beginning of the line):
	### **WORK IN PROGRESS**
-->
### **WORK IN PROGRESS**
* (@GermanBluefox) Added the end-to-end encryption of Pushover (E2EE): with a key in the settings (or `e2eeKey` in the message) text, title and link are encrypted, so that only the Pushover apps can read them (#610)
* (@Brainbug01) Added: the group or user key and the token can be selected from the central credential storage of the admin (`Settings` -> `Credentials`) (#665)
* (@Brainbug01) Adapter requires admin >= 7.9.0 now (the first version with the credential storage)
* (@GermanBluefox) Updated packages
* (@GermanBluefox) Added the missing translations of the Blockly blocks and of the settings (incl. Ukrainian)
* (@GermanBluefox) Fixed: a picture from the ioBroker files without content is answered with a clear error

### 6.3.0 (2026-11-23)
* (@GermanBluefox) Added the full-name standard command of the shared catalog `message.send` (`{text, recipient?, title?, file?, priority?}`, one picture as `{data, contentType}`, data URL, `iobfile://` or URL; answers `{ok, sent}` or `{error, reason}`); `send` keeps its answer
* (@GermanBluefox) The message `send` also takes `text` and `recipient` (= `device`), the names of the shared catalog of message commands, and answers a double message with `{error, reason: "DUPLICATE"}`
* (@GermanBluefox) Fixed: the message `send` with `user` and `token` answers the error in `error` like the other messages (`err` is kept)
* (@GermanBluefox) Fixed: the message `send` answers the text of a network error instead of an empty `error` object

### 6.2.0 (2026-11-19)
* (@GermanBluefox) Added the message `help`: a description of all messages for AI agents (e.g. pi-agent), and `common.supportedMessages.help`

### 6.1.0 (2026-09-23)
* (BenAhrdt) Added support for the system notifications (notification-manager)
* (BenAhrdt) `user` and `token` can be overwritten per message
* (BenAhrdt) Unsupported commands are answered with the command name instead of `send`
* (@GermanBluefox) Invalid notifications are rejected instead of crashing the message handler
* (@GermanBluefox) Fixed: empty `title`/`sound`/`priority` (e.g. from Blockly) fall back to the instance settings again, an explicit priority 0 is kept
* (@GermanBluefox) Added documentation and tests for the system notifications

### 6.0.1 (2026-08-18)
* (@GermanBluefox) Blockly migrated to TypeScript
* (@GermanBluefox) Dropped support for Node.js lower than 22

### 5.0.0 (2026-03-12)
* (@GermanBluefox) Updated packages
* (@GermanBluefox) Dropped support for node 18
* (@GermanBluefox) Migrated to TypeScript
* (@GermanBluefox) Added the lowest priority to messages

Older changes: [CHANGELOG_OLD.md](CHANGELOG_OLD.md)

## License

The MIT License (MIT)

Copyright (c) 2014-2026 bluefox <dogafox@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
