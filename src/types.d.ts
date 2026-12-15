export type MessagePriority = '-2' | '-1' | '0' | '1' | '2' | -2 | -1 | 0 | 1 | 2;
export type MessageSound =
    | ''
    | 'pushover'
    | 'bike'
    | 'bugle'
    | 'cashregister'
    | 'classical'
    | 'cosmic'
    | 'falling'
    | 'gamelan'
    | 'incoming'
    | 'intermission'
    | 'magic'
    | 'mechanical'
    | 'pianobar'
    | 'siren'
    | 'spacealarm'
    | 'tugboat'
    | 'alien'
    | 'climb'
    | 'persistent'
    | 'echo'
    | 'none';

export interface PushoverAdapterConfig {
    /** ID of a credential (admin "Settings -> Credentials") whose key is used instead of `user`. Empty: `user` */
    credentialIdUser: string;
    /** ID of a credential (admin "Settings -> Credentials") whose key is used instead of `token`. Empty: `token` */
    credentialIdApp: string;
    user: string;
    token: string;
    title: string;
    sound: MessageSound;
    priority: MessagePriority;
    showLog: boolean;
    /** Key for the end-to-end encryption of the messages (64 hex characters, as in the Pushover apps). Empty: none */
    e2eeKey: string;
}
