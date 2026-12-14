const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const path = require('node:path');

const buildDir = path.join(__dirname, '../build');
const mainPath = require.resolve('../build/main');

/** Puts a fake module into the require cache as the build would resolve it */
function fakeModule(name, exports) {
    const filename = require.resolve(name, { paths: [buildDir] });
    require.cache[filename] = { id: filename, filename, loaded: true, exports };
    return filename;
}

/**
 * The adapter with a fake adapter core, whose credential storage holds `stored` (ID -> fields, missing ID = not
 * found), and a fake Pushover client. `clients` gets the user and token of every client which is created
 */
function createAdapter(config, stored) {
    const state = { clients: [], sent: [], errors: [], handlers: {}, unwatched: [], restarts: 0 };

    class FakeAdapter extends EventEmitter {
        constructor() {
            super();
            this.config = { user: 'user1', token: 'token1', ...config };
            this.log = { debug() {}, info() {}, warn() {}, error: text => state.errors.push(text) };
        }
        sendTo(from, command, message) {
            state.sent.push({ command, message });
        }
        setStateChangedAsync() {
            return Promise.resolve();
        }
        restart() {
            state.restarts++;
        }
    }
    const Credentials = {
        async getCredentials(_adapter, id) {
            if (!stored[id]) {
                throw new Error(`Credentials "${id}" not found. Maybe they were deleted in the admin UI.`);
            }
            return { id, name: id, type: 'custom', values: stored[id] };
        },
        async subscribeCredentials(_adapter, id, handler) {
            state.handlers[id] = handler;
            return async () => {
                state.unwatched.push(id);
            };
        },
    };
    function FakePushover(options) {
        state.clients.push({ user: options.user, token: options.token });
    }
    FakePushover.prototype.send = (_message, callback) => callback(null, '{"status":1}', { headers: {} });

    const fakes = [
        fakeModule('@iobroker/adapter-core', { Adapter: FakeAdapter, Credentials }),
        fakeModule('pushover-notifications', FakePushover),
    ];
    delete require.cache[mainPath];
    try {
        return { adapter: require(mainPath)(), state };
    } finally {
        for (const filename of [...fakes, mainPath]) {
            delete require.cache[filename];
        }
    }
}

/** Lets the pending promises of the adapter run */
const settle = () => new Promise(resolve => setImmediate(resolve));

function send(adapter, id) {
    adapter.emit('message', {
        command: 'send',
        from: 'system.adapter.javascript.0',
        callback: { id },
        message: { message: `test ${id}` },
    });
}

describe('credential storage', () => {
    it('takes user key and token from the credentials', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.user', credentialIdApp: 'system.credentials.token' },
            { 'system.credentials.user': { key: 'userC' }, 'system.credentials.token': { key: 'tokenC' } },
        );
        adapter.emit('ready');
        await settle();
        send(adapter, 1);
        assert.deepStrictEqual(state.clients, [{ user: 'userC', token: 'tokenC' }]);
        assert.deepStrictEqual(state.errors, []);
    });

    it('holds a message back until the credentials are read', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.user' },
            { 'system.credentials.user': { key: 'userC' } },
        );
        adapter.emit('ready');
        send(adapter, 1);
        assert.deepStrictEqual(state.sent, []);
        await settle();
        await settle();
        assert.deepStrictEqual(state.clients, [{ user: 'userC', token: 'token1' }]);
        assert.strictEqual(state.sent.length, 1);
    });

    it('holds back a message which arrives before ready, instead of sending with the hidden fields', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.user', credentialIdApp: 'system.credentials.token' },
            { 'system.credentials.user': { key: 'userC' }, 'system.credentials.token': { key: 'tokenC' } },
        );
        // js-controller subscribes the message box before it calls the ready handler
        send(adapter, 1);
        assert.deepStrictEqual(state.clients, []);
        adapter.emit('ready');
        await settle();
        await settle();
        assert.deepStrictEqual(state.clients, [{ user: 'userC', token: 'tokenC' }]);
        assert.strictEqual(state.sent.length, 1);
        assert.deepStrictEqual(Object.keys(state.handlers).sort(), [
            'system.credentials.token',
            'system.credentials.user',
        ]);
        assert.deepStrictEqual(state.errors, []);
    });

    it('keeps the field of the instance for a value without credential', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdApp: 'system.credentials.token' },
            { 'system.credentials.token': { key: 'tokenC' } },
        );
        adapter.emit('ready');
        await settle();
        send(adapter, 1);
        assert.deepStrictEqual(state.clients, [{ user: 'user1', token: 'tokenC' }]);
    });

    it('sends at once without credentials, as before', async () => {
        const { adapter, state } = createAdapter({}, {});
        adapter.emit('ready');
        send(adapter, 1);
        // the client is created synchronously - the message is not held back
        assert.deepStrictEqual(state.clients, [{ user: 'user1', token: 'token1' }]);
        await settle();
        assert.strictEqual(state.sent.length, 1);
    });

    it('does not fall back to the hidden field when the credential is missing', async () => {
        const { adapter, state } = createAdapter({ credentialIdUser: 'system.credentials.gone' }, {});
        adapter.emit('ready');
        await settle();
        send(adapter, 1);
        assert.deepStrictEqual(state.clients, []);
        assert.match(
            state.errors[0],
            /^Cannot read the credential "system\.credentials\.gone" for the group or user key: Credentials "system\.credentials\.gone" not found\. Maybe they were deleted in the admin UI$/,
        );
        assert.ok(state.errors.includes('Cannot send notification while not configured'));
    });

    it('reports a credential without key (login and password)', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdApp: 'system.credentials.login' },
            { 'system.credentials.login': { login: 'a', password: 'b' } },
        );
        adapter.emit('ready');
        await settle();
        assert.strictEqual(
            state.errors[0],
            'The credential "system.credentials.login" has no key. Select a credential with a key as token',
        );
    });

    it('watches a credential used for both values once, restarts on a change and stops watching on unload', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.both', credentialIdApp: 'system.credentials.both' },
            { 'system.credentials.both': { key: 'same' } },
        );
        adapter.emit('ready');
        await settle();
        assert.deepStrictEqual(Object.keys(state.handlers), ['system.credentials.both']);
        state.handlers['system.credentials.both']('system.credentials.both', null);
        assert.strictEqual(state.restarts, 1);
        let unloaded = false;
        adapter.emit('unload', () => (unloaded = true));
        assert.ok(unloaded);
        await settle();
        assert.deepStrictEqual(state.unwatched, ['system.credentials.both']);
    });
});
