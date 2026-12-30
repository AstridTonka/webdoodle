<?php
/*
 * webdoodle · Formularversand über deinen eigenen Webspace
 *
 * Dieses Skript nimmt die Nachrichten deiner Website-Formulare entgegen,
 * prüft sie auf dem Server und schickt sie per E-Mail an die Adresse aus
 * formular/einstellungen.php. Es speichert keine Nachrichten und keine Dateien.
 *
 * Funktionstest: https://deine-domain.de/formular/senden.php im Browser öffnen.
 * Voraussetzung: PHP 7.2 oder neuer mit aktivierter mail()-Funktion.
 *
 * Bitte diese Datei nicht bearbeiten. Einstellungen änderst du im Baukasten
 * und exportierst die Website anschließend erneut.
 */
declare(strict_types=1);
define('WEBDOODLE_FORMULAR', true);

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

$config = require __DIR__ . '/einstellungen.php';
if (!is_array($config)) {
    wd_respond(false, 'Der Formularversand ist auf dem Server nicht vollständig eingerichtet.', 500);
}
if (function_exists('date_default_timezone_set')) {
    @date_default_timezone_set((string)($config['zeitzone'] ?? 'Europe/Berlin'));
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'GET') {
    wd_status_page($config);
}
if ($method !== 'POST') {
    header('Allow: GET, POST');
    wd_respond(false, 'Diese Anfrage ist nicht erlaubt.', 405);
}

// Nur Formulare der eigenen Website annehmen (schützt vor dem Missbrauch durch fremde Seiten).
$host = wd_request_host();
$origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '') {
    $originHost = strtolower((string)parse_url($origin, PHP_URL_HOST));
    if ($origin === 'null' || $originHost !== $host) {
        wd_respond(false, 'Diese Anfrage ist nicht erlaubt.', 403);
    }
}

// Überschreitet die Anfrage post_max_size, verwirft PHP alle Felder.
if (empty($_POST) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    wd_respond(false, 'Die Dateien sind zu groß für den Server. Bitte kleinere oder weniger Dateien wählen.', 413);
}

$formId = wd_scalar('form_id');
$forms = isset($config['formulare']) && is_array($config['formulare']) ? $config['formulare'] : [];
if ($formId === '' || !isset($forms[$formId]) || !is_array($forms[$formId])) {
    wd_respond(false, 'Dieses Formular ist auf dem Server nicht bekannt. Bitte die Website neu exportieren und vollständig hochladen.', 400);
}
$form = $forms[$formId];
$successMessage = (string)($form['erfolg'] ?? 'Danke! Deine Nachricht wurde versendet.');

// Spam-Fallen: ausgefüllte unsichtbare Felder oder ein Versand in unter zwei Sekunden.
// Bots erhalten eine scheinbare Erfolgsmeldung, damit sie nicht weiter probieren.
if (wd_scalar('company_website') !== '' || wd_scalar('_gotcha') !== '') {
    wd_respond(true, $successMessage);
}
$elapsed = wd_scalar('_elapsed');
if ($elapsed !== '' && preg_match('/^\d+$/D', $elapsed) && (int)$elapsed < 2) {
    wd_respond(true, $successMessage);
}

if (wd_rate_limited(5, 600)) {
    wd_respond(false, 'Es wurden gerade sehr viele Nachrichten gesendet. Bitte versuche es in ein paar Minuten erneut.', 429);
}

if (($config['captcha'] ?? 'none') === 'turnstile') {
    $secret = (string)($config['turnstile_secret'] ?? '');
    if ($secret === '') {
        wd_respond(false, 'Der Spam-Schutz ist auf dem Server noch nicht eingerichtet.', 500);
    }
    $verified = wd_verify_turnstile($secret, wd_scalar('cf-turnstile-response'), $host);
    if ($verified === null) {
        wd_respond(false, 'Der Spam-Schutz kann gerade nicht geprüft werden. Bitte versuche es später erneut.', 503);
    }
    if ($verified === false) {
        wd_respond(false, 'Der Spam-Schutz wurde nicht bestätigt. Bitte erneut bestätigen und noch einmal senden.', 400);
    }
}

$rows = [];
$replyTo = '';
$attachments = [];
$attachmentBytes = 0;
$maxAttachmentBytes = max(1, (int)($config['max_anhang_mb'] ?? 20)) * 1024 * 1024;
$linkCount = 0;
$fields = isset($form['felder']) && is_array($form['felder']) ? $form['felder'] : [];

foreach ($fields as $field) {
    $name = (string)($field['name'] ?? '');
    $label = (string)($field['label'] ?? $name);
    $type = (string)($field['typ'] ?? 'text');
    $required = !empty($field['pflicht']);
    if ($name === '') {
        continue;
    }

    if ($type === 'file') {
        $files = wd_uploaded_files($name);
        $maxFiles = max(1, (int)($field['max_dateien'] ?? 1));
        $maxBytes = max(1, (int)($field['max_mb'] ?? 5)) * 1024 * 1024;
        if (!$files && $required) {
            wd_respond(false, 'Bitte eine Datei für „' . $label . '“ auswählen.', 400);
        }
        if (count($files) > $maxFiles) {
            wd_respond(false, 'Bitte höchstens ' . $maxFiles . ' Datei' . ($maxFiles === 1 ? '' : 'en') . ' für „' . $label . '“ auswählen.', 400);
        }
        $names = [];
        foreach ($files as $file) {
            if ($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE) {
                wd_respond(false, '„' . wd_safe_filename($file['name']) . '“ ist zu groß für den Server.', 413);
            }
            if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
                wd_respond(false, 'Eine Datei konnte nicht hochgeladen werden. Bitte erneut versuchen.', 400);
            }
            $filename = wd_safe_filename($file['name']);
            $size = (int)filesize($file['tmp_name']);
            if ($size > $maxBytes) {
                wd_respond(false, '„' . $filename . '“ ist zu groß. Erlaubt sind höchstens ' . (int)($field['max_mb'] ?? 5) . ' MB pro Datei.', 413);
            }
            $mime = wd_detect_mime($file['tmp_name'], $filename);
            if (!wd_file_allowed($filename, $mime, isset($field['erlaubt']) && is_array($field['erlaubt']) ? $field['erlaubt'] : [])) {
                wd_respond(false, '„' . $filename . '“ hat keinen erlaubten Dateityp.', 400);
            }
            $attachmentBytes += $size;
            if ($attachmentBytes > $maxAttachmentBytes) {
                wd_respond(false, 'Die Anhänge sind zusammen zu groß für eine E-Mail. Bitte höchstens ' . (int)($config['max_anhang_mb'] ?? 20) . ' MB senden.', 413);
            }
            $content = file_get_contents($file['tmp_name']);
            if ($content === false) {
                wd_respond(false, 'Eine Datei konnte nicht gelesen werden. Bitte erneut versuchen.', 400);
            }
            $attachments[] = ['name' => $filename, 'mime' => $mime, 'content' => $content];
            $names[] = $filename . ' (' . wd_format_bytes($size) . ')';
        }
        $rows[] = [$label, $names ? implode(', ', $names) . ' – siehe Anhang' : '–'];
        continue;
    }

    $raw = $_POST[$name] ?? '';
    if (is_array($raw)) {
        wd_respond(false, 'Die Eingabe für „' . $label . '“ ist ungültig.', 400);
    }
    $value = wd_clean_text((string)$raw);
    if ($value === null) {
        wd_respond(false, 'Die Eingabe für „' . $label . '“ enthält ungültige Zeichen.', 400);
    }
    $value = trim($value);
    $limit = $type === 'textarea' ? 12000 : 1000;
    if (wd_length($value) > $limit) {
        wd_respond(false, 'Die Eingabe für „' . $label . '“ ist zu lang.', 400);
    }
    if ($type === 'checkbox') {
        if ($required && $value === '') {
            wd_respond(false, 'Bitte „' . $label . '“ bestätigen.', 400);
        }
        $rows[] = [$label, $value === '' ? 'Nein' : 'Ja'];
        continue;
    }
    if ($required && $value === '') {
        wd_respond(false, 'Bitte „' . $label . '“ ausfüllen.', 400);
    }
    if ($value !== '') {
        if ($type === 'email') {
            if (!wd_valid_email($value)) {
                wd_respond(false, 'Bitte eine gültige E-Mail-Adresse für „' . $label . '“ eingeben.', 400);
            }
            if ($replyTo === '') {
                $replyTo = $value;
            }
        } elseif ($type === 'number' && !is_numeric($value)) {
            wd_respond(false, 'Bitte eine Zahl für „' . $label . '“ eingeben.', 400);
        } elseif ($type === 'date' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            wd_respond(false, 'Bitte ein gültiges Datum für „' . $label . '“ wählen.', 400);
        } elseif ($type === 'tel' && !preg_match('/^[0-9 ()+\/.\-]{3,40}$/', $value)) {
            wd_respond(false, 'Bitte eine gültige Telefonnummer für „' . $label . '“ eingeben.', 400);
        } elseif (($type === 'select' || $type === 'radio') && !in_array($value, isset($field['optionen']) && is_array($field['optionen']) ? $field['optionen'] : [], true)) {
            wd_respond(false, 'Bitte eine der angebotenen Möglichkeiten für „' . $label . '“ wählen.', 400);
        }
    }
    $linkCount += preg_match_all('~(?:https?://|www\.)~i', $value);
    $rows[] = [$label, $value === '' ? '–' : $value];
}

if ($linkCount > 5) {
    wd_respond(false, 'Deine Nachricht enthält zu viele Links. Bitte höchstens fünf Links verwenden.', 400);
}

$recipient = (string)($config['empfaenger'] ?? '');
if (!wd_valid_email($recipient)) {
    wd_respond(false, 'Der Formularversand ist auf dem Server noch nicht eingerichtet.', 500);
}
if (!wd_mail_available()) {
    wd_respond(false, 'Dein Webspace erlaubt keinen E-Mail-Versand per PHP. Bitte schreib uns direkt per E-Mail.', 500);
}

$domain = preg_replace('/^www\./', '', $host);
$sender = (string)($config['absender'] ?? '');
if (!wd_valid_email($sender)) {
    $sender = preg_match('/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/', (string)$domain) ? 'webseite@' . $domain : $recipient;
}
$siteName = wd_header_text((string)($config['website'] ?? '')) ?: (string)$domain;
$subject = wd_header_text((string)($config['betreff'] ?? '')) ?: 'Neue Nachricht über die Website';
$formTitle = wd_header_text((string)($form['titel'] ?? 'Kontaktformular'));

$lines = ['Neue Nachricht über das Formular „' . $formTitle . '“ auf ' . $siteName];
$page = wd_same_site_referer($host);
if ($page !== '') {
    $lines[] = 'Seite: ' . $page;
}
$lines[] = '';
foreach ($rows as $row) {
    $lines[] = $row[0];
    $lines[] = $row[1];
    $lines[] = '';
}
$lines[] = '—';
$lines[] = 'Gesendet am ' . date('d.m.Y') . ' um ' . date('H:i') . ' Uhr.';
if ($replyTo !== '') {
    $lines[] = 'Mit „Antworten“ schreibst du direkt an ' . $replyTo . '.';
}
$text = str_replace("\n", "\r\n", implode("\n", $lines)) . "\r\n";

$eol = "\r\n";
$headers = [
    'From: ' . wd_encode_header($siteName) . ' <' . $sender . '>',
    'MIME-Version: 1.0',
    'X-Mailer: webdoodle-formular',
];
if ($replyTo !== '') {
    $headers[] = 'Reply-To: ' . $replyTo;
}
if ($attachments) {
    $boundary = 'wd-' . bin2hex(random_bytes(12));
    $headers[] = 'Content-Type: multipart/mixed; boundary="' . $boundary . '"';
    $body = '--' . $boundary . $eol
        . 'Content-Type: text/plain; charset=UTF-8' . $eol
        . 'Content-Transfer-Encoding: base64' . $eol . $eol
        . chunk_split(base64_encode($text), 76, $eol);
    foreach ($attachments as $attachment) {
        $ascii = preg_replace('/[^A-Za-z0-9._ -]/', '_', $attachment['name']);
        $body .= '--' . $boundary . $eol
            . 'Content-Type: ' . $attachment['mime'] . '; name="' . $ascii . '"' . $eol
            . 'Content-Disposition: attachment; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($attachment['name']) . $eol
            . 'Content-Transfer-Encoding: base64' . $eol . $eol
            . chunk_split(base64_encode($attachment['content']), 76, $eol);
    }
    $body .= '--' . $boundary . '--' . $eol;
} else {
    $headers[] = 'Content-Type: text/plain; charset=UTF-8';
    $headers[] = 'Content-Transfer-Encoding: base64';
    $body = chunk_split(base64_encode($text), 76, $eol);
}

$encodedSubject = wd_encode_header($subject);
$headerText = implode($eol, $headers);
$sent = @mail($recipient, $encodedSubject, $body, $headerText, '-f' . $sender);
if (!$sent) {
    // Manche Hoster erlauben keinen eigenen Envelope-Absender.
    $sent = @mail($recipient, $encodedSubject, $body, $headerText);
}
if (!$sent) {
    wd_respond(false, 'Die Nachricht konnte gerade nicht versendet werden. Bitte versuche es später erneut.', 500);
}
wd_respond(true, $successMessage);

/* ------------------------------------------------------------------ */

function wd_respond(bool $ok, string $message, int $status = 200): void
{
    http_response_code($status);
    if (stripos((string)($_SERVER['HTTP_ACCEPT'] ?? ''), 'application/json') !== false) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    $back = wd_same_site_referer(wd_request_host());
    wd_html_page($ok ? 'Danke!' : 'Das hat leider nicht geklappt.', '<p>' . wd_html($message) . '</p><p><a href="' . wd_html($back !== '' ? $back : '../') . '">Zurück zur Website</a></p>');
}

function wd_html_page(string $title, string $content): void
{
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    echo '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' . wd_html($title) . '</title>'
        . '<style>body{font:17px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;max-width:38rem;margin:10vh auto;padding:0 1.5rem;color:#22232b}h1{font-size:1.6rem;line-height:1.2}a{color:inherit}li{margin:.35rem 0}.ok{color:#287c55}.no{color:#b74450}</style>'
        . '</head><body><h1>' . wd_html($title) . '</h1>' . $content . '</body></html>';
    exit;
}

function wd_status_page(array $config): void
{
    $forms = isset($config['formulare']) && is_array($config['formulare']) ? $config['formulare'] : [];
    $uploads = false;
    foreach ($forms as $form) {
        foreach ((array)($form['felder'] ?? []) as $field) {
            if (($field['typ'] ?? '') === 'file') {
                $uploads = true;
            }
        }
    }
    $checks = [
        [wd_valid_email((string)($config['empfaenger'] ?? '')), 'Empfänger-Adresse ist eingetragen'],
        [wd_mail_available(), 'PHP darf E-Mails versenden (mail())'],
        [PHP_VERSION_ID >= 70200, 'PHP-Version ist aktuell genug (7.2 oder neuer)'],
    ];
    if (($config['captcha'] ?? 'none') === 'turnstile') {
        $checks[] = [(string)($config['turnstile_secret'] ?? '') !== '' && (function_exists('curl_init') || ini_get('allow_url_fopen')), 'Spam-Schutz (Turnstile) kann geprüft werden'];
    }
    if ($uploads) {
        $limit = min(wd_ini_bytes((string)ini_get('upload_max_filesize')), wd_ini_bytes((string)ini_get('post_max_size')));
        $checks[] = [(bool)ini_get('file_uploads') && $limit >= 2 * 1024 * 1024, 'Datei-Uploads sind erlaubt (Server-Limit: ' . wd_format_bytes($limit) . ')'];
    }
    $ready = true;
    $list = '';
    foreach ($checks as $check) {
        $ready = $ready && $check[0];
        $list .= '<li class="' . ($check[0] ? 'ok' : 'no') . '">' . ($check[0] ? '✓ ' : '✗ ') . wd_html($check[1]) . '</li>';
    }
    wd_html_page(
        $ready ? 'Formular-Empfang ist bereit.' : 'Formular-Empfang braucht noch Hilfe.',
        '<ul>' . $list . '</ul><p>' . ($ready
            ? 'Sende jetzt über deine Website eine Testnachricht und schau in dein Postfach – auch in den Spam-Ordner.'
            : 'Die Punkte mit ✗ musst du noch klären. Hinweise stehen in FORMULARVERSAND.txt im Website-Export.') . '</p>'
    );
}

function wd_html(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function wd_scalar(string $name): string
{
    $value = $_POST[$name] ?? '';
    return is_string($value) ? trim($value) : '';
}

function wd_request_host(): string
{
    $host = strtolower((string)($_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? ''));
    $host = preg_replace('/:\d+$/', '', $host);
    return preg_match('/^[a-z0-9.\-\[\]:]+$/', (string)$host) ? (string)$host : '';
}

function wd_same_site_referer(string $host): string
{
    $referer = (string)($_SERVER['HTTP_REFERER'] ?? '');
    $parts = parse_url($referer);
    if (!is_array($parts) || !in_array($parts['scheme'] ?? '', ['http', 'https'], true) || strtolower((string)($parts['host'] ?? '')) !== $host || $host === '') {
        return '';
    }
    return preg_replace('/[\x00-\x1F\x7F]/', '', $referer);
}

function wd_clean_text(string $value): ?string
{
    if ($value !== '' && preg_match('//u', $value) !== 1) {
        return null;
    }
    $value = str_replace(["\r\n", "\r"], "\n", $value);
    return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $value);
}

function wd_length(string $value): int
{
    return (int)preg_match_all('/./su', $value);
}

function wd_header_text(string $value): string
{
    $value = trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $value));
    return preg_match('//u', $value) === 1 ? $value : '';
}

function wd_encode_header(string $value): string
{
    return preg_match('/^[\x20-\x7E]*$/', $value) ? $value : '=?UTF-8?B?' . base64_encode($value) . '?=';
}

function wd_valid_email(string $value): bool
{
    return strlen($value) <= 254
        && preg_match('/^[A-Za-z0-9.!#%&*+=?^_{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/', $value) === 1
        && filter_var($value, FILTER_VALIDATE_EMAIL) !== false;
}

function wd_mail_available(): bool
{
    $disabled = array_map('trim', explode(',', strtolower((string)ini_get('disable_functions'))));
    return function_exists('mail') && !in_array('mail', $disabled, true);
}

function wd_uploaded_files(string $name): array
{
    if (!isset($_FILES[$name]) || !is_array($_FILES[$name])) {
        return [];
    }
    $entry = $_FILES[$name];
    $result = [];
    if (is_array($entry['name'])) {
        foreach (array_keys($entry['name']) as $index) {
            if (is_array($entry['name'][$index])) {
                continue;
            }
            $result[] = ['name' => (string)$entry['name'][$index], 'tmp_name' => (string)$entry['tmp_name'][$index], 'error' => (int)$entry['error'][$index]];
        }
    } else {
        $result[] = ['name' => (string)$entry['name'], 'tmp_name' => (string)$entry['tmp_name'], 'error' => (int)$entry['error']];
    }
    return array_values(array_filter($result, function ($file) {
        return $file['error'] !== UPLOAD_ERR_NO_FILE;
    }));
}

function wd_safe_filename(string $name): string
{
    $name = basename(str_replace('\\', '/', $name));
    $name = preg_match('//u', $name) === 1 ? $name : 'datei';
    $name = preg_replace('/[\x00-\x1F\x7F"\/\\\\:*?<>|]+/', '_', $name);
    $name = trim((string)$name, " .");
    if ($name === '') {
        $name = 'datei';
    }
    if (wd_length($name) > 120) {
        $extension = pathinfo($name, PATHINFO_EXTENSION);
        preg_match('/^.{0,100}/su', $name, $match);
        $name = $match[0] . ($extension !== '' ? '.' . substr($extension, 0, 12) : '');
    }
    return $name;
}

function wd_detect_mime(string $path, string $filename): string
{
    if (function_exists('finfo_open')) {
        $info = finfo_open(FILEINFO_MIME_TYPE);
        if ($info) {
            $mime = finfo_file($info, $path);
            finfo_close($info);
            if (is_string($mime) && preg_match('~^[a-z0-9.+-]+/[a-z0-9.+-]+$~i', $mime)) {
                return strtolower($mime);
            }
        }
    }
    $types = [
        'pdf' => 'application/pdf', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif',
        'webp' => 'image/webp', 'avif' => 'image/avif', 'svg' => 'image/svg+xml', 'heic' => 'image/heic', 'txt' => 'text/plain',
        'csv' => 'text/csv', 'zip' => 'application/zip', 'doc' => 'application/msword', 'xls' => 'application/vnd.ms-excel',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'odt' => 'application/vnd.oasis.opendocument.text', 'mp3' => 'audio/mpeg', 'mp4' => 'video/mp4', 'mov' => 'video/quicktime',
    ];
    $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
    return $types[$extension] ?? 'application/octet-stream';
}

function wd_file_allowed(string $filename, string $mime, array $allowed): bool
{
    $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
    $blocked = ['php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar', 'pht', 'phps', 'cgi', 'pl', 'py', 'sh', 'bash', 'exe', 'com', 'bat', 'cmd', 'msi', 'scr', 'js', 'mjs', 'vbs', 'ps1', 'jar', 'htaccess', 'htpasswd'];
    if ($extension === '' || in_array($extension, $blocked, true)) {
        return false;
    }
    if (!$allowed) {
        return true;
    }
    foreach ($allowed as $token) {
        $token = strtolower((string)$token);
        if ($token !== '' && $token[0] === '.') {
            if ('.' . $extension === $token) {
                return true;
            }
        } elseif (substr($token, -2) === '/*') {
            if (strpos($mime, substr($token, 0, -1)) === 0) {
                return true;
            }
        } elseif ($token === $mime) {
            return true;
        }
    }
    return false;
}

function wd_format_bytes(int $bytes): string
{
    if ($bytes >= 1024 * 1024) {
        return number_format($bytes / 1024 / 1024, 1, ',', '.') . ' MB';
    }
    return max(1, (int)round($bytes / 1024)) . ' KB';
}

function wd_ini_bytes(string $value): int
{
    $value = trim($value);
    $number = (int)$value;
    $unit = strtolower(substr($value, -1));
    if ($unit === 'g') {
        $number *= 1024 * 1024 * 1024;
    } elseif ($unit === 'm') {
        $number *= 1024 * 1024;
    } elseif ($unit === 'k') {
        $number *= 1024;
    }
    return $number;
}

function wd_rate_limited(int $max, int $window): bool
{
    $folders = [rtrim(sys_get_temp_dir(), '/\\') . '/webdoodle-formular-' . substr(hash('sha256', __DIR__), 0, 16), __DIR__ . '/.zaehler'];
    $folder = '';
    foreach ($folders as $candidate) {
        if ((is_dir($candidate) || @mkdir($candidate, 0700, true)) && is_writable($candidate)) {
            $folder = $candidate;
            break;
        }
    }
    if ($folder === '') {
        return false;
    }
    if ($folder === $folders[1] && !is_file($folder . '/index.html')) {
        @file_put_contents($folder . '/index.html', '');
    }
    // Es wird nur ein Prüfwert der IP-Adresse gespeichert, nicht die Adresse selbst.
    $file = $folder . '/' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unbekannt') . '|' . __DIR__) . '.txt';
    $handle = @fopen($file, 'c+');
    if (!$handle) {
        return false;
    }
    $now = time();
    flock($handle, LOCK_EX);
    $times = [];
    foreach (explode(',', (string)stream_get_contents($handle)) as $time) {
        if (preg_match('/^\d+$/D', $time) && (int)$time > $now - $window) {
            $times[] = (int)$time;
        }
    }
    $limited = count($times) >= $max;
    if (!$limited) {
        $times[] = $now;
    }
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, implode(',', $times));
    flock($handle, LOCK_UN);
    fclose($handle);
    if (random_int(1, 50) === 1) {
        foreach (glob($folder . '/*.txt') ?: [] as $old) {
            if (@filemtime($old) < $now - 86400) {
                @unlink($old);
            }
        }
    }
    return $limited;
}

/** @return bool|null true = bestätigt, false = abgelehnt, null = Prüfung nicht möglich */
function wd_verify_turnstile(string $secret, string $token, string $host)
{
    if ($token === '' || strlen($token) > 2048) {
        return false;
    }
    $payload = http_build_query(['secret' => $secret, 'response' => $token, 'remoteip' => (string)($_SERVER['REMOTE_ADDR'] ?? '')]);
    $url = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
    $response = false;
    if (function_exists('curl_init')) {
        $curl = curl_init($url);
        curl_setopt_array($curl, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $payload, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
        $response = curl_exec($curl);
        curl_close($curl);
    } elseif (ini_get('allow_url_fopen')) {
        $context = stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/x-www-form-urlencoded\r\n", 'content' => $payload, 'timeout' => 10]]);
        $response = @file_get_contents($url, false, $context);
    }
    if (!is_string($response) || $response === '') {
        return null;
    }
    $result = json_decode($response, true);
    if (!is_array($result)) {
        return null;
    }
    if (empty($result['success'])) {
        return false;
    }
    if (isset($result['action']) && $result['action'] !== 'contact') {
        return false;
    }
    if (isset($result['hostname']) && $host !== '' && strtolower((string)$result['hostname']) !== $host) {
        return false;
    }
    return true;
}
