/** Что-бы все не пропало! **/
process.on('uncaughtException', function (err) {
    console.log(err)
});


const { finished } = require('node:stream/promises');
const { src, dest, series, parallel } = require('gulp');

var concat         = require('gulp-concat'),
    chokidar       = require('chokidar'),
    uglify         = require('gulp-uglify-es').default,
    uglifycss      = require('gulp-uglifycss'),
    browser        = require('browser-sync').create(),
    changed        = require('gulp-changed'),
    sass           = require('gulp-sass')(require('sass')),
    autoprefixer   = require('gulp-autoprefixer'),
    fileinclude    = require('gulp-file-include'),
    replace        = require('gulp-replace'),
    fs             = require('fs'),
    worker         = require('rollup-plugin-web-worker-loader'),
    crypto         = require('crypto');

var source = require('vinyl-source-stream');
var buffer = require('vinyl-buffer');
var rollup = require('@rollup/stream');
var path   = require('path');

var doctrine = require('doctrine');

// *Optional* Depends on what JS features you want vs what browsers you need to support
// *Not needed* for basic ES6 module import syntax support
var babel = require('@rollup/plugin-babel').babel;
// Add support for require() syntax
var commonjs = require('@rollup/plugin-commonjs');
// Add support for importing from node_modules folder like import x from 'module-name'
var nodeResolve = require('@rollup/plugin-node-resolve').nodeResolve;


var cache;

var srcFolder = './src/';
var dstFolder = './dest/';
var pubFolder = './public/';
var bulFolder = './build/';
var idxFolder = './index/';
var plgFolder = './plugins/';
var docFolder = './build/doc/';

var isDebugEnabled = false;

function merge() {
    let plugins = [babel({
        babelHelpers: 'bundled',
        presets: ['@babel/preset-env']
    }), commonjs(), nodeResolve(), worker()]

    return rollup({
        input: srcFolder + "app.js",
        plugins: plugins,
        output: {
            format: 'iife',
            sourcemap: isDebugEnabled ? 'inline' : false
        },
        onwarn: function (message) {
            return;
        }
    })
        .on('bundle', function (bundle) {
            // cache
        })
        .pipe(source('app.js'))
        .pipe(buffer())
        //.pipe(uglify())
        .pipe(replace(/return kIsNodeJS/g, "return false"))
        .pipe(replace(/return kIsNodeJS/g, "return false"))
        .pipe(dest(dstFolder));
}

function bubbleFile(name) {
    let plug = [babel({
        babelHelpers: 'bundled',
        presets: ['@babel/preset-env']
    }), commonjs(), nodeResolve()]

    return rollup({
        input: plgFolder + name,
        plugins: plug,
        output: {
            format: 'iife',
            sourcemap: isDebugEnabled ? 'inline' : false,
            sourcemapPathTransform: isDebugEnabled ? pluginSourcemapPathTransform : undefined
        },
        onwarn: function (message) {
            return;
        }
    })
        .pipe(source(name))
        .pipe(buffer())
        .pipe(fileinclude({
            prefix: '@@',
            basepath: '@file'
        }))
        .pipe(dest(dstFolder));
}

function getFileHash(path) {
    const fileBuffer = fs.readFileSync(path);
    const hashSum = crypto.createHash('md5');
    hashSum.update(fileBuffer);
    return hashSum.digest('hex');
}

function plugins() {
    const streams = [];

    fs.readdirSync(plgFolder)
        .filter(function (file) {
            return fs.statSync(plgFolder + '/' + file).isDirectory();
        })
        .forEach(folder => {
            streams.push(bubbleFile(folder + '/' + folder + '.js'));
            streams.push(plugin_sass(plgFolder + '/' + folder));
        });

    return Promise.all(
        streams.map(stream => finished(stream, { cleanup: true }))
    );
}

function plugin_sass(plugin_src){
    return src(plugin_src+'/css/*.scss')
        .pipe(sass.sync().on('error', sass.logError)) // Преобразуем Sass в CSS посредством gulp-sass
        .pipe(autoprefixer(['last 100 versions', '> 1%', 'ie 8', 'ie 7', 'ios 6', 'android 4'], { cascade: true })) // Создаем префиксы
        .pipe(uglifycss({
            "maxLineLen": 80,
            "uglyComments": true
        }))
        .pipe(replace(/\n/g, ''))
        .pipe(replace(/"/g, "'"))
        .pipe(dest(plugin_src+'/css'))
}

var copy_timer;

/** Обновляем файл для WEB **/
async function build_web() {
    await new Promise(resolve => setTimeout(resolve, 500));

    let date = new Date();
    let full_date = date.getFullYear() + '-' +
        ('0' + (date.getMonth() + 1)).slice(-2) + '-' +
        ('0' + date.getDate()).slice(-2) + ' ' +
        ('0' + date.getHours()).slice(-2) + ':' +
        ('0' + date.getMinutes()).slice(-2);

    const streams = [];

    streams.push(
        src(dstFolder + 'app.js')
            .pipe(replace('{__APP_HASH__}', getFileHash(dstFolder + '/app.js')))
            .pipe(replace('{__APP_BUILD__}', full_date))
            .pipe(dest(bulFolder + 'web/'))
    );

    fs.readdirSync(dstFolder)
        .filter(function (file) {
            return fs.statSync(dstFolder + '/' + file).isDirectory();
        })
        .forEach(folder => {
            streams.push(
                src([dstFolder + folder + '/' + folder + '.js'])
                    .pipe(dest(bulFolder + 'web/plugins'))
            );
        });

    await Promise.all(
        streams.map(stream => finished(stream, { cleanup: true }))
    );
}

function write_manifest(done){
    var manifest = fs.readFileSync(srcFolder+'core/manifest.js', 'utf8')
    var hash     = getFileHash(dstFolder + '/app.js')

    var app_version = manifest.match(/app_version: '(.*?)',/)[1]
    var css_version = manifest.match(/css_version: '(.*?)',/)[1]

    var object = {
        app_version: app_version,
        css_version: css_version,
        css_digital: parseInt(css_version.replace(/\./g,'')),
        app_digital: parseInt(app_version.replace(/\./g,'')),
        time: Date.now(),
        hash: hash
    }

    console.log('assembly', object)

    fs.writeFileSync(idxFolder+'github/assembly.json', JSON.stringify(object, null, 4))

    done()
}

/** Публикуем для WEB платформы **/
function public_task(path){
    return src(dstFolder + '/app.min.js').pipe(dest(bulFolder+path));
}

function lang_task(){
    return src(srcFolder + '/lang/*.js').pipe(dest(pubFolder + '/lang'));
}

function public_webos(){
    return public_task('webos/');
}
function public_tizen(){
    return public_task('tizen/');
}
function public_github(){
    return public_task('github/lampa/');
}

function index_webos(){
    return src(idxFolder + '/webos/**/*').pipe(dest(bulFolder+'webos/'));
}
function index_tizen(){
    return src(idxFolder + '/tizen/**/*').pipe(dest(bulFolder+'tizen/'));
}
function index_github(){
    return src(idxFolder + '/github/**/*').pipe(dest(bulFolder+'github/lampa/'));
}

/** Сверяем файлы **/
function sync_task(path){
    return src([pubFolder + '**/*'], { encoding: false })
        .pipe(changed(bulFolder+path))
        .pipe(dest(bulFolder+path));
}

function sync_web(){
    return sync_task('web/');
}

// Полная синхронизация ресурсов для Electron.
// Не используем gulp-changed: при сборке приложения должны обновляться
// все файлы public, включая заставку и HTML.
function sync_web_desktop(){
    return src([pubFolder + '**/*'], { encoding: false })
        .pipe(dest(bulFolder + 'web/'));
}
function sync_webos(){
    return sync_task('webos/');
}
function sync_tizen(){
    return sync_task('tizen/');
}
function sync_github(){
    return sync_task('github/lampa/');
}
function sync_doc(){
    return src([idxFolder + 'doc/' + '**/*'])
        .pipe(changed(docFolder))
        .pipe(dest(docFolder));
}

/** Следим за изменениями в файлах **/
function watch(done){
    var watcher = chokidar.watch([srcFolder,pubFolder,plgFolder], { persistent: true, ignored: [pubFolder + '/lang']});

    var timer;
    var change = function(path){
        clearTimeout(timer)

        if(path.indexOf('.css') > -1) return;

        timer = setTimeout(
            series(merge, plugins, sass_task, lang_task, sync_web, build_web)
        ,5000)
    }

    watcher.on('add', function(path) {
        console.log('File', path, 'has been added');

        change(path)
    })
    .on('change', function(path) {
        console.log('File', path, 'has been changed');

        change(path)
    })
    .on('unlink', function(path) {
        console.log('File', path, 'has been unlink');

        change(path)
    })

    done();
}

function browser_sync(done) {
    browser.init({
        server: {
            baseDir: bulFolder+'web/'
        },
        open: false,
        notify: false,
        ghostMode: false,
    });

    done();
}

function sass_task(){
    return src(srcFolder+'/sass/*.scss')
        .pipe(sass.sync().on('error', sass.logError)) // Преобразуем Sass в CSS посредством gulp-sass
        .pipe(autoprefixer(['last 100 versions', '> 1%', 'ie 8', 'ie 7', 'ios 6', 'android 4'], { cascade: true })) // Создаем префиксы
        .pipe(dest(pubFolder+'/css'))
        .pipe(browser.reload({stream: true}))
}

// Компиляция SCSS для Electron без BrowserSync reload stream.
function sass_task_desktop(){
    return src(srcFolder+'/sass/*.scss')
        .pipe(sass.sync().on('error', sass.logError))
        .pipe(autoprefixer(['last 100 versions', '> 1%', 'ie 8', 'ie 7', 'ios 6', 'android 4'], { cascade: true }))
        .pipe(dest(pubFolder+'/css'))
}

function uglify_task() {
    let date      = new Date();
    let full_date = date.getFullYear() + '-' +
                    ('0' + (date.getMonth()+1)).slice(-2) + '-' +
                    ('0' + date.getDate()).slice(-2) + ' ' +
                    ('0' + date.getHours()).slice(-2) + ':' +
                    ('0' + date.getMinutes()).slice(-2);

    return src([dstFolder+'app.js'])
        .pipe(replace('{__APP_HASH__}', getFileHash(dstFolder + '/app.js')))
        .pipe(replace('{__APP_BUILD__}', full_date))
        .pipe(concat('app.min.js')).pipe(dest(dstFolder));


    return src([dstFolder+'app.js']).pipe(concat('app.min.js')).pipe(dest(dstFolder));
}

function test(done){
    lang_task()
    done();
}

function enable_debug_mode(done){
    console.log("build with sourcemaps!")
    isDebugEnabled = true;
    done()
}


function devColor(code, value) {
    if (!process.stdout.isTTY || process.env.NO_COLOR) return value;
    return '\u001b[' + code + 'm' + value + '\u001b[0m';
}

function devLog(tag, message, color) {
    const time = new Date().toLocaleTimeString('en-GB', { hour12: false });
    const label = devColor(color || '36;1', tag.padEnd(8));
    console.log(devColor('90', time) + '  ' + label + ' ' + message);
}

function devTask(name, task) {
    return async function () {
        const started = Date.now();
        devLog('BUILD', name + '...', '34;1');

        try {
            const result = task();

            if (result && typeof result.then === 'function') {
                await result;
            } else if (result && typeof result.on === 'function') {
                await finished(result, { cleanup: true });
            }

            devLog('DONE', name + ' (' + ((Date.now() - started) / 1000).toFixed(1) + 's)', '32;1');
        } catch (error) {
            devLog('ERROR', name + ': ' + error.message, '31;1');
            throw error;
        }
    };
}

function createDevBuildPipeline() {
    return series(
        devTask('Core JavaScript', merge),
        devTask('Plugins', plugins),
        devTask('Styles (SCSS)', sass_task_desktop),
        devTask('Languages', lang_task),
        devTask('Web assets', sync_web),
        devTask('Final build', build_web)
    );
}

/**
 * преобразует путь к исходному файлу
 * @param {string} relativeSourcePath 
 * @param {string} sourcemapPath 
 * @returns {string} a new path to source
 */
function pluginSourcemapPathTransform(relativeSourcePath, sourcemapPath) {
    const plgFolderLen = plgFolder.length-2;
    const newPath = relativeSourcePath.substring(plgFolderLen);
    return newPath;
}

function buildDoc(done){
    let data = []

    function scan(directory){
        let files = fs.readdirSync(directory)

        files.forEach(file => {
            let filePath = path.join(directory, file)
            let stat = fs.statSync(filePath)

            if (stat.isDirectory()) scan(filePath)
            else{
                let code = fs.readFileSync(filePath, 'utf8') + ''

                console.log('scan', filePath)

                let comments = code.match(/\/\*[\s\S]*?\*\/|([^:]|^)\/\/.*$/gm)

                if(comments){
                    comments.forEach(comment => {
                        let parsedComment = doctrine.parse(comment, { unwrap: true });

                        if(parsedComment.tags.find(t=>t.title == 'doc')){
                            let params = parsedComment.tags.filter(t=>['doc','name','alias'].indexOf(t.title) == -1)
                            let category = parsedComment.tags.find(t=>t.title == 'alias')
                            let name = parsedComment.tags.find(t=>t.title == 'name')
                            
                            //console.log(JSON.stringify(parsedComment.tags, null, 4))
                            
                            data.push({
                                file: filePath,
                                params: params.map(p=>({param: p.name || p.title, desc: p.description || '', type: p.type ? p.type.name : 'any'})),
                                desc: parsedComment.description,
                                category: category ? category.name : 'other',
                                name: name ? name.name : 'unknown'
                            })
                        }
                    })
                }
            }
        })
    }
    
    scan(srcFolder)

    let doc = fs.readFileSync(idxFolder+'doc/index.html', 'utf8')

    doc = doc.replace('{data}', JSON.stringify(data))

    fs.writeFileSync(docFolder+'data.json', JSON.stringify(data))
    fs.writeFileSync(docFolder+'index.html', doc)

    done()
}


/** Режим разработки Electron Desktop **/
function dev(done) {
    const { spawn } = require('node:child_process');
    const electronPath = require('electron');

    let electronProcess = null;
    let rendererTimer = null;
    let desktopTimer = null;
    let buildRunning = false;
    let buildQueued = false;
    let restarting = false;
    let stopping = false;

    const rendererWatcher = chokidar.watch(
        [srcFolder, pubFolder, plgFolder],
        {
            persistent: true,
            ignoreInitial: true,
            ignored: [
                filePath => path.resolve(filePath).startsWith(
                    path.resolve(pubFolder, 'lang') + path.sep
                ),
                filePath => path.resolve(filePath).startsWith(
                    path.resolve(plgFolder) + path.sep
                ) && path.extname(filePath) === '.css'
            ],
            awaitWriteFinish: {
                stabilityThreshold: 300,
                pollInterval: 100
            }
        }
    );

    const desktopWatcher = chokidar.watch(
        ['desktop/main', 'desktop/preload'],
        {
            persistent: true,
            ignoreInitial: true,
            awaitWriteFinish: {
                stabilityThreshold: 300,
                pollInterval: 100
            }
        }
    );

    function launchElectron() {
        if (stopping) return;

        devLog('ELECTRON', 'Starting application...', '35;1');

        electronProcess = spawn(electronPath, ['.'], {
            cwd: process.cwd(),
            env: Object.assign({}, process.env, { LAMPA_DEV: '1' }),
            stdio: ['inherit', 'inherit', 'pipe']
        });

        let stderrBuffer = '';

        const ignoredChromiumError = /^\[\d+:\d+\/[^:]+:ERROR:net\\socket\\ssl_client_socket_impl\.cc:\d+\] handshake failed; returned -1, SSL error code 1, net_error -101$/;

        electronProcess.stderr.setEncoding('utf8');

        electronProcess.stderr.on('data', chunk => {
            stderrBuffer += chunk;

            const lines = stderrBuffer.split(/\r?\n/);
            stderrBuffer = lines.pop();

            for (const line of lines) {
                if (!ignoredChromiumError.test(line)) {
                    process.stderr.write(line + '\n');
                }
            }
        });

        electronProcess.stderr.on('end', () => {
            if (stderrBuffer && !ignoredChromiumError.test(stderrBuffer)) {
                process.stderr.write(stderrBuffer);
            }

            stderrBuffer = '';
        });

        electronProcess.on('error', error => {
            devLog('ERROR', 'Unable to start Electron: ' + error.message, '31;1');
            electronProcess = null;
        });

        electronProcess.on('exit', (code, signal) => {
            devLog('ELECTRON', 'Process exited: ' + (code === null ? signal : code), '90');
            electronProcess = null;

            if (restarting && !stopping) {
                restarting = false;
                launchElectron();
            }
        });
    }

    function restartElectron() {
        if (stopping) return;

        if (!electronProcess) {
            launchElectron();
            return;
        }

        if (restarting) return;

        devLog('RESTART', 'Main/Preload changed. Restarting Electron...', '33;1');
        restarting = true;
        electronProcess.kill();
    }

    function runRendererBuild() {
        if (stopping) return;

        if (buildRunning) {
            buildQueued = true;
            return;
        }

        buildRunning = true;
        devLog('CHANGE', 'Renderer files changed. Rebuilding...', '36;1');

        createDevBuildPipeline()(error => {
            buildRunning = false;

            if (error) {
                devLog('ERROR', 'Build failed. The current Lampa window was not reloaded.', '31;1');
            } else {
                devLog('RELOAD', 'Build complete. Refreshing Lampa...', '32;1');

                const reloadSignal = path.resolve(bulFolder, 'web/.desktop-reload');
                fs.writeFileSync(reloadSignal, String(Date.now()));
            }

            if (buildQueued) {
                buildQueued = false;
                runRendererBuild();
            }
        });
    }

    function isGeneratedRendererFile(filePath) {
        const normalize = value => path.resolve(value).split(path.sep).join('/').toLowerCase();
        const normalized = normalize(filePath);
        const publicLang = normalize(path.join(pubFolder, 'lang')) + '/';
        const publicAppCss = normalize(path.join(pubFolder, 'css/app.css'));
        const pluginsRoot = normalize(plgFolder) + '/';

        return normalized.startsWith(publicLang) ||
            normalized === publicAppCss ||
            (normalized.startsWith(pluginsRoot) && normalized.endsWith('.css'));
    }

    function scheduleRendererBuild(filePath) {
        if (isGeneratedRendererFile(filePath)) return;

        devLog('WATCH', filePath, '90');
        clearTimeout(rendererTimer);
        rendererTimer = setTimeout(runRendererBuild, 500);
    }

    function scheduleElectronRestart() {
        clearTimeout(desktopTimer);
        desktopTimer = setTimeout(restartElectron, 500);
    }

    rendererWatcher
        .on('add', scheduleRendererBuild)
        .on('change', scheduleRendererBuild)
        .on('unlink', scheduleRendererBuild)
        .on('error', error => devLog('ERROR', 'Lampa watcher: ' + error.message, '31;1'));

    desktopWatcher
        .on('add', scheduleElectronRestart)
        .on('change', scheduleElectronRestart)
        .on('unlink', scheduleElectronRestart)
        .on('error', error => devLog('ERROR', 'Desktop watcher: ' + error.message, '31;1'));

    function cleanup() {
        stopping = true;
        clearTimeout(rendererTimer);
        clearTimeout(desktopTimer);
        rendererWatcher.close();
        desktopWatcher.close();

        if (electronProcess) {
            electronProcess.kill();
            electronProcess = null;
        }
    }

    process.once('exit', cleanup);

    console.log('');
    console.log(devColor('36;1', '  LAMPA NEXT DESKTOP'));
    console.log(devColor('90', '  Development environment'));
    console.log(devColor('90', '  -----------------------------------------------'));
    devLog('START', 'Preparing initial build...', '36;1');
    createDevBuildPipeline()(error => {
        if (error) {
            devLog('ERROR', 'Initial build failed. Electron was not started.', '31;1');
            done(error);
            return;
        }

        launchElectron();
        devLog('READY', 'Development mode is running.', '32;1');
        devLog('WATCH', 'src/, public/, plugins/  -> rebuild + reload', '90');
        devLog('WATCH', 'desktop/main/, desktop/preload/ -> Electron restart', '90');
        console.log(devColor('90', '  -----------------------------------------------'));
        devLog('WAIT', 'Watching for file changes...', '36;1');
        done();
    });
}

exports.pack_webos   = series(sync_webos, uglify_task, public_webos, index_webos);
exports.pack_tizen   = series(sync_tizen, uglify_task, public_tizen, index_tizen);
exports.pack_github  = series(sync_github, uglify_task, public_github, write_manifest, index_github);
exports.pack_plugins = series(plugins);
exports.test         = series(test);
exports.default = parallel(watch, browser_sync);
exports.debug = series(enable_debug_mode, this.default)
exports.doc = series(sync_doc, buildDoc)
exports.write_manifest = series(write_manifest)
exports.build_desktop = series(merge, plugins, sass_task_desktop, lang_task, sync_web_desktop, build_web)
exports.dev = dev;
