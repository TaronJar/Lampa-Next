'use strict';

const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const http = require('node:http');
const net = require('node:net');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const RELEASE_API = 'https://api.github.com/repos/YouROK/TorrServer/releases/latest';
const ASSET_NAME = 'TorrServer-gst-windows-amd64.exe';
const HOST = '127.0.0.1';
const PORT = 8091;
const HEALTH_URL = `http://${HOST}:${PORT}/gst/echo`;
const ALLOWED_DOWNLOAD_HOSTS = new Set([
    'github.com',
    'release-assets.githubusercontent.com',
    'objects.githubusercontent.com'
]);

function createTorrServerManager(userDataPath, shell) {
    const rootPath = path.join(userDataPath, 'TorrServer');
    const configPath = path.join(rootPath, 'config');
    const dataPath = path.join(rootPath, 'data');
    const executablePath = path.join(rootPath, ASSET_NAME);
    const logPath = path.join(rootPath, 'torrserver.log');
    const statePath = path.join(rootPath, 'manager.json');

    let serverProcess = null;
    let latestReleaseCache = null;
    let latestReleaseCheckedAt = 0;
    let operation = Promise.resolve();
    let installInProgress = false;
    let installProgressState = null;

    function ensureDirectories() {
        fs.mkdirSync(configPath, { recursive: true });
        fs.mkdirSync(dataPath, { recursive: true });
    }

    function readState() {
        try {
            const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
            return {
                autoStart: state.autoStart === true,
                version: typeof state.version === 'string' ? state.version : '',
                digest: typeof state.digest === 'string' ? state.digest : ''
            };
        } catch (_) {
            return { autoStart: false, version: '', digest: '' };
        }
    }

    function writeState(state) {
        ensureDirectories();
        const tempPath = statePath + '.tmp';
        fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf8');
        fs.renameSync(tempPath, statePath);
    }

    function serialize(task) {
        const next = operation.then(task, task);
        operation = next.catch(() => {});
        return next;
    }

    function requestJson(url, redirects = 0) {
        return new Promise((resolve, reject) => {
            if (redirects > 5) return reject(new Error('Слишком много перенаправлений GitHub.'));
            const parsed = new URL(url);
            if (parsed.protocol !== 'https:' || parsed.hostname !== 'api.github.com') {
                return reject(new Error('Недопустимый адрес API TorrServer.'));
            }

            const request = https.get(parsed, {
                headers: {
                    'User-Agent': 'Lampa-Next-Desktop',
                    'Accept': 'application/vnd.github+json',
                    'X-GitHub-Api-Version': '2022-11-28'
                },
                timeout: 20000
            }, (response) => {
                if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
                    const location = response.headers.location;
                    response.resume();
                    if (!location) return reject(new Error('GitHub вернул пустое перенаправление.'));
                    return resolve(requestJson(new URL(location, parsed).href, redirects + 1));
                }

                if (response.statusCode !== 200) {
                    const statusCode = response.statusCode;
                    response.resume();
                    const error = new Error(`GitHub API вернул HTTP ${statusCode}.`);
                    error.statusCode = statusCode;
                    return reject(error);
                }

                let body = '';
                response.setEncoding('utf8');
                response.on('data', chunk => {
                    body += chunk;
                    if (body.length > 2 * 1024 * 1024) request.destroy(new Error('Ответ GitHub слишком большой.'));
                });
                response.on('end', () => {
                    try {
                        resolve(JSON.parse(body));
                    } catch (_) {
                        reject(new Error('Не удалось прочитать метаданные релиза TorrServer.'));
                    }
                });
            });

            request.on('timeout', () => request.destroy(new Error('Истекло время ожидания GitHub API.')));
            request.on('error', reject);
        });
    }

    function requestReleasePage(url, redirects = 0) {
        return new Promise((resolve, reject) => {
            if (redirects > 5) return reject(new Error('Слишком много перенаправлений страницы GitHub Releases.'));
            const parsed = new URL(url);
            if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') {
                return reject(new Error('Недопустимый адрес страницы GitHub Releases.'));
            }

            const request = https.get(parsed, {
                headers: {
                    'User-Agent': 'Lampa-Next-Desktop',
                    'Accept': 'text/html'
                },
                timeout: 20000
            }, response => {
                if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
                    const location = response.headers.location;
                    response.resume();
                    if (!location) return reject(new Error('GitHub Releases вернул пустое перенаправление.'));
                    return resolve(requestReleasePage(new URL(location, parsed).href, redirects + 1));
                }

                if (response.statusCode !== 200) {
                    const statusCode = response.statusCode;
                    response.resume();
                    const error = new Error(`Страница GitHub Releases вернула HTTP ${statusCode}.`);
                    error.statusCode = statusCode;
                    return reject(error);
                }

                let body = '';
                response.setEncoding('utf8');
                response.on('data', chunk => {
                    body += chunk;
                    if (body.length > 5 * 1024 * 1024) request.destroy(new Error('Страница GitHub Releases слишком большая.'));
                });
                response.on('end', () => resolve({ body, url: parsed.href }));
            });

            request.on('timeout', () => request.destroy(new Error('Истекло время ожидания страницы GitHub Releases.')));
            request.on('error', reject);
        });
    }

    async function getLatestReleaseFromPage() {
        const releasePage = await requestReleasePage('https://github.com/YouROK/TorrServer/releases/latest');
        const tagMatch = releasePage.url.match(/\/releases\/tag\/([^/?#]+)/i);
        if (!tagMatch) throw new Error('Не удалось определить версию TorrServer на странице GitHub Releases.');

        const tag = decodeURIComponent(tagMatch[1]);
        const assetsPage = await requestReleasePage(
            \`https://github.com/YouROK/TorrServer/releases/expanded_assets/\${encodeURIComponent(tag)}\`
        );
        const assetNameIndex = assetsPage.body.indexOf(ASSET_NAME);
        if (assetNameIndex < 0) throw new Error('На странице GitHub Releases не найден Windows GST-бинарник.');

        const assetLink = assetsPage.body.match(
            /href=["']([^"']*\/releases\/download\/[^"']*\/TorrServer-gst-windows-amd64\.exe)["']/i
        );
        if (!assetLink) throw new Error('Не удалось получить ссылку на Windows GST-бинарник из GitHub Releases.');

        // GitHub displays the SHA-256 digest beside each release asset.
        // Search only around the exact asset name to avoid using another file's digest.
        const fragment = assetsPage.body.slice(
            Math.max(0, assetNameIndex - 5000),
            Math.min(assetsPage.body.length, assetNameIndex + 5000)
        );
        const digestMatch = fragment.match(/sha256:[a-f0-9]{64}/i);
        if (!digestMatch) {
            throw new Error('GitHub API недоступен, а страница релиза не предоставила SHA-256 для TorrServer GST. Установка отменена.');
        }

        const url = new URL(assetLink[1].replace(/&amp;/g, '&'), 'https://github.com');
        if (url.protocol !== 'https:' || url.hostname !== 'github.com'
            || !url.pathname.startsWith('/YouROK/TorrServer/releases/download/')) {
            throw new Error('GitHub Releases вернул недопустимый адрес загрузки TorrServer GST.');
        }

        return {
            version: tag,
            digest: digestMatch[0].slice(7).toLowerCase(),
            url: url.href,
            size: 0
        };
    }

    async function getLatestRelease(force = false) {');
        const assetLink = assetsPage.body.match(new RegExp(
            `href=["']([^"']*/releases/download/[^"']*/${escapedName})["']`,
            'i'
        ));
        if (!assetLink) throw new Error('Не удалось получить ссылку на Windows GST-бинарник из GitHub Releases.');

        // GitHub отображает SHA-256 рядом с каждым release asset. Ищем digest
        // только в локальном фрагменте нужного asset, чтобы не взять хэш другого файла.
        const fragment = assetsPage.body.slice(
            Math.max(0, assetNameIndex - 5000),
            Math.min(assetsPage.body.length, assetNameIndex + 5000)
        );
        const digestMatch = fragment.match(/sha256:[a-f0-9]{64}/i);
        if (!digestMatch) {
            throw new Error('GitHub API недоступен, а страница релиза не предоставила SHA-256 для TorrServer GST. Установка отменена.');
        }

        const url = new URL(assetLink[1].replace(/&amp;/g, '&'), 'https://github.com');
        if (url.protocol !== 'https:' || url.hostname !== 'github.com'
            || !url.pathname.startsWith(`/YouROK/TorrServer/releases/download/`)) {
            throw new Error('GitHub Releases вернул недопустимый адрес загрузки TorrServer GST.');
        }

        return {
            version: tag,
            digest: digestMatch[0].slice(7).toLowerCase(),
            url: url.href,
            size: 0
        };
    }

    async function getLatestRelease(force = false) {
        if (!force && latestReleaseCache && Date.now() - latestReleaseCheckedAt < 10 * 60 * 1000) {
            return latestReleaseCache;
        }

        let releaseInfo;
        try {
            const release = await requestJson(RELEASE_API);
            const asset = Array.isArray(release.assets)
                ? release.assets.find(item => item.name === ASSET_NAME)
                : null;

            if (!release.tag_name || !asset || !asset.browser_download_url) {
                throw new Error('В последнем релизе не найден Windows GST-бинарник.');
            }

            const digest = typeof asset.digest === 'string' ? asset.digest.toLowerCase() : '';
            if (!/^sha256:[a-f0-9]{64}$/.test(digest)) {
                throw new Error('GitHub не предоставил корректный SHA-256 для файла TorrServer GST.');
            }

            const url = new URL(asset.browser_download_url);
            if (url.protocol !== 'https:' || url.hostname !== 'github.com') {
                throw new Error('Недопустимый адрес загрузки TorrServer GST.');
            }

            releaseInfo = {
                version: release.tag_name,
                digest: digest.slice(7),
                url: url.href,
                size: Number(asset.size) || 0
            };
        } catch (error) {
            // Резервный источник нужен только при ограничении GitHub API.
            // Для остальных ошибок не маскируем исходную проблему.
            if (error.statusCode !== 403 && error.statusCode !== 429) throw error;
            releaseInfo = await getLatestReleaseFromPage();
        }

        latestReleaseCache = releaseInfo;
        latestReleaseCheckedAt = Date.now();
        return latestReleaseCache;
    }

    function downloadAndVerify(release, destination, onProgress) {
        return new Promise((resolve, reject) => {
            const tempPath = destination + '.download';
            const hash = crypto.createHash('sha256');
            let received = 0;
            let settled = false;
            let total = release.size || 0;
            let lastProgressAt = 0;
            const startedAt = Date.now();

            const report = (phase, extra = {}) => {
                if (typeof onProgress !== 'function') return;
                try { onProgress({ phase, ...extra }); } catch (_) {}
            };

            const fail = (error) => {
                if (settled) return;
                settled = true;
                try { fs.rmSync(tempPath, { force: true }); } catch (_) {}
                reject(error);
            };

            function download(url, redirects = 0) {
                if (redirects > 8) return fail(new Error('Слишком много перенаправлений при загрузке.'));
                const parsed = new URL(url);
                if (parsed.protocol !== 'https:' || !ALLOWED_DOWNLOAD_HOSTS.has(parsed.hostname)) {
                    return fail(new Error('Загрузка с этого домена запрещена.'));
                }

                const request = https.get(parsed, {
                    headers: { 'User-Agent': 'Lampa-Next-Desktop' },
                    timeout: 60000
                }, (response) => {
                    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
                        const location = response.headers.location;
                        response.resume();
                        if (!location) return fail(new Error('Сервер загрузки вернул пустое перенаправление.'));
                        return download(new URL(location, parsed).href, redirects + 1);
                    }

                    if (response.statusCode !== 200) {
                        response.resume();
                        return fail(new Error(`Загрузка TorrServer GST завершилась с HTTP ${response.statusCode}.`));
                    }

                    total = Number(response.headers['content-length']) || total;
                    report('downloading', { received: 0, total, percent: 0, speed: 0, eta: null });
                    const output = fs.createWriteStream(tempPath, { flags: 'w' });
                    response.on('data', chunk => {
                        received += chunk.length;
                        hash.update(chunk);

                        const now = Date.now();
                        if (now - lastProgressAt >= 200 || (total && received >= total)) {
                            lastProgressAt = now;
                            const elapsed = Math.max(1, now - startedAt) / 1000;
                            const speed = received / elapsed;
                            report('downloading', {
                                received,
                                total,
                                percent: total ? Math.min(100, Math.round(received / total * 100)) : 0,
                                speed: Math.round(speed),
                                eta: total && speed > 0 ? Math.max(0, Math.ceil((total - received) / speed)) : null
                            });
                        }
                    });
                    response.on('error', fail);
                    output.on('error', fail);
                    output.on('finish', () => {
                        if (settled) return;
                        report('verifying', { received, total, percent: 100, speed: 0, eta: null });
                        const actualDigest = hash.digest('hex');
                        if (actualDigest !== release.digest) {
                            return fail(new Error('SHA-256 загруженного файла не совпадает с официальным digest. Установка отменена.'));
                        }
                        if (release.size && received !== release.size) {
                            return fail(new Error('Размер загруженного файла не совпадает с метаданными релиза.'));
                        }
                        settled = true;
                        resolve(tempPath);
                    });
                    response.pipe(output);
                });

                request.on('timeout', () => request.destroy(new Error('Истекло время загрузки TorrServer GST.')));
                request.on('error', fail);
            }

            download(release.url);
        });
    }

    function updateGStreamerSettings(config) {
        return new Promise((resolve, reject) => {
            const body = JSON.stringify({ action: 'set', config });
            const request = http.request(`http://${HOST}:${PORT}/gst/settings`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(body)
                },
                timeout: 5000
            }, response => {
                let responseBody = '';
                response.setEncoding('utf8');
                response.on('data', chunk => {
                    responseBody += chunk;
                    if (responseBody.length > 64 * 1024) request.destroy(new Error('Ответ настроек TorrServer GST слишком большой.'));
                });
                response.on('end', () => {
                    if (response.statusCode < 200 || response.statusCode >= 300) {
                        return reject(new Error(`Не удалось сохранить настройки GStreamer: HTTP ${response.statusCode}.`));
                    }
                    resolve(true);
                });
            });

            request.on('timeout', () => request.destroy(new Error('Истекло время ожидания сохранения настроек GStreamer.')));
            request.on('error', reject);
            request.end(body);
        });
    }

    async function enableDefaultAviTranscoding() {
        const response = await requestEndpoint('/gst/settings', 5000, 64 * 1024);
        if (!response.reachable) {
            throw new Error('Не удалось получить настройки GStreamer после запуска TorrServer GST.');
        }

        let settings;
        try {
            settings = JSON.parse(response.body);
        } catch (_) {
            throw new Error('TorrServer GST вернул некорректные настройки GStreamer.');
        }

        if (!settings.built_in || !settings.config || typeof settings.config !== 'object') {
            throw new Error('В установленной сборке TorrServer GST недоступны настройки GStreamer.');
        }

        await updateGStreamerSettings({
            ...settings.config,
            TranscodeAVI: true
        });
    }

    function requestEndpoint(endpoint, timeout = 1200, maxBodyLength = 256) {
        return new Promise(resolve => {
            const request = http.get(`http://${HOST}:${PORT}${endpoint}`, response => {
                let body = '';
                response.setEncoding('utf8');
                response.on('data', chunk => {
                    if (body.length < maxBodyLength) body += chunk.slice(0, maxBodyLength - body.length);
                });
                response.on('end', () => {
                    resolve({
                        reachable: response.statusCode >= 200 && response.statusCode < 300,
                        statusCode: response.statusCode || 0,
                        body: body.trim()
                    });
                });
            });
            request.setTimeout(timeout, () => request.destroy());
            request.on('error', () => resolve({ reachable: false, statusCode: 0, body: '' }));
        });
    }

    function isPortOpen(timeout = 700) {
        return new Promise(resolve => {
            const socket = net.createConnection({ host: HOST, port: PORT });
            let settled = false;
            const finish = value => {
                if (settled) return;
                settled = true;
                socket.destroy();
                resolve(value);
            };

            socket.setTimeout(timeout, () => finish(false));
            socket.once('connect', () => finish(true));
            socket.once('error', () => finish(false));
        });
    }

    async function detectServer() {
        const [gst, ordinary] = await Promise.all([
            requestEndpoint('/gst/echo'),
            requestEndpoint('/echo')
        ]);

        if (gst.reachable) {
            return {
                type: 'gst',
                version: ordinary.reachable ? ordinary.body : '',
                gstAvailable: true
            };
        }

        if (ordinary.reachable) {
            return {
                type: 'ordinary',
                version: ordinary.body,
                gstAvailable: false
            };
        }

        if (await isPortOpen()) {
            return { type: 'other', version: '', gstAvailable: false };
        }

        return { type: 'none', version: '', gstAvailable: false };
    }

    async function checkHealth(timeout = 1200) {
        return (await requestEndpoint('/gst/echo', timeout)).reachable;
    }

    function waitForHealth(timeout = 20000) {
        return new Promise(resolve => {
            const startedAt = Date.now();
            const check = async () => {
                if (await checkHealth(1000)) return resolve(true);
                if (Date.now() - startedAt >= timeout) return resolve(false);
                setTimeout(check, 500);
            };
            check();
        });
    }

    function appendLog(message) {
        ensureDirectories();
        fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${message}\n`, 'utf8');
    }

    async function startInternal() {
        if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('TorrServer GST-менеджер поддерживается только в Windows x64.');
        if (!fs.existsSync(executablePath)) throw new Error('TorrServer GST ещё не установлен.');

        const detected = await detectServer();
        if (detected.type === 'gst') {
            return {
                ok: true,
                alreadyRunning: true,
                external: !(serverProcess && serverProcess.exitCode === null),
                serverType: 'gst'
            };
        }
        if (detected.type === 'ordinary') {
            throw new Error(`На порту ${PORT} уже работает обычный TorrServer. Lampa Next не будет останавливать его или запускать второй сервер. Остановите обычный TorrServer либо измените его порт.`);
        }
        if (detected.type === 'other') {
            throw new Error(`Порт ${PORT} занят другим приложением. Lampa Next не будет завершать неизвестный процесс. Освободите его перед запуском TorrServer GST.`);
        }

        if (serverProcess && serverProcess.exitCode === null) {
            const healthy = await waitForHealth(5000);
            if (healthy) return { ok: true, alreadyRunning: true, serverType: 'gst' };
            throw new Error('Процесс TorrServer GST, запущенный Lampa Next, не отвечает. Проверьте журнал.');
        }

        ensureDirectories();
        const child = spawn(executablePath, [
            '--port', String(PORT),
            '--ip', HOST,
            '--path', configPath,
            '--logpath', logPath
        ], {
            cwd: rootPath,
            shell: false,
            windowsHide: true,
            stdio: 'ignore'
        });

        serverProcess = child;
        child.once('error', error => {
            appendLog('Ошибка запуска процесса: ' + error.message);
            if (serverProcess === child) serverProcess = null;
        });
        child.once('exit', (code, signal) => {
            appendLog(`Процесс завершён: code=${code}, signal=${signal || 'none'}`);
            if (serverProcess === child) serverProcess = null;
        });

        if (!await waitForHealth(25000)) {
            if (serverProcess === child && child.exitCode === null) child.kill();
            throw new Error(`TorrServer GST не ответил на проверку /gst/echo. Проверьте порт ${PORT} и журнал.`);
        }

        return { ok: true };
    }

    async function stopInternal() {
        const child = serverProcess;
        if (!child || child.exitCode !== null) {
            serverProcess = null;
            return { ok: true, alreadyStopped: true };
        }

        child.kill();
        const stopped = await new Promise(resolve => {
            const timer = setTimeout(() => resolve(false), 5000);
            child.once('exit', () => {
                clearTimeout(timer);
                resolve(true);
            });
        });

        if (!stopped && child.exitCode === null) child.kill();
        if (serverProcess === child) serverProcess = null;
        return { ok: true };
    }

    async function status() {
        const state = readState();
        const installed = fs.existsSync(executablePath);
        const fileDigest = installed
            ? crypto.createHash('sha256').update(fs.readFileSync(executablePath)).digest('hex')
            : '';
        const fileModified = Boolean(state.digest && fileDigest && state.digest !== fileDigest);
        const detected = await detectServer();
        const managedProcess = Boolean(serverProcess && serverProcess.exitCode === null);
        const serverType = detected.type === 'gst'
            ? (managedProcess ? 'managed-gst' : 'external-gst')
            : detected.type;
        // Версию работающего GST берём из API. Если сервер остановлен,
        // используем сохранённую версию только когда SHA-256 файла совпадает.
        const currentVersion = detected.type === 'gst' && detected.version
            ? detected.version
            : (state.digest && fileDigest && !fileModified ? state.version : '');

        return {
            installed,
            running: detected.type === 'gst',
            gstAvailable: detected.gstAvailable,
            serverType,
            serverVersion: detected.type === 'gst' ? detected.version : '',
            fileModified,
            fileDigestAvailable: Boolean(fileDigest),
            
            externalServer: detected.type !== 'none' && !(managedProcess && detected.type === 'gst'),
            managedProcess,
            managedRunning: managedProcess && detected.type === 'gst',
            version: currentVersion || '',
            latestVersion: '',
            updateAvailable: false,
            updatesChecked: false,
            autoStart: state.autoStart,
            port: PORT,
            directory: rootPath,
            logPath,
            updateError: ''
        };
    }

    async function checkUpdates() {
        // Release checks are relevant only after the managed GST binary is installed.
        if (!fs.existsSync(executablePath)) {
            return {
                latestVersion: '',
                updateAvailable: false,
                updatesChecked: false,
                updateError: ''
            };
        }

        try {
            const latest = await getLatestRelease();
            const fileDigest = crypto.createHash('sha256').update(fs.readFileSync(executablePath)).digest('hex');
            return {
                latestVersion: latest.version,
                // Сравниваем сам бинарник, а не manager.json: ручная замена EXE
                // больше не приводит к ложному статусу «обновлений нет».
                updateAvailable: fileDigest !== latest.digest,
                updatesChecked: true,
                updateError: ''
            };
        } catch (error) {
            return {
                latestVersion: '',
                updateAvailable: false,
                updatesChecked: true,
                updateError: error.message
            };
        }
    }

    async function install(onProgress) {
        if (installInProgress) throw new Error('Установка TorrServer GST уже выполняется.');
        installInProgress = true;
        installProgressState = { phase: 'checking', percent: 0 };

        return serialize(async () => {
            const report = (phase, extra = {}) => {
                installProgressState = { phase, ...extra };
                if (typeof onProgress === 'function') {
                    try { onProgress(installProgressState); } catch (_) {}
                }
            };

            report('checking');
            const release = await getLatestRelease(true);
            report('preparing');
            await stopInternal();
            const detected = await detectServer();
            if (detected.type === 'gst') {
                throw new Error(`На порту ${PORT} уже работает внешний TorrServer GST. Lampa Next не будет останавливать чужой процесс. Остановите его перед установкой или обновлением.`);
            }
            if (detected.type === 'ordinary') {
                throw new Error(`На порту ${PORT} уже работает обычный TorrServer. Lampa Next не будет останавливать его. Остановите его или измените порт перед установкой GST.`);
            }
            if (detected.type === 'other') {
                throw new Error(`Порт ${PORT} занят другим приложением. Освободите его перед установкой и запуском TorrServer GST.`);
            }
            ensureDirectories();

            const tempPath = await downloadAndVerify(release, executablePath, progress => report(progress.phase, progress));
            report('installing', { percent: 100 });
            const backupPath = executablePath + '.previous';
            try {
                if (fs.existsSync(executablePath)) {
                    fs.rmSync(backupPath, { force: true });
                    fs.renameSync(executablePath, backupPath);
                }
                fs.renameSync(tempPath, executablePath);
                writeState({
                    ...readState(),
                    version: release.version,
                    digest: release.digest
                });
                fs.rmSync(backupPath, { force: true });
            } catch (error) {
                fs.rmSync(executablePath, { force: true });
                if (fs.existsSync(backupPath)) fs.renameSync(backupPath, executablePath);
                throw error;
            } finally {
                fs.rmSync(tempPath, { force: true });
            }

            report('starting', { percent: 100 });
            await startInternal();
            await enableDefaultAviTranscoding();
            writeState({ ...readState(), autoStart: true });
            report('completed', { percent: 100 });
            const result = await status();
            installProgressState = null;
            installInProgress = false;
            return result;
        }).catch(error => {
            installProgressState = { phase: 'failed', message: error.message || 'Установка не выполнена.' };
            if (typeof onProgress === 'function') {
                try { onProgress(installProgressState); } catch (_) {}
            }
            installInProgress = false;
            throw error;
        });
    }

    function getInstallProgress() {
        return {
            inProgress: installInProgress,
            ...(installProgressState || {})
        };
    }

    function start() {
        return serialize(async () => {
            await startInternal();
            return status();
        });
    }

    function stop() {
        return serialize(async () => {
            await stopInternal();
            return status();
        });
    }

    function restart() {
        return serialize(async () => {
            await stopInternal();
            await startInternal();
            return status();
        });
    }

    function toggleAutoStart(enabled) {
        const state = readState();
        writeState({ ...state, autoStart: enabled === true });
        return status();
    }

    async function openFolder() {
        ensureDirectories();
        const error = await shell.openPath(rootPath);
        if (error) throw new Error(error);
        return { ok: true };
    }

    async function openLogs() {
        ensureDirectories();
        if (!fs.existsSync(logPath)) fs.writeFileSync(logPath, '', 'utf8');
        const error = await shell.openPath(logPath);
        if (error) throw new Error(error);
        return { ok: true };
    }

    async function uninstall() {
        return serialize(async () => {
            await stopInternal();
            fs.rmSync(executablePath, { force: true });
            fs.rmSync(executablePath + '.download', { force: true });
            const state = readState();
            writeState({ ...state, version: '', digest: '', autoStart: false });
            return status();
        });
    }

    function shutdown() {
        if (serverProcess && serverProcess.exitCode === null) {
            serverProcess.kill();
            serverProcess = null;
        }
    }

    async function startOnLaunch() {
        const state = readState();
        if (state.autoStart && fs.existsSync(executablePath)) {
            try {
                await start();
            } catch (error) {
                appendLog('Автозапуск не удался: ' + error.message);
                console.error('[TorrServer GST] Автозапуск не удался:', error);
            }
        }
    }

    return {
        status,
        checkUpdates,
        install,
        getInstallProgress,
        start,
        stop,
        restart,
        toggleAutoStart,
        openFolder,
        openLogs,
        uninstall,
        shutdown,
        startOnLaunch
    };
}

module.exports = createTorrServerManager;
