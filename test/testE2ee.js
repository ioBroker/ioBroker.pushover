const assert = require('node:assert');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const path = require('node:path');
const zlib = require('node:zlib');
const { decryptField, encryptField, encryptMessage, parseE2eeKey } = require('../build/e2ee');

const buildDir = path.join(__dirname, '../build');
const mainPath = require.resolve('../build/main');

const KEY_HEX = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
const KEY = Buffer.from(KEY_HEX, 'hex');
const OTHER_KEY_HEX = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

/** Decrypts as the Pushover apps do, without the module of the adapter: Base64 of IV + ciphertext + HMAC */
function decryptByHand(encrypted, key) {
    const data = Buffer.from(encrypted, 'base64');
    const iv = data.subarray(0, 16);
    const ciphertext = data.subarray(16, data.length - 32);
    const hmac = data.subarray(data.length - 32);
    assert.ok(hmac.equals(crypto.createHmac('sha256', key).update(iv).update(ciphertext).digest()), 'HMAC');
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    return zlib.gunzipSync(Buffer.concat([decipher.update(ciphertext), decipher.final()])).toString('utf8');
}

describe('e2ee', () => {
    it('takes the key as 64 hex characters', () => {
        assert.ok(parseE2eeKey(KEY_HEX).equals(KEY));
        assert.ok(parseE2eeKey(KEY_HEX.toUpperCase()).equals(KEY));
        assert.ok(parseE2eeKey(` ${KEY_HEX.slice(0, 32)} ${KEY_HEX.slice(32)} `).equals(KEY));
        for (const wrong of [KEY_HEX.slice(1), `${KEY_HEX}0`, `x${KEY_HEX.slice(1)}`, '', undefined, 42]) {
            assert.strictEqual(parseE2eeKey(wrong), null, String(wrong));
        }
    });

    it('encrypts as Pushover describes it: GZIP, AES-256-CBC, HMAC-SHA256 over IV + ciphertext, Base64', () => {
        const text = 'Hällo – 🚨 Alarm im Keller';
        const iv = Buffer.alloc(16, 7);
        const encrypted = encryptField(text, KEY, iv);
        const data = Buffer.from(encrypted, 'base64');
        assert.strictEqual(data.toString('base64'), encrypted, 'standard Base64');
        assert.ok(data.subarray(0, 16).equals(iv), 'IV first');
        assert.strictEqual((data.length - 16 - 32) % 16, 0, 'whole AES blocks');
        assert.strictEqual(decryptByHand(encrypted, KEY), text);
        assert.strictEqual(decryptField(encrypted, KEY), text);
    });

    it('uses a new IV for every field', () => {
        assert.notStrictEqual(encryptField('same', KEY), encryptField('same', KEY));
    });

    it('does not decrypt with another key', () => {
        assert.throws(() => decryptField(encryptField('secret', KEY), parseE2eeKey(OTHER_KEY_HEX)), /Wrong key/);
    });

    it('encrypts message, title, url and url_title and sets encrypted: 1', () => {
        const message = { message: 'm', title: 't', url: 'https://x', url_title: 'u', sound: 'siren', priority: 1 };
        encryptMessage(message, KEY);
        assert.strictEqual(message.encrypted, 1);
        assert.deepStrictEqual(
            ['message', 'title', 'url', 'url_title'].map(field => decryptField(message[field], KEY)),
            ['m', 't', 'https://x', 'u'],
        );
        assert.strictEqual(message.sound, 'siren');
        assert.strictEqual(message.priority, 1);
    });

    it('leaves empty fields empty', () => {
        const message = { message: 'm', title: '' };
        encryptMessage(message, KEY);
        assert.strictEqual(message.title, '');
        assert.ok(!('url' in message));
    });
});

/** The adapter with a fake adapter core and a fake Pushover client; `pushed` gets the messages as they go to it */
function createAdapter(config, sent, pushed) {
    class FakeAdapter extends EventEmitter {
        constructor() {
            super();
            this.config = { user: 'user1', token: 'token1', title: 'ioBroker', ...config };
            this.log = { debug() {}, info() {}, warn() {}, error() {} };
        }
        sendTo(from, command, message) {
            sent.push({ command, message });
        }
        setStateChangedAsync() {
            return Promise.resolve();
        }
    }
    function FakePushover() {}
    FakePushover.prototype.send = (message, callback) => {
        pushed.push({ ...message });
        callback(null, '{"status":1}', { headers: {} });
    };

    const fakes = [];
    for (const [name, exports] of [
        ['@iobroker/adapter-core', { Adapter: FakeAdapter }],
        ['pushover-notifications', FakePushover],
    ]) {
        const filename = require.resolve(name, { paths: [buildDir] });
        require.cache[filename] = { id: filename, filename, loaded: true, exports };
        fakes.push(filename);
    }
    delete require.cache[mainPath];
    try {
        return require(mainPath)();
    } finally {
        for (const filename of [...fakes, mainPath]) {
            delete require.cache[filename];
        }
    }
}

/** Sends one message with the settings `config` and returns the answer and what went to Pushover */
async function sendWith(config, message, command = 'send') {
    const sent = [];
    const pushed = [];
    const adapter = createAdapter(config, sent, pushed);
    adapter.emit('message', { command, from: 'system.adapter.javascript.0', callback: { id: 1 }, message });
    for (let i = 0; i < 5; i++) {
        await new Promise(resolve => setImmediate(resolve));
    }
    return { answer: JSON.parse(JSON.stringify(sent[0]?.message ?? null)), pushed };
}

describe('end-to-end encryption of the messages', () => {
    it('encrypts the text fields with the key of the settings, the rest stays as it is', async () => {
        const { answer, pushed } = await sendWith(
            { e2eeKey: KEY_HEX },
            { message: 'Door open', url: 'https://cam', url_title: 'Camera', sound: 'siren', priority: 1 },
        );
        assert.deepStrictEqual(answer, { error: null, result: '{"status":1}' });
        assert.strictEqual(pushed[0].encrypted, 1);
        assert.strictEqual(decryptByHand(pushed[0].message, KEY), 'Door open');
        assert.strictEqual(decryptByHand(pushed[0].title, KEY), 'ioBroker', 'the title of the settings too');
        assert.strictEqual(decryptByHand(pushed[0].url, KEY), 'https://cam');
        assert.strictEqual(decryptByHand(pushed[0].url_title, KEY), 'Camera');
        assert.strictEqual(pushed[0].sound, 'siren');
        assert.strictEqual(pushed[0].priority, 1);
        assert.ok(!('e2eeKey' in pushed[0]));
    });

    it('encrypts message.send', async () => {
        const { answer, pushed } = await sendWith({ e2eeKey: KEY_HEX }, { text: 'Hello', title: 'T' }, 'message.send');
        assert.deepStrictEqual(answer, { ok: true, sent: 1 });
        assert.strictEqual(pushed[0].encrypted, 1);
        assert.strictEqual(decryptByHand(pushed[0].message, KEY), 'Hello');
        assert.strictEqual(decryptByHand(pushed[0].title, KEY), 'T');
    });

    it('sends unencrypted without a key', async () => {
        const { pushed } = await sendWith({ e2eeKey: '' }, { message: 'plain' });
        assert.strictEqual(pushed[0].message, 'plain');
        assert.ok(!('encrypted' in pushed[0]));
    });

    it('takes the key of the message before the key of the settings', async () => {
        const { pushed } = await sendWith({ e2eeKey: KEY_HEX }, { message: 'own key', e2eeKey: OTHER_KEY_HEX });
        assert.strictEqual(decryptByHand(pushed[0].message, Buffer.from(OTHER_KEY_HEX, 'hex')), 'own key');
        assert.ok(!('e2eeKey' in pushed[0]));
    });

    it('sends unencrypted with encrypted: 0 or false', async () => {
        for (const encrypted of [0, '0', false]) {
            const { pushed } = await sendWith({ e2eeKey: KEY_HEX }, { message: 'plain', encrypted });
            assert.strictEqual(pushed[0].message, 'plain', String(encrypted));
            assert.ok(!('encrypted' in pushed[0]), String(encrypted));
        }
    });

    it('passes on what the sender encrypted himself, without the title of the settings', async () => {
        const own = encryptField('by the sender', KEY);
        const { pushed } = await sendWith({ e2eeKey: OTHER_KEY_HEX }, { message: own, encrypted: 1 });
        assert.strictEqual(pushed[0].message, own);
        assert.strictEqual(pushed[0].encrypted, 1);
        assert.ok(!pushed[0].title);
    });

    it('does not use the key of the settings for another user', async () => {
        for (const other of [{ user: 'user2' }, { user: 'user2', token: 'token2' }]) {
            const { pushed } = await sendWith({ e2eeKey: KEY_HEX }, { message: 'to someone else', ...other });
            assert.strictEqual(pushed[0].message, 'to someone else', JSON.stringify(other));
            assert.ok(!('encrypted' in pushed[0]), JSON.stringify(other));
        }
    });

    it('encrypts for another user with its own key', async () => {
        const { pushed } = await sendWith(
            {},
            { message: 'to someone else', user: 'user2', token: 'token2', e2eeKey: OTHER_KEY_HEX },
        );
        assert.strictEqual(pushed[0].encrypted, 1);
        assert.strictEqual(decryptByHand(pushed[0].message, Buffer.from(OTHER_KEY_HEX, 'hex')), 'to someone else');
        assert.ok(!('e2eeKey' in pushed[0]));
    });

    it('sends nothing with an invalid key of the message', async () => {
        let { answer, pushed } = await sendWith({ e2eeKey: KEY_HEX }, { message: 'x', e2eeKey: 'abc' });
        assert.match(answer.error, /^e2eeKey:/);
        assert.strictEqual(pushed.length, 0);
        ({ answer, pushed } = await sendWith({}, { message: 'x', user: 'u2', token: 't2', e2eeKey: 'abc' }));
        assert.match(answer.error, /^e2eeKey:/);
        assert.strictEqual(pushed.length, 0);
        ({ answer, pushed } = await sendWith({}, { text: 'x', e2eeKey: 'abc' }, 'message.send'));
        assert.strictEqual(answer.reason, 'BAD_REQUEST');
        assert.strictEqual(pushed.length, 0);
    });

    it('sends nothing with an invalid key in the settings, instead of sending it unencrypted', async () => {
        let { answer, pushed } = await sendWith({ e2eeKey: 'not a key' }, { message: 'x' });
        assert.match(answer.error, /E2EE key of the settings/);
        assert.strictEqual(pushed.length, 0);
        ({ answer, pushed } = await sendWith({ e2eeKey: 'not a key' }, { text: 'x' }, 'message.send'));
        assert.strictEqual(answer.reason, 'NOT_CONFIGURED');
        assert.strictEqual(pushed.length, 0);
    });
});
