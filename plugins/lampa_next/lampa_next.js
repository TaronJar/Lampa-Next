let component = 'lampa_next'

const icon = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="1" y="1" width="22" height="22" rx="3.2" stroke="white" stroke-width="1.8"/>
    <path d="M6 17.5V6.5L18 17.5V6.5" stroke="white" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`


function initCardPreview(){
    if (window.lampaNextCardPreviewInitialized) return
    window.lampaNextCardPreviewInitialized = true

    const style = document.createElement('style')
    style.textContent = `
        .lampa-next-card-preview {
            position: fixed;
            z-index: 99999;
            display: flex;
            flex-direction: row;
            align-items: flex-start;
            width: 350px;
            height: 125px;
            min-height: 125px;
            max-height: 125px;
            padding: 10px;
            gap: 10px;
            box-sizing: border-box;
            color: #f7f8fb;
            background: rgba(20, 23, 30, .72);
            -webkit-backdrop-filter: blur(18px) saturate(155%);
            backdrop-filter: blur(18px) saturate(155%);
            border: 1px solid rgba(255,255,255,.2);
            border-radius: 14px;
            box-shadow: 0 14px 38px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.08);
            pointer-events: none;
            opacity: 0;
            visibility: hidden;
            transition: opacity .32s ease, visibility 0s linear .32s;
            font-family: "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;
            -webkit-font-smoothing: antialiased;
            text-rendering: optimizeLegibility;
        }
        .lampa-next-card-preview.is-visible {
            opacity: 1;
            visibility: visible;
            transition-delay: 0s;
        }
        .lampa-next-card-preview__poster {
            display: block;
            flex: 0 0 70px;
            width: 70px;
            height: 105px;
            object-fit: cover;
            border-radius: 5px;
            background: rgba(255,255,255,.08);
            opacity: 0;
            transition: opacity .55s ease;
        }
        .lampa-next-card-preview.is-visible .lampa-next-card-preview__poster.is-loaded {
            opacity: 1;
        }
        .lampa-next-card-preview__content {
            min-width: 0;
            min-height: 0;
            height: 100%;
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            align-items: stretch;
            overflow: hidden;
            opacity: 0;
            transform: translateY(5px);
            transition: opacity .42s ease, transform .42s ease;
        }
        .lampa-next-card-preview.is-visible .lampa-next-card-preview__content {
            opacity: 1;
            transform: translateY(0);
            transition-delay: .12s;
        }
        .lampa-next-card-preview__title {
            width: 100%;
            margin: 0 0 5px;
            font-size: 15px;
            line-height: 1.3;
            font-weight: 650;
            letter-spacing: -.15px;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }
        .lampa-next-card-preview__meta {
            display: flex;
            flex-wrap: wrap;
            align-items: flex-start;
            align-self: flex-start;
            gap: 4px;
            max-width: 100%;
            margin-bottom: 5px;
        }
        .lampa-next-card-preview__genre {
            display: inline-block;
            padding: 2px 6px;
            color: #fff;
            background: rgba(255,255,255,.14);
            border: 1px solid rgba(255,255,255,.2);
            border-radius: 5px;
            font-size: 11px;
            line-height: 1.35;
            font-weight: 600;
            letter-spacing: .1px;
            box-sizing: border-box;
        }
        .lampa-next-card-preview__rating {
            color: #f5c451;
            font-size: 11px;
            line-height: 1.3;
            font-weight: 700;
        }
        .lampa-next-card-preview__description {
            position: relative;
            flex: 0 0 auto;
            width: 100%;
            height: 45.675px;
            margin-top: 3px;
            color: #fff;
            font-size: 11px;
            line-height: 1.42;
            font-weight: 450;
            letter-spacing: .05px;
            overflow: hidden;
        }
        .lampa-next-card-preview__description-track {
            display: block;
            white-space: normal;
        }
        .lampa-next-card-preview__description-track.is-scrolling {
            animation: lampa-next-preview-scroll var(--scroll-duration) linear infinite;
            animation-delay: 1.8s;
        }
        .lampa-next-card-preview__description-line {
            display: block;
        }
        @keyframes lampa-next-preview-scroll {
            from { transform: translateY(0); }
            to { transform: translateY(calc(-1 * var(--scroll-distance))); }
        }
        @media (prefers-reduced-motion: reduce) {
            .lampa-next-card-preview,
            .lampa-next-card-preview__poster,
            .lampa-next-card-preview__content { transition: none; }
            .lampa-next-card-preview__description-track.is-scrolling { animation-delay: 0s; }
        }
    `
    document.head.appendChild(style)

    const preview = document.createElement('div')
    preview.className = 'lampa-next-card-preview'
    preview.innerHTML = '<img class="lampa-next-card-preview__poster" alt=""><div class="lampa-next-card-preview__content"><div class="lampa-next-card-preview__title"></div><div class="lampa-next-card-preview__meta"></div><div class="lampa-next-card-preview__rating"></div><div class="lampa-next-card-preview__description"></div></div>'
    document.body.appendChild(preview)

    const poster = preview.querySelector('.lampa-next-card-preview__poster')
    const title = preview.querySelector('.lampa-next-card-preview__title')
    const meta = preview.querySelector('.lampa-next-card-preview__meta')
    const rating = preview.querySelector('.lampa-next-card-preview__rating')
    const description = preview.querySelector('.lampa-next-card-preview__description')
    const descriptionTrack = document.createElement('div')
    descriptionTrack.className = 'lampa-next-card-preview__description-track'
    const descriptionLine = document.createElement('span')
    descriptionLine.className = 'lampa-next-card-preview__description-line'
    descriptionTrack.appendChild(descriptionLine)
    description.appendChild(descriptionTrack)

    let showTimer = null
    let activeCard = null
    let renderedCard = null
    let renderVersion = 0
    let currentPosterUrl = ''

    function hide(){
        clearTimeout(showTimer)
        activeCard = null
        preview.classList.remove('is-visible')
    }

    function getPoster(card){
        return card && (card.querySelector('.card__view') || card.querySelector('.card__img') || card)
    }

    function position(card){
        if(!card || !card.isConnected) return

        const posterElement = getPoster(card)
        if(!posterElement || !posterElement.isConnected) return

        const rect = posterElement.getBoundingClientRect()
        const width = preview.offsetWidth || 350
        const height = preview.offsetHeight || 190

        // Привязываем предпросмотр к обложке, не учитывая заголовок и подписи карточки.
        const left = rect.right - width / 2
        const top = rect.bottom - height / 2 - 24

        preview.style.left = left + 'px'
        preview.style.top = top + 'px'
    }

    function show(card){
        if (Lampa.Storage.get('lampa_next_card_preview', true) === false) {
            hide()
            return
        }
        if(!card || !card.isConnected || !card.classList.contains('card')) return
        if(card.classList.contains('card--category') || card.classList.contains('card--wide') || card.classList.contains('card--collection') || card.classList.contains('card--explorer')) {
            hide()
            return
        }

        clearTimeout(showTimer)
        if (activeCard === card && renderedCard === card && preview.classList.contains('is-visible')) {
            position(card)
            return
        }
        if(activeCard && activeCard !== card) {
            preview.classList.remove('is-visible')
        }
        activeCard = card

        showTimer = setTimeout(()=>{
            if(activeCard !== card || !card.isConnected) return

            const version = ++renderVersion
            const data = card.card_data || card.data || {}
            const image = card.querySelector('.card__img')
            const cardTitle = card.querySelector('.card__title')
            const genreElement = card.querySelector('.card__genre, .card__genres')
            const name = data.title || data.name || data.original_title || (cardTitle && cardTitle.textContent) || ''
            const genreSource = data.genres || data.genre_names || data.genre || data.genre_ids || ''
            const genreNames = {
                28: 'Боевик', 12: 'Приключения', 16: 'Мультфильм', 35: 'Комедия',
                80: 'Криминал', 99: 'Документальный', 18: 'Драма', 10751: 'Семейный',
                14: 'Фэнтези', 36: 'История', 27: 'Ужасы', 10402: 'Музыка',
                9648: 'Детектив', 10749: 'Мелодрама', 878: 'Фантастика',
                10770: 'Телевизионный фильм', 53: 'Триллер', 10752: 'Военный', 37: 'Вестерн',
                10759: 'Боевик и приключения', 10762: 'Детский', 10763: 'Новости',
                10764: 'Реалити-шоу', 10765: 'Фантастика и фэнтези',
                10766: 'Мыльная опера', 10767: 'Ток-шоу', 10768: 'Военный и политический'
            }
            const genreList = Array.isArray(genreSource)
                ? genreSource.map(item => {
                    if (typeof item === 'string') return item
                    if (typeof item === 'number') return genreNames[item] || ''
                    return item && (item.name || item.title || genreNames[item.id]) || ''
                }).filter(Boolean)
                : (typeof genreSource === 'string' ? genreSource.split(/[,|·]/).map(item => item.trim()).filter(Boolean) : [])
            const displayGenres = (genreList.length
                ? genreList
                : (genreElement && genreElement.textContent.trim()
                    ? genreElement.textContent.split(/[,|·]/).map(item => item.trim()).filter(Boolean)
                    : [])).slice(0, 3)

            title.textContent = name
            meta.replaceChildren()
            displayGenres.forEach(genre => {
                const chip = document.createElement('span')
                chip.className = 'lampa-next-card-preview__genre'
                chip.textContent = genre
                meta.appendChild(chip)
            })
            meta.style.display = displayGenres.length ? '' : 'none'
            rating.textContent = ''
            const descriptionText = data.overview || data.description || ''
            descriptionTrack.classList.remove('is-scrolling')
            descriptionTrack.style.removeProperty('--scroll-distance')
            descriptionTrack.style.removeProperty('--scroll-duration')
            while (descriptionTrack.children.length > 1) descriptionTrack.removeChild(descriptionTrack.lastChild)
            descriptionLine.textContent = descriptionText
            description.style.display = descriptionText ? '' : 'none'
            renderedCard = card
            requestAnimationFrame(()=>{
                if(version !== renderVersion || activeCard !== card || !descriptionText) return

                // Высота описания заполняет остаток высоты постера с учётом заголовка и жанров.
                const lineHeight = parseFloat(getComputedStyle(description).lineHeight) || 15.225
                const titleStyle = getComputedStyle(title)
                const metaStyle = getComputedStyle(meta)
                const titleSpace = title.offsetHeight + (parseFloat(titleStyle.marginBottom) || 0)
                const metaSpace = meta.offsetHeight + (parseFloat(metaStyle.marginBottom) || 0)
                const descriptionMargin = parseFloat(getComputedStyle(description).marginTop) || 0
                const availableHeight = Math.max(lineHeight, 105 - titleSpace - metaSpace - descriptionMargin)
                const visibleLines = Math.max(1, Math.floor(availableHeight / lineHeight))
                const viewportHeight = visibleLines * lineHeight
                description.style.height = viewportHeight + 'px'

                const overflow = descriptionLine.getBoundingClientRect().height - description.clientHeight
                if(overflow > 2){
                    const clone = descriptionLine.cloneNode(true)
                    clone.setAttribute('aria-hidden', 'true')
                    descriptionTrack.appendChild(clone)
                    const distance = descriptionLine.getBoundingClientRect().height
                    descriptionTrack.style.setProperty('--scroll-distance', distance + 'px')
                    descriptionTrack.style.setProperty('--scroll-duration', Math.max(12, distance / 3) + 's')
                    descriptionTrack.classList.add('is-scrolling')
                }
            })

            const posterPath = data.poster_path || data.poster || data.poster_url || data.cover || data.img || ''
            const backdropPath = data.backdrop_path || data.backdrop || data.still_path || data.backdrop_url || ''
            const toImageUrl = (value, size) => {
                if (!value || typeof value !== 'string') return ''
                if (/^https?:\/\//i.test(value)) return value
                if (value.charAt(0) === '/') return 'https://image.tmdb.org/t/p/' + size + value
                return ''
            }
            const imageUrl = image && (
                image.currentSrc ||
                image.getAttribute('src') ||
                image.getAttribute('data-src') ||
                image.getAttribute('data-original') ||
                ''
            )
            const backgroundImage = image ? (image.style.backgroundImage || getComputedStyle(image).backgroundImage || '') : ''
            const backgroundUrl = backgroundImage.match(/url\(["']?(.*?)["']?\)/i)
            const fallbackImage = imageUrl && !/img_load\.svg|placeholder/i.test(imageUrl)
                ? imageUrl
                : (backgroundUrl && backgroundUrl[1] ? backgroundUrl[1] : '')
            const nextPosterUrl = toImageUrl(posterPath, 'w342') || toImageUrl(backdropPath, 'w780') || fallbackImage || ''
            if (nextPosterUrl !== currentPosterUrl) {
                currentPosterUrl = nextPosterUrl
                poster.classList.remove('is-loaded')
                poster.onload = () => {
                    poster.style.display = ''
                    poster.classList.add('is-loaded')
                }
                poster.onerror = () => {
                    const fallback = fallbackImage && poster.src !== fallbackImage ? fallbackImage : ''
                    if (fallback) poster.src = fallback
                    else {
                        poster.style.display = 'none'
                        poster.classList.remove('is-loaded')
                    }
                }
                poster.style.display = 'none'
                if (nextPosterUrl) poster.src = nextPosterUrl
                else poster.removeAttribute('src')
            } else if (nextPosterUrl && poster.complete && poster.naturalWidth > 0) {
                poster.style.display = ''
                poster.classList.add('is-loaded')
            }

            position(card)
            preview.classList.add('is-visible')
        }, 380)
    }

    function bindCard(card){
        if(!card || card.lampaNextPreviewBound) return
        card.lampaNextPreviewBound = true

        // Lampa отправляет hover:focus непосредственно на активную карточку.
        // Обрабатываем каждую карточку отдельно, чтобы не брать первую карточку
        // из общей selector-обёртки при навигации стрелками.
        card.addEventListener('hover:focus', ()=>{
            show(card)
        })

        card.addEventListener('hover:hover', ()=>{
            show(card)
        })

        if(!card.lampaNextPreviewLeaveBound){
            card.lampaNextPreviewLeaveBound = true
            card.addEventListener('mouseleave', ()=>{
                if(activeCard === card) hide()
            })
        }
    }

    function bindSelector(elem){
        if(elem.classList.contains('card')){
            bindCard(elem)
            return
        }
        if(elem.lampaNextPreviewBound) return
        elem.lampaNextPreviewBound = true

        // Для нестандартных selector-обёрток определяем карточку по самому
        // событию, а не через querySelector('.card'), который всегда возвращает первую.
        function eventCard(event){
            const target = event.target
            return target && target.closest ? target.closest('.card') : null
        }

        elem.addEventListener('hover:focus', event=>{
            const card = eventCard(event)
            if(card) show(card)
            else hide()
        })

        elem.addEventListener('hover:hover', event=>{
            const card = eventCard(event)
            if(card) show(card)
        })
    }

    // Скрываем предпросмотр сразу при активации карточки: Lampa может оставить
    // предыдущую карточку в DOM во время перехода на страницу фильма.
    document.addEventListener('click', event=>{
        if(activeCard && event.target && event.target.closest && event.target.closest('.card')) hide()
    }, true)

    document.addEventListener('keydown', event=>{
        if(activeCard && (event.key === 'Enter' || event.key === ' ')) hide()
    }, true)

    document.querySelectorAll('.selector').forEach(bindSelector)
    document.querySelectorAll('.card').forEach(bindCard)

    const observer = new MutationObserver(mutations=>{
        mutations.forEach(mutation=>{
            mutation.addedNodes.forEach(node=>{
                if(node.nodeType !== 1) return
                if(node.matches && node.matches('.selector')) bindSelector(node)
                if(node.matches && node.matches('.card')) bindCard(node)
                if(node.querySelectorAll){
                    node.querySelectorAll('.selector').forEach(bindSelector)
                    node.querySelectorAll('.card').forEach(bindCard)
                }
            })
        })
    })
    observer.observe(document.body, {childList: true, subtree: true})

    window.addEventListener('resize', ()=>{
        if(activeCard && preview.classList.contains('is-visible')) position(activeCard)
    })
    // При прокрутке сохраняем привязку окна к активной карточке,
    // вместо того чтобы скрывать предпросмотр и терять точку привязки.
    let scrollFrame = null
    window.addEventListener('scroll', ()=>{
        if(!activeCard || !preview.classList.contains('is-visible')) return
        if(scrollFrame) cancelAnimationFrame(scrollFrame)
        scrollFrame = requestAnimationFrame(()=>{
            scrollFrame = null
            if(!activeCard || !activeCard.isConnected) {
                hide()
                return
            }

            const posterElement = getPoster(activeCard)
            if(!posterElement) {
                hide()
                return
            }
            const rect = posterElement.getBoundingClientRect()
            const outside = rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth
            if(outside) {
                hide()
                return
            }

            position(activeCard)
            preview.classList.add('is-visible')
        })
    }, true)
}


function init(){
    initCardPreview()

    Lampa.SettingsApi.addComponent({
        component,
        icon,
        first: true,
        name: 'Lampa Next'
    })


    // TorrServer GST открывается вложенным разделом из настроек Lampa Next.
    if (window.lampaDesktop && window.lampaDesktop.platform === 'win32' && window.lampaDesktop.arch === 'x64') {
        Lampa.SettingsApi.addParam({
            component,
            param: {
                name: 'lampa_next_torrserver_gst',
                type: 'button',
                layout: 'folder',
            },
            field: {
                name: 'TorrServer GST',
                description: 'Настройки TorrServer GST.'
            }
        })
    }

    // Вложенные разделы Lampa Next. Они не регистрируются как пункты главного меню.
    const sections = ['content', 'security', 'interface']
    if (window.lampaDesktop && window.lampaDesktop.platform === 'win32' && window.lampaDesktop.arch === 'x64') sections.push('updates')
    sections.push('about')

    sections.forEach(section => {
        const sections = {
            content: {
                name: 'Контент',
                description: 'Управление цензурой и отображением контента.'
            },
            security: {
                name: 'Безопасность',
                description: 'Настройки защиты и фильтрации сторонних плагинов.'
            },
            interface: {
                name: 'Интерфейс',
                description: 'Настройки внешнего вида и элементов интерфейса Lampa Next.'
            },
            updates: {
                name: 'Обновления',
                description: 'Текущая версия приложения и проверка обновлений.'
            },
            about: {
                name: 'О Lampa Next',
                description: 'Информация о проекте, авторах и сообществе Lampa.'
            }
        }

        Lampa.SettingsApi.addParam({
            component,
            param: {
                name: 'lampa_next_' + section,
                type: 'button',
                layout: 'folder'
            },
            field: sections[section]
        })
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_content',
        param: {
            name: 'lampa_next_content_title',
            type: 'title'
        },
        field: {
            name: 'Контент'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_security',
        param: {
            name: 'lampa_next_security_title',
            type: 'title'
        },
        field: {
            name: 'Безопасность'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_content',
        param: {
            name: 'lampa_next_show_adult',
            type: 'trigger',
            default: false
        },
        field: {
            name: 'Показывать контент 18+',
            description: 'Включая этот параметр, вы подтверждаете, что достигли 18 лет и самостоятельно несёте ответственность за просмотр данного контента.'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_content',
        param: {
            name: 'lampa_next_disable_lgbt',
            type: 'trigger',
            default: false
        },
        field: {
            name: 'Показывать ЛГБТ-контент',
            description: 'Включая этот параметр, вы самостоятельно несёте ответственность за просмотр и отображение данного контента.'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_security',
        param: {
            name: 'lampa_next_disable_blacklist',
            type: 'trigger',
            default: false
        },
        field: {
            name: 'Отключить чёрные списки',
            description: 'Включая этот параметр, вы самостоятельно несёте ответственность за использование сторонних плагинов и возможные последствия.'
        }
    })
    if (window.lampaDesktop && window.lampaDesktop.platform === 'win32') {
        Lampa.SettingsApi.addParam({
            component: 'lampa_next_interface',
            param: {
                name: 'titlebar_color',
                type: 'select',
                values: {
                    default: 'Стандартный',
                    blue: '#{settings_interface_card_focus_color_blue}',
                    cyan: '#{settings_interface_card_focus_color_cyan}',
                    purple: '#{settings_interface_card_focus_color_purple}',
                    green: '#{settings_interface_card_focus_color_green}',
                    orange: '#{settings_interface_card_focus_color_orange}',
                    pink: '#{settings_interface_card_focus_color_pink}',
                    red: '#{settings_interface_card_focus_color_red}'
                },
                default: 'default'
            },
            field: {
                name: 'Цвет панели заголовка',
                description: 'Изменяет цвет верхней панели окна Lampa Next.'
            }
        })
    }

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_interface',
        param: {
            name: 'lampa_next_card_preview',
            type: 'trigger',
            default: true
        },
        field: {
            name: 'Предпросмотр карточек',
            description: 'Показывать компактное окно с постером, жанрами и описанием при наведении или перемещении фокуса по карточкам.'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_interface',
        param: {
            name: 'card_focus_color',
            type: 'select',
            values: {
                white: '#{settings_interface_card_focus_color_white}',
                blue: '#{settings_interface_card_focus_color_blue}',
                cyan: '#{settings_interface_card_focus_color_cyan}',
                purple: '#{settings_interface_card_focus_color_purple}',
                green: '#{settings_interface_card_focus_color_green}',
                orange: '#{settings_interface_card_focus_color_orange}',
                pink: '#{settings_interface_card_focus_color_pink}',
                red: '#{settings_interface_card_focus_color_red}'
            },
            default: 'white'
        },
        field: {
            name: 'Цвет обводки карточек',
            description: 'Выберите цвет рамки у карточки при наведении или фокусе.'
        }
    })

}

init()
