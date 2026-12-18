import { Adapter, Credentials, type AdapterOptions } from '@iobroker/adapter-core';
import axios from 'axios';
// @ts-expect-error no types
import PushoverNotifications from 'pushover-notifications';
import type { MessagePriority, MessageSound, PushoverAdapterConfig } from './types';
import { formatNotification, isNotificationMessage, type NotificationMessage } from './notification';
import { COMMANDS, HELP } from './help';
import { encryptMessage, parseE2eeKey } from './e2ee';
import { healthFindings } from './health';
import {
    attachmentProblem,
    MAX_ATTACHMENT_BYTES,
    standardAnswer,
    toPushoverMessage,
    type FileSource,
    type PushoverFile,
    type StandardAnswer,
} from './standardMessage';

interface PushoverHeaders {
    'x-limit-app-limit'?: string;
    'x-limit-app-remaining'?: string;
    'x-limit-app-reset'?: string;
    [key: string]: string | string[] | undefined;
}

interface PushoverResponse {
    headers: PushoverHeaders;
}

interface PushoverGlancesResult {
    status?: number;
    errors?: string[] | string;
    [key: string]: unknown;
}

interface PushoverMessage {
    user?: string;
    token?: string;
    title?: string;
    message?: string;
    text?: string;
    subtext?: string;
    count?: number | string;
    percent?: number | string;
    device?: string;
    sound?: MessageSound;
    priority?: MessagePriority;
    timestamp?: number;
    retry?: number | string;
    expire?: number | string;
    file?: string | { name: string; data: Buffer; type?: string };
    /** The key for the end-to-end encryption of this message (64 hex characters); not sent to Pushover */
    e2eeKey?: string;
    /** 1: the sender encrypted the fields himself; 0 or false: send it unencrypted */
    encrypted?: unknown;
    [key: string]: unknown;
}

/** The end-to-end encryption of a message: the key (null = not encrypted), or why the message is not sent */
type E2eeChoice = { key: Buffer | null; byTheSender: boolean } | { error: string };

const PUSHOVER_NOTIFICATION_FIELDS = [
    'user',
    'token',
    'title',
    'message',
    'device',
    'html',
    'monospace',
    'timestamp',
    'priority',
    'retry',
    'expire',
    'sound',
    'url',
    'url_title',
    'callback',
    'tags',
    'ttl',
    'attachment_base64',
    'attachment_type',
    'encrypted',
    'file',
    'attachment',
] as const;

interface PushoverClientOptions {
    user: string;
    token: string;
    onerror: (error: unknown) => void;
}

interface PushoverClient {
    token?: string;
    send(
        message: PushoverMessage,
        callback: (error: unknown, result: unknown, response: PushoverResponse) => void,
    ): void;
}

interface PushoverClientConstructor {
    new (options: PushoverClientOptions): PushoverClient;
}

const PushoverClient = PushoverNotifications as unknown as PushoverClientConstructor;

function isEmpty(value: unknown): boolean {
    return value === undefined || value === null || value === '';
}

/** An Error object arrives as {} over sendTo, so answer its text; a text or no error (null) stays as it is */
function errorText(error: unknown): unknown {
    return error instanceof Error ? error.message : error;
}

export default class Pushover extends Adapter {
    declare config: PushoverAdapterConfig;

    private pushover?: PushoverClient;
    private lastMessageTime = 0;
    private lastMessageText = '';
    /** Reading the user key and the token from the credential storage, started once */
    private credentialsLoading: Promise<void> | null = null;
    /** The user key and the token were read from the credential storage */
    private credentialsLoaded = false;
    /** Credentials which are watched, with the function which stops watching them */
    private readonly watchedCredentials = new Map<string, () => Promise<void>>();
    /** The instance is stopping - nothing is watched or sent anymore */
    private unloading = false;
    /** Resolved when onReady runs: js-controller loads the system secret and decrypts the configuration before */
    private readonly ready: Promise<void>;
    private setReady: () => void = () => {};
    /** The last message to the user or group of the settings failed: for the system health of admin */
    private lastSendError: { error: string; ts: number } | null = null;

    public constructor(options: Partial<AdapterOptions> = {}) {
        super({
            ...options,
            name: 'pushover',
        });

        this.ready = new Promise(resolve => (this.setReady = resolve));
        this.on('ready', this.onReady.bind(this));
        this.on('message', this.onMessage.bind(this));
        this.on('unload', this.onUnload.bind(this));
    }

    private onReady(): void {
        this.setReady();
        if (this.usesCredentials()) {
            void this.loadCredentials();
            return;
        }
        this.checkConfigured();
    }

    /** A credential is selected for the user key or the token */
    private usesCredentials(): boolean {
        return !!(this.config.credentialIdUser || this.config.credentialIdApp);
    }

    /**
     * Reads the user key and the token from the credential storage, only once. Called by `onReady` and by
     * `onMessage` for messages which arrive while the credentials are read
     */
    private loadCredentials(): Promise<void> {
        this.credentialsLoading ??= this.readCredentials().finally(() => {
            this.credentialsLoaded = true;
        });
        return this.credentialsLoading;
    }

    private onUnload(callback: () => void): void {
        this.unloading = true;
        for (const unwatch of this.watchedCredentials.values()) {
            unwatch().catch(() => {});
        }
        this.watchedCredentials.clear();
        callback();
    }

    private checkConfigured(): void {
        if (!this.config.user || !this.config.token) {
            this.log.error('Cannot send notification while not configured');
        }
        if (this.config.e2eeKey && !parseE2eeKey(this.config.e2eeKey)) {
            this.log.error('The E2EE key of the settings is not 64 hex characters - no message is sent');
        }
    }

    /**
     * The end-to-end encryption of a message (Pushover E2EE): with its own e2eeKey, otherwise with the key of the
     * settings if the message goes to the user or group of the settings - the apps of another user have another key.
     * encrypted: 1 = the sender encrypted the fields himself, encrypted: 0 or false = send it unencrypted.
     * Takes e2eeKey (and encrypted, unless it is 1) out of the message.
     *
     * @param message the message for the Pushover client; it is changed
     * @param toSettingsUser the message goes to the user or group of the settings
     */
    private e2eeOf(message: PushoverMessage, toSettingsUser: boolean): E2eeChoice {
        const ownKey = message.e2eeKey;
        delete message.e2eeKey;
        if (!isEmpty(message.encrypted)) {
            if (['0', 'false'].includes(String(message.encrypted).trim().toLowerCase())) {
                delete message.encrypted;
                return { key: null, byTheSender: false };
            }
            return { key: null, byTheSender: true };
        }
        delete message.encrypted;
        if (!isEmpty(ownKey)) {
            const key = parseE2eeKey(ownKey);
            return key
                ? { key, byTheSender: false }
                : { error: 'e2eeKey: the key of the Pushover apps, 64 hex characters' };
        }
        if (toSettingsUser && this.config.e2eeKey) {
            const key = parseE2eeKey(this.config.e2eeKey);
            return key
                ? { key, byTheSender: false }
                : { error: 'The E2EE key of the settings is not 64 hex characters' };
        }
        return { key: null, byTheSender: false };
    }

    /**
     * Takes the user key and the token from the central credential storage of the admin ("Settings ->
     * Credentials"), each only if a credential is selected for it (issue #665)
     */
    private async readCredentials(): Promise<void> {
        if (this.config.credentialIdUser) {
            this.config.user = await this.readCredentialKey(this.config.credentialIdUser, 'group or user key');
        }
        if (this.config.credentialIdApp) {
            this.config.token = await this.readCredentialKey(this.config.credentialIdApp, 'token');
        }
        this.checkConfigured();
    }

    /**
     * Reads the key of a credential and restarts the instance when the credential is changed, deleted or created.
     * The credential is watched before it is read, so a credential which is missing at the start restarts the
     * instance when it is created.
     */
    private async readCredentialKey(id: string, what: string): Promise<string> {
        await this.watchCredential(id);
        try {
            const credential = await Credentials.getCredentials<Credentials.KeyCredentials>(this, id);
            const key = credential.values.key;
            if (typeof key !== 'string' || !key) {
                this.log.error(`The credential "${id}" has no key. Select a credential with a key as ${what}`);
                return '';
            }
            this.log.debug(`Using the ${what} of the credential "${id}"`);
            return key;
        } catch (error) {
            this.log.error(
                `Cannot read the credential "${id}" for the ${what}: ${String(errorText(error)).replace(/\.+$/, '')}`,
            );
            return '';
        }
    }

    /** Restarts the instance when the credential is changed, deleted or created - a credential used twice once */
    private async watchCredential(id: string): Promise<void> {
        if (this.watchedCredentials.has(id)) {
            return;
        }
        try {
            const unwatch = await Credentials.subscribeCredentials(this, id, (_id, changed) => {
                this.log.info(`The credential "${id}" was ${changed ? 'changed' : 'deleted'} - restarting`);
                this.restart();
            });
            if (this.unloading) {
                // onUnload ran while subscribing and could not stop this subscription
                await unwatch();
                return;
            }
            this.watchedCredentials.set(id, unwatch);
        } catch (error) {
            // a credential used for both values is not tried a second time
            this.watchedCredentials.set(id, () => Promise.resolve());
            this.log.warn(
                `Cannot watch the credential "${id}", a change may not restart the instance: ${String(errorText(error)).replace(/\.+$/, '')}`,
            );
        }
    }

    private onMessage(obj: ioBroker.Message): void {
        if (this.usesCredentials() && !this.credentialsLoaded) {
            // The user key and the token are not read from the credential storage yet. js-controller delivers
            // messages already before ready, when the system secret may not be loaded yet - so wait for ready
            void this.ready
                .then(() => this.loadCredentials())
                .then(() => {
                    if (!this.unloading) {
                        this.onMessage(obj);
                        return;
                    }
                    this.log.warn(`The message "${obj.command}" is not processed, the instance is stopping`);
                    if (obj.callback) {
                        this.sendTo(obj.from, obj.command, { error: 'The instance is stopping' }, obj.callback);
                    }
                });
            return;
        }
        if (obj.command === 'help') {
            // A description of all commands for AI agents and scripts
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, { help: HELP, commands: COMMANDS }, obj.callback);
            }
        } else if (obj.command === 'getHealth') {
            // The system health of admin asks what is wrong now: answered from memory
            if (obj.callback) {
                const findings = healthFindings({ e2eeKey: this.config.e2eeKey, sendError: this.lastSendError });
                this.sendTo(obj.from, obj.command, findings, obj.callback);
            }
        } else if (obj.command === 'send' && obj.message) {
            this.processMessage(obj);
        } else if (obj.command === 'message.send') {
            void this.standardSend(obj);
        } else if (obj.command === 'glances' && obj.message) {
            this.sendGlances(obj);
        } else if (obj.command === 'sendNotification' && obj.message) {
            this.processNotification(obj);
        } else if (obj.callback) {
            this.sendTo(obj.from, obj.command, { error: 'Unsupported' }, obj.callback);
        }
    }

    private processNotification(obj: ioBroker.Message): void {
        const notification: unknown = obj.message;

        if (!isNotificationMessage(notification)) {
            this.log.warn(`Invalid notification received: ${JSON.stringify(notification)}`);
            if (obj.callback) {
                this.sendTo(obj.from, 'sendNotification', { sent: false, error: 'Invalid notification' }, obj.callback);
            }
            return;
        }

        const message: PushoverMessage = {
            ...formatNotification(notification),
            ...this.getNotificationPushoverOptions(notification),
        };

        this.sendNotification(message, error => {
            if (obj.callback) {
                this.sendTo(obj.from, 'sendNotification', { sent: !error }, obj.callback);
            }
        });
    }

    private getNotificationPushoverOptions(notification: NotificationMessage): PushoverMessage {
        const received: Record<string, unknown> = notification;
        const options: Record<string, unknown> = {};

        for (const field of PUSHOVER_NOTIFICATION_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(received, field) && received[field] !== undefined) {
                options[field] = received[field];
            }
        }

        if (!Object.prototype.hasOwnProperty.call(options, 'message') && typeof received.text === 'string') {
            options.message = received.text;
        }

        // The pushover-notifications library uses `file` for the API's multipart `attachment` parameter.
        if (options.attachment !== undefined) {
            if (options.file === undefined) {
                options.file = options.attachment;
            }
            delete options.attachment;
        }

        return options;
    }

    private processMessage(obj: ioBroker.Message): void {
        const message = this.normalizeMessage(obj.message);
        if (!message) {
            return;
        }
        // text and recipient of message.send (the shared catalog): the text and the device of the user
        if (typeof message.message !== 'string' && typeof message.text === 'string') {
            message.message = message.text;
        }
        if (!message.device && typeof message.recipient === 'string' && message.recipient) {
            message.device = message.recipient;
        }
        delete message.text;
        delete message.recipient;

        const json = JSON.stringify(message);
        if (this.isDuplicateMessage(json)) {
            this.log.debug(`Filter out double message [first was for ${Date.now() - this.lastMessageTime}ms]: ${json}`);
            if (obj.callback) {
                const error = 'The same message was sent less than 1 s ago';
                this.sendTo(obj.from, 'send', { error, reason: 'DUPLICATE' }, obj.callback);
            }
            return;
        }

        this.lastMessageTime = Date.now();
        this.lastMessageText = json;

        if (message.user && message.token && message.user !== this.config.user) {
            const tempPushover = new PushoverClient({
                user: message.user,
                token: message.token,
                onerror: this.onError.bind(this),
            });

            delete message.user;
            delete message.token;

            const e2ee = this.e2eeOf(message, false);
            if ('error' in e2ee) {
                this.log.error(`Cannot send notification: ${e2ee.error}`);
                if (obj.callback) {
                    this.sendTo(obj.from, 'send', { error: e2ee.error, err: e2ee.error }, obj.callback);
                }
                return;
            }
            if (e2ee.key) {
                encryptMessage(message, e2ee.key);
            }

            tempPushover.send(message, (err, result, response) => {
                this.log.debug(`Pushover response: ${JSON.stringify(response?.headers)}`);

                if (err) {
                    try {
                        this.log.error(`Cannot send notification: ${JSON.stringify(err)}`);
                    } catch (jsonError) {
                        this.log.error(`Cannot send notification: ${String(jsonError)}`);
                    }
                }

                if (obj.callback) {
                    // `error` as in the other answers, `err` is kept for scripts written for the former answer
                    this.sendTo(obj.from, 'send', { error: errorText(err), err: errorText(err), result }, obj.callback);
                }
            });
            return;
        }

        this.sendNotification(message, (error, result) => {
            if (obj.callback) {
                this.sendTo(obj.from, 'send', { error: errorText(error), result }, obj.callback);
            }
        });
    }

    /**
     * message.send of the shared catalog {text, recipient?, title?, file?, files?, priority?}, under the full name
     * because send answers error: null on success. Sends through the client of the settings like send; one picture.
     * Answer {ok: true, sent: 1, receipt?} or {error, reason?}.
     *
     * @param obj the message with the command message.send
     */
    private async standardSend(obj: ioBroker.Message): Promise<void> {
        const answer = (result: StandardAnswer): void => {
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, result, obj.callback);
            }
        };
        const mapped = toPushoverMessage(this.normalizeMessage(obj.message) ?? {});
        if ('failure' in mapped) {
            return answer(mapped.failure);
        }
        const message: PushoverMessage = mapped.message;
        if (mapped.file) {
            let file: PushoverFile;
            try {
                file = await this.readStandardFile(mapped.file);
            } catch (error) {
                return answer({
                    error: `Cannot read the picture: ${error instanceof Error ? error.message : String(error)}`,
                    reason: 'BAD_REQUEST',
                });
            }
            const problem = attachmentProblem(file);
            if (problem) {
                return answer(problem);
            }
            message.file = file;
        }

        const json = JSON.stringify(message);
        if (this.isDuplicateMessage(json)) {
            this.log.debug(`Filter out double message [first was for ${Date.now() - this.lastMessageTime}ms]: ${json}`);
            return answer({ error: 'The same message was sent less than 1 s ago', reason: 'DUPLICATE' });
        }
        this.lastMessageTime = Date.now();
        this.lastMessageText = json;

        this.sendNotification(message, (error, result) => answer(standardAnswer(error, result)));
    }

    /**
     * The picture of message.send: given, read from the files of ioBroker, or loaded from a URL (at most 5 MB).
     *
     * @param source where the picture comes from
     */
    private async readStandardFile(source: FileSource): Promise<PushoverFile> {
        if ('data' in source) {
            return source;
        }
        if ('adapter' in source) {
            const { file, mimeType } = await this.readFileAsync(source.adapter, source.path);
            if (file === null || file === undefined) {
                throw new Error(`File ${source.adapter}/${source.path} is empty`);
            }
            return {
                name: source.path.split('/').pop() || 'picture',
                data: Buffer.isBuffer(file) ? file : Buffer.from(file),
                type: mimeType || 'application/octet-stream',
            };
        }
        const response = await axios.get<ArrayBuffer>(source.url, {
            responseType: 'arraybuffer',
            timeout: 15000,
            maxContentLength: MAX_ATTACHMENT_BYTES,
        });
        const type = String(response.headers['content-type'] || 'application/octet-stream')
            .split(';')[0]
            .trim();
        return {
            name: new URL(source.url).pathname.split('/').pop() || 'picture',
            data: Buffer.from(response.data),
            type,
        };
    }

    private sendGlances(obj: ioBroker.Message): void {
        const msg = this.normalizeMessage(obj.message);
        if (!msg) {
            return;
        }

        const json = JSON.stringify(msg);
        if (this.isDuplicateMessage(json)) {
            this.log.debug(`Filter out double message [first was for ${Date.now() - this.lastMessageTime}ms]: ${json}`);
            return;
        }

        this.lastMessageTime = Date.now();
        this.lastMessageText = json;

        const formData = {
            token: typeof msg.token === 'string' && msg.token ? msg.token : this.config.token,
            user: typeof msg.user === 'string' && msg.user ? msg.user : this.config.user,
            title: msg.title !== undefined ? String(msg.title) : this.config.title,
            text: typeof msg.message === 'string' ? msg.message : typeof msg.text === 'string' ? msg.text : undefined,
            subtext: typeof msg.subtext === 'string' ? msg.subtext : undefined,
            count: msg.count ?? undefined,
            percent: msg.percent ?? undefined,
            device: typeof msg.device === 'string' ? msg.device : undefined,
        };

        if (formData.title && formData.title.length > 100) {
            this.log.error('Title too long. Max length is 100');
            if (obj.callback) {
                this.sendTo(obj.from, 'glances', { error: 'Title too long. Max length is 100' }, obj.callback);
            }
            return;
        }

        if (formData.text && formData.text.length > 100) {
            this.log.error('Text too long. Max length is 100');
            if (obj.callback) {
                this.sendTo(obj.from, 'glances', { error: 'Text too long. Max length is 100' }, obj.callback);
            }
            return;
        }

        if (formData.subtext && formData.subtext.length > 100) {
            this.log.error('Subtext too long. Max length is 100');
            if (obj.callback) {
                this.sendTo(obj.from, 'glances', { error: 'Subtext too long. Max length is 100' }, obj.callback);
            }
            return;
        }

        this.log.debug(`Sending pushover glances: ${JSON.stringify(formData)}`);

        void axios
            .post<PushoverGlancesResult>('https://api.pushover.net/1/glances.json', formData)
            .then(async response => {
                this.log.debug(
                    `Pushover glances response: ${JSON.stringify(response.status)} ${JSON.stringify(response.data)}`,
                );

                await this.updateLimitStates(response.headers as PushoverHeaders);

                if (response.data.status !== 1) {
                    this.log.error(`Pushover glances error: ${JSON.stringify(response.data.errors)}`);
                    if (obj.callback) {
                        this.sendTo(obj.from, 'glances', { error: response.data.errors }, obj.callback);
                    }
                } else if (obj.callback) {
                    this.log.debug(`Pushover glances POST succeeded: ${JSON.stringify(response.data)}`);
                    this.sendTo(obj.from, 'glances', { error: null, result: response.data }, obj.callback);
                }
            })
            .catch(error => {
                this.log.error(`Pushover error: ${String(error)}`);
                if (obj.callback) {
                    this.sendTo(obj.from, 'glances', { error: `Pushover error: ${String(error)}` }, obj.callback);
                }
            });
    }

    private onError(error: unknown): void {
        this.log.error(`Error from Pushover: ${String(error)}`);
    }

    private sendNotification(
        message: PushoverMessage | undefined,
        callback?: (error: unknown, result?: unknown) => void,
    ): void {
        const normalizedMessage = this.normalizeMessage(message) ?? {};

        const user =
            typeof normalizedMessage.user === 'string' && normalizedMessage.user
                ? normalizedMessage.user
                : this.config.user;
        const token =
            typeof normalizedMessage.token === 'string' && normalizedMessage.token
                ? normalizedMessage.token
                : this.config.token;
        delete normalizedMessage.user;
        delete normalizedMessage.token;

        if (!user || !token) {
            this.log.error('Cannot send notification while not configured');
            callback?.('Cannot send notification while not configured');
            return;
        }

        const e2ee = this.e2eeOf(normalizedMessage, user === this.config.user);
        if ('error' in e2ee) {
            this.log.error(`Cannot send notification: ${e2ee.error}`);
            callback?.(e2ee.error);
            return;
        }

        let pushover = this.pushover;
        if (!pushover || user !== this.config.user) {
            pushover = new PushoverClient({
                user,
                token,
                onerror: this.onError.bind(this),
            });

            if (user === this.config.user) {
                this.pushover = pushover;
            }
        }
        pushover.token = token;

        // Empty values (e.g. `sound: ''` from Blockly) fall back to the instance settings, an explicit priority 0 does not
        // A title of the settings would reach the apps unencrypted, which cannot read it if the sender encrypted the rest
        if (isEmpty(normalizedMessage.title) && !e2ee.byTheSender) {
            normalizedMessage.title = this.config.title;
        }
        if (isEmpty(normalizedMessage.sound)) {
            normalizedMessage.sound = this.config.sound || undefined;
        }
        if (isEmpty(normalizedMessage.priority)) {
            normalizedMessage.priority = this.config.priority;
        }
        normalizedMessage.message = typeof normalizedMessage.message === 'string' ? normalizedMessage.message : '';

        if (typeof normalizedMessage.timestamp === 'number' && normalizedMessage.timestamp > 946681200000) {
            normalizedMessage.timestamp = Math.round(normalizedMessage.timestamp / 1000);
        }

        if (Number(normalizedMessage.priority) === 2) {
            normalizedMessage.retry = parseInt(String(normalizedMessage.retry), 10) || 60;
            normalizedMessage.expire = parseInt(String(normalizedMessage.expire), 10) || 3600;
        }

        (this.config.showLog ? this.log.info : this.log.debug)(
            `Sending pushover notification${e2ee.key ? ' (end-to-end encrypted)' : ''}: ${JSON.stringify(normalizedMessage)}`,
        );
        if (e2ee.key) {
            encryptMessage(normalizedMessage, e2ee.key);
        }
        // the system health of admin is told about the messages with the user key and the token of the settings
        const ofSettings = user === this.config.user && token === this.config.token;

        pushover.send(normalizedMessage, async (err, result, response) => {
            this.log.debug(`Pushover response: ${JSON.stringify(response?.headers)}`);
            if (ofSettings) {
                // Pushover answers a rejected message with status 0 and the errors, not with err
                const answer = standardAnswer(err, result);
                this.lastSendError = typeof answer.error === 'string' ? { error: answer.error, ts: Date.now() } : null;
            }

            if (err) {
                try {
                    this.log.error(`Cannot send notification: ${JSON.stringify(err)}`);
                } catch (jsonError) {
                    this.log.error(`Cannot send notification: ${String(jsonError)}`);
                }

                callback?.(err);
                return;
            }

            await this.updateLimitStates(response.headers);
            callback?.(null, result);
        });
    }

    private normalizeMessage(message: string | null | undefined | PushoverMessage): PushoverMessage | undefined {
        if (message === null || message === undefined) {
            return undefined;
        }

        if (typeof message === 'object' && !Array.isArray(message)) {
            return { ...(message as Record<string, unknown>) };
        }

        return { message: String(message) };
    }

    private isDuplicateMessage(json: string): boolean {
        return !!(this.lastMessageTime && this.lastMessageText === json && Date.now() - this.lastMessageTime < 1000);
    }

    private async updateLimitStates(headers: PushoverHeaders): Promise<void> {
        await this.setStateChangedAsync('app.totalLimit', {
            val: Number(headers['x-limit-app-limit']),
            ack: true,
        });
        await this.setStateChangedAsync('app.remainingLimit', {
            val: Number(headers['x-limit-app-remaining']),
            ack: true,
        });
        await this.setStateChangedAsync('app.limitRest', {
            val: Number(headers['x-limit-app-reset']) * 1000,
            ack: true,
        });
    }
}

if (require.main !== module) {
    module.exports = (options?: Partial<AdapterOptions>) => new Pushover(options);
} else {
    (() => new Pushover())();
}
