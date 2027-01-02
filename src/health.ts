/**
 * What pushover reports to the system health of admin (message `getHealth`, `common.supportedMessages.health`): what
 * only the adapter knows. A finding is a condition, not an event: it is reported as long as it is true, and admin
 * drops it when it is no longer reported.
 */
import { parseE2eeKey } from './e2ee';

type Languages = 'en' | 'de' | 'ru' | 'pt' | 'nl' | 'fr' | 'it' | 'es' | 'pl' | 'uk' | 'zh-cn';
type Texts = Record<Languages, string>;

/** One finding, as admin wants it */
export interface HealthFinding {
    check: string;
    severity: 'error' | 'warning' | 'info';
    lens?: 'running' | 'config' | 'devices' | 'security' | 'recovery' | 'tidy';
    subject?: string;
    title: Texts;
    message: Texts;
    link?: string;
}

/** What the adapter knows, see {@link healthFindings} */
export interface HealthInput {
    /** The E2EE key of the settings, empty if none */
    e2eeKey: string;
    /** The last message to the user or group of the settings failed: the error and when (ms); null if it was sent */
    sendError: { error: string; ts: number } | null;
}

const LANGUAGES: Languages[] = ['en', 'de', 'ru', 'pt', 'nl', 'fr', 'it', 'es', 'pl', 'uk', 'zh-cn'];

const TEXTS: Record<string, Texts> = {
    e2eeKeyInvalidTitle: {
        en: 'Encryption keys that are not valid',
        de: 'Ungültige Verschlüsselungsschlüssel',
        ru: 'Недействительные ключи шифрования',
        pt: 'Chaves de criptografia inválidas',
        nl: 'Ongeldige versleutelingssleutels',
        fr: 'Clés de chiffrement non valides',
        it: 'Chiavi di crittografia non valide',
        es: 'Claves de cifrado no válidas',
        pl: 'Nieprawidłowe klucze szyfrowania',
        uk: 'Недійсні ключі шифрування',
        'zh-cn': '无效的加密密钥',
    },
    e2eeKeyInvalid: {
        en: 'The E2EE key in the settings is not a key of the Pushover apps (64 hex characters): no message is sent to the user or group of the settings. Copy the key from the Pushover app again',
        de: 'Der E2EE-Schlüssel in den Einstellungen ist kein Schlüssel der Pushover-Apps (64 Hex-Zeichen): An den Benutzer oder die Gruppe der Einstellungen wird keine Nachricht gesendet. Den Schlüssel erneut aus der Pushover-App kopieren',
        ru: 'Ключ E2EE в настройках не является ключом приложений Pushover (64 шестнадцатеричных символа): сообщения пользователю или группе из настроек не отправляются. Скопируйте ключ из приложения Pushover ещё раз',
        pt: 'A chave E2EE nas configurações não é uma chave dos aplicativos Pushover (64 caracteres hexadecimais): nenhuma mensagem é enviada ao usuário ou grupo das configurações. Copie novamente a chave do aplicativo Pushover',
        nl: 'De E2EE-sleutel in de instellingen is geen sleutel van de Pushover-apps (64 hexadecimale tekens): er wordt geen bericht naar de gebruiker of groep van de instellingen gestuurd. Kopieer de sleutel opnieuw uit de Pushover-app',
        fr: "La clé E2EE des paramètres n'est pas une clé des applications Pushover (64 caractères hexadécimaux) : aucun message n'est envoyé à l'utilisateur ou au groupe des paramètres. Copiez à nouveau la clé depuis l'application Pushover",
        it: "La chiave E2EE nelle impostazioni non è una chiave delle app Pushover (64 caratteri esadecimali): nessun messaggio viene inviato all'utente o al gruppo delle impostazioni. Copia di nuovo la chiave dall'app Pushover",
        es: 'La clave E2EE de la configuración no es una clave de las apps de Pushover (64 caracteres hexadecimales): no se envía ningún mensaje al usuario o grupo de la configuración. Copia de nuevo la clave desde la app de Pushover',
        pl: 'Klucz E2EE w ustawieniach nie jest kluczem aplikacji Pushover (64 znaki szesnastkowe): do użytkownika ani grupy z ustawień nie jest wysyłana żadna wiadomość. Skopiuj klucz ponownie z aplikacji Pushover',
        uk: 'Ключ E2EE у налаштуваннях не є ключем застосунків Pushover (64 шістнадцяткові символи): повідомлення користувачу чи групі з налаштувань не надсилаються. Скопіюйте ключ із застосунку Pushover ще раз',
        'zh-cn':
            '设置中的 E2EE 密钥不是 Pushover 应用的密钥（64 个十六进制字符）：不会向设置中的用户或群组发送任何消息。请从 Pushover 应用重新复制密钥',
    },
    sendFailedTitle: {
        en: 'Messages that could not be sent',
        de: 'Nachrichten, die nicht gesendet werden konnten',
        ru: 'Сообщения, которые не удалось отправить',
        pt: 'Mensagens que não puderam ser enviadas',
        nl: 'Berichten die niet verzonden konden worden',
        fr: "Messages qui n'ont pas pu être envoyés",
        it: 'Messaggi che non è stato possibile inviare',
        es: 'Mensajes que no se pudieron enviar',
        pl: 'Wiadomości, których nie udało się wysłać',
        uk: 'Повідомлення, які не вдалося надіслати',
        'zh-cn': '无法发送的消息',
    },
    sendFailed: {
        en: 'Sending the last message to Pushover (%s) failed: %s',
        de: 'Das Senden der letzten Nachricht an Pushover (%s) ist fehlgeschlagen: %s',
        ru: 'Не удалось отправить последнее сообщение в Pushover (%s): %s',
        pt: 'O envio da última mensagem para o Pushover (%s) falhou: %s',
        nl: 'Het verzenden van het laatste bericht naar Pushover (%s) is mislukt: %s',
        fr: "L'envoi du dernier message à Pushover (%s) a échoué : %s",
        it: "L'invio dell'ultimo messaggio a Pushover (%s) non è riuscito: %s",
        es: 'El envío del último mensaje a Pushover (%s) falló: %s',
        pl: 'Wysłanie ostatniej wiadomości do Pushover (%s) nie powiodło się: %s',
        uk: 'Не вдалося надіслати останнє повідомлення в Pushover (%s): %s',
        'zh-cn': '最后一条消息（%s）发送到 Pushover 失败：%s',
    },
};

/**
 * The time in the format of a language
 *
 * @param ts the time in ms
 * @param lang the language
 */
function formatTime(ts: number, lang: Languages): string {
    try {
        return new Date(ts).toLocaleString(lang === 'zh-cn' ? 'zh-CN' : lang, {
            dateStyle: 'short',
            timeStyle: 'short',
        });
    } catch {
        return new Date(ts).toISOString().substring(0, 16).replace('T', ' ');
    }
}

/**
 * The findings of the adapter now
 *
 * @param input what the adapter knows
 */
export function healthFindings(input: HealthInput): HealthFinding[] {
    const findings: HealthFinding[] = [];
    if (input.e2eeKey && !parseE2eeKey(input.e2eeKey)) {
        // the settings of the instance: admin links there without a link
        findings.push({
            check: 'e2eeKeyInvalid',
            severity: 'error',
            lens: 'config',
            title: TEXTS.e2eeKeyInvalidTitle,
            message: TEXTS.e2eeKeyInvalid,
        });
    }
    if (input.sendError) {
        const { error, ts } = input.sendError;
        const text = error.length > 300 ? `${error.substring(0, 299)}…` : error;
        const message = {} as Texts;
        for (const lang of LANGUAGES) {
            let i = 0;
            const values = [formatTime(ts, lang), text];
            message[lang] = TEXTS.sendFailed[lang].replace(/%s/g, () => values[i++]);
        }
        findings.push({
            check: 'sendFailed',
            severity: 'error',
            lens: 'config',
            title: TEXTS.sendFailedTitle,
            message,
        });
    }
    return findings;
}
