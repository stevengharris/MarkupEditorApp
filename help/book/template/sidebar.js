// Builds the sidebar and the page keys from window.helpToc, which toc.js defines.
(function () {
    var root = document.body.getAttribute('data-root') || ''
    var toc = window.helpToc
    var nav = document.getElementById('sidebar')
    if (!toc || !nav) return
    var shown = location.href.split('#')[0]
    function address(href) { return new URL(root + href, location.href).href }
    function list(pages) {
        var ul = document.createElement('ul')
        pages.forEach(function (page) {
            var li = document.createElement('li')
            var a = document.createElement('a')
            a.href = root + page.href
            a.textContent = page.title
            if (address(page.href) === shown) a.setAttribute('aria-current', 'page')
            li.appendChild(a)
            ul.appendChild(li)
        })
        return ul
    }
    if (toc.pages.length) nav.appendChild(list(toc.pages))
    toc.sections.forEach(function (section) {
        var h = document.createElement('h2')
        h.textContent = section.title
        nav.appendChild(h)
        nav.appendChild(list(section.pages))
    })

    // Left and Right turn the page. Page Up and Page Down do too, once there is nothing left to scroll.
    var order = ['pages/index.html'].concat(toc.pages, ...toc.sections.map(function (section) { return section.pages }))
        .map(function (page) { return address(page.href || page) })
    var here = order.indexOf(shown)
    document.addEventListener('keydown', function (event) {
        if (here < 0 || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        var page = document.documentElement
        var wide = page.scrollWidth > window.innerWidth
        var step = 0
        if (event.key === 'ArrowRight' && !wide) step = 1
        else if (event.key === 'ArrowLeft' && !wide) step = -1
        else if (event.key === 'PageDown' && window.scrollY + window.innerHeight >= page.scrollHeight - 2) step = 1
        else if (event.key === 'PageUp' && window.scrollY <= 0) step = -1
        var target = order[here + step]
        if (!step || !target) return
        event.preventDefault()
        location.assign(target)
    })
})()
