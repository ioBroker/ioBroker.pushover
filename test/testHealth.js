const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const path = require('node:path');
const { healthFindings } = require('../build/health');

const buildDir = path.join(__dirname, '../build');
const mainPath = require.resolve('../build/main');

const KEY_HEX = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';

/** Puts a fake module into the require cache as the build would resolve it */
function fakeModule(name, exports) {
    const filename = require.resolve(name, { paths: [buildDir] });
    require.cache[filename] = { id: filename, filename, loaded: true, exports };
    return filename;
}

/** The adapter with a fake adapter core and a fake Pushover client that answers `pushover.result` */
function createAdapter(answers, pushover) {
    class FakeAdapter extends EventEmitter {
        constructor() {
            super();
            this.config = { user: 'user1', token: 'token1', e2eeKey: '' };
            this.log = { debug() {}, info() {}, warn() {}, error() {} };
        }
        sendTo(from, command, message) {
            answers.push({ command, message });
        }
        setStateChangedAsync() {
            return Promise.resolve();
        }
    }
    function FakePushover() {}
    FakePushover.prototype.send = (message, callback) => {
        pushover.error ? callback(pushover.error) : callback(null, pushover.result, { headers: {} });
    };

    const fakes = [
        fakeModule('@iobroker/adapter-core', { Adapter: FakeAdapter }),
        fakeModule('pushover-notifications', FakePushover),
    ];
    delete require.cache[mainPath];
    try {
        return require(mainPath)();
    } finally {
        for (const filename of [...fakes, mainPath]) {
            delete require.cache[filename];
        }
    }
}

describe('Findings for the system health of admin', () => {
    it('reports nothing while all is well', () => {
        assert.deepStrictEqual(healthFindings({ e2eeKey: '', sendError: null }), []);
        assert.deepStrictEqual(healthFindings({ e2eeKey: KEY_HEX, sendError: null }), []);
    });

    it('reports an E2EE key of the settings that is no key', () => {
        const [finding] = healthFindings({ e2eeKey: KEY_HEX.slice(1), sendError: null });
        assert.deepStrictEqual([finding.check, finding.severity, finding.lens], ['e2eeKeyInvalid', 'error', 'config']);
        for (const texts of [finding.title, finding.message]) {
            assert.strictEqual(Object.keys(texts).length, 11);
            assert.ok(Object.values(texts).every(text => text && !text.includes('%s') && text.length <= 500));
        }
    });

    it('reports a failed message with its error, in every language', () => {
        const [finding] = healthFindings({
            e2eeKey: '',
            sendError: { error: 'application token is invalid', ts: Date.now() },
        });
        assert.deepStrictEqual([finding.check, finding.severity, finding.lens], ['sendFailed', 'error', 'config']);
        assert.strictEqual(Object.keys(finding.title).length, 11);
        assert.strictEqual(Object.keys(finding.message).length, 11);
        for (const text of Object.values(finding.message)) {
            assert.ok(text.endsWith('application token is invalid') && !text.includes('%s'), text);
        }
    });

    it('answers getHealth: a failed message until the next one is sent', async () => {
        const answers = [];
        const pushover = { result: '{"status":0,"token":"invalid","errors":["application token is invalid"]}' };
        const adapter = createAdapter(answers, pushover);
        const ask = () => {
            answers.length = 0;
            adapter.emit('message', { command: 'getHealth', from: 'system.adapter.admin.0', callback: { id: 1 } });
            return answers[0].message;
        };
        const send = async message => {
            adapter.emit('message', { command: 'send', from: 'system.adapter.javascript.0', message });
            await new Promise(resolve => setImmediate(resolve));
        };

        assert.deepStrictEqual(ask(), []);
        await send({ message: 'one' });
        const [finding] = ask();
        assert.strictEqual(finding.check, 'sendFailed');
        assert.ok(finding.message.en.endsWith(': application token is invalid'), finding.message.en);

        // a message to another user says nothing about the user of the settings
        pushover.result = '{"status":1}';
        await send({ message: 'two', user: 'user2' });
        assert.strictEqual(ask().length, 1);

        await send({ message: 'three' });
        assert.deepStrictEqual(ask(), []);

        // a network error
        pushover.error = new Error('getaddrinfo EAI_AGAIN api.pushover.net');
        await send({ message: 'four' });
        assert.ok(ask()[0].message.en.endsWith(': getaddrinfo EAI_AGAIN api.pushover.net'));
    });
});
