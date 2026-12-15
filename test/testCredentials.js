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
function createAdapter(config, stored, options = {}) {
    const state = { clients: [], sent: [], errors: [], warnings: [], handlers: {}, unwatched: [], restarts: 0 };

    class FakeAdapter extends EventEmitter {
        constructor() {
            super();
            this.config = { user: 'user1', token: 'token1', ...config };
            this.log = {
                debug() {},
                info() {},
                warn: text => state.warnings.push(text),
                error: text => state.errors.push(text),
            };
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
            if (options.subscribeError) {
                throw new Error(options.subscribeError);
            }
            if (options.subscribeGate) {
                await options.subscribeGate;
            }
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

    it('holds back a message which arrives before ready and reads the credentials only after ready', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.user', credentialIdApp: 'system.credentials.token' },
            { 'system.credentials.user': { key: 'userC' }, 'system.credentials.token': { key: 'tokenC' } },
        );
        // js-controller subscribes the message box before it loads the system secret and calls the ready handler
        send(adapter, 1);
        await settle();
        await settle();
        assert.deepStrictEqual(state.clients, []);
        assert.deepStrictEqual(state.handlers, {}, 'no credential is touched before ready');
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

    it('watches a credential used for both values once, restarts on a change and a deletion and stops watching on unload', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.both', credentialIdApp: 'system.credentials.both' },
            { 'system.credentials.both': { key: 'same' } },
        );
        adapter.emit('ready');
        await settle();
        assert.deepStrictEqual(Object.keys(state.handlers), ['system.credentials.both']);
        state.handlers['system.credentials.both']('system.credentials.both', { values: { key: 'new' } });
        assert.strictEqual(state.restarts, 1);
        state.handlers['system.credentials.both']('system.credentials.both', null);
        assert.strictEqual(state.restarts, 2);
        let unloaded = false;
        adapter.emit('unload', () => (unloaded = true));
        assert.ok(unloaded);
        await settle();
        assert.deepStrictEqual(state.unwatched, ['system.credentials.both']);
    });

    it('watches a credential which is missing at the start and restarts when it is created', async () => {
        const { adapter, state } = createAdapter({ credentialIdUser: 'system.credentials.later' }, {});
        adapter.emit('ready');
        await settle();
        assert.deepStrictEqual(Object.keys(state.handlers), ['system.credentials.later']);
        state.handlers['system.credentials.later']('system.credentials.later', { values: { key: 'userC' } });
        assert.strictEqual(state.restarts, 1);
    });

    it('uses the key when watching the credential fails', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.user' },
            { 'system.credentials.user': { key: 'userC' } },
            { subscribeError: 'no connection' },
        );
        adapter.emit('ready');
        await settle();
        send(adapter, 1);
        assert.deepStrictEqual(state.clients, [{ user: 'userC', token: 'token1' }]);
        assert.deepStrictEqual(state.errors, []);
        assert.deepStrictEqual(state.warnings, [
            'Cannot watch the credential "system.credentials.user", a change may not restart the instance: no connection',
        ]);
    });

    it('warns once when watching a credential used for both values fails', async () => {
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.both', credentialIdApp: 'system.credentials.both' },
            { 'system.credentials.both': { key: 'same' } },
            { subscribeError: 'no connection' },
        );
        adapter.emit('ready');
        await settle();
        send(adapter, 1);
        assert.deepStrictEqual(state.clients, [{ user: 'same', token: 'same' }]);
        assert.deepStrictEqual(state.warnings, [
            'Cannot watch the credential "system.credentials.both", a change may not restart the instance: no connection',
        ]);
    });

    it('stops a subscription which ends after unload and answers the held back message with an error', async () => {
        let open;
        const subscribeGate = new Promise(resolve => (open = resolve));
        const { adapter, state } = createAdapter(
            { credentialIdUser: 'system.credentials.user' },
            { 'system.credentials.user': { key: 'userC' } },
            { subscribeGate },
        );
        adapter.emit('ready');
        send(adapter, 1);
        let unloaded = false;
        adapter.emit('unload', () => (unloaded = true));
        assert.ok(unloaded);
        open();
        await settle();
        await settle();
        assert.deepStrictEqual(state.unwatched, ['system.credentials.user']);
        assert.deepStrictEqual(state.clients, []);
        assert.deepStrictEqual(state.sent, [{ command: 'send', message: { error: 'The instance is stopping' } }]);
        assert.deepStrictEqual(state.warnings, ['The message "send" is not processed, the instance is stopping']);
    });
});
