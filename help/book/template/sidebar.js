// Builds the sidebar from window.helpToc, which toc.js defines.
(function () {
    var root = document.body.getAttribute('data-root') || ''
    var toc = window.helpToc
    var nav = document.getElementById('sidebar')
    if (!toc || !nav) return
    function list(pages) {
        var ul = document.createElement('ul')
        pages.forEach(function (page) {
            var li = document.createElement('li')
            var a = document.createElement('a')
            a.href = root + page.href
            a.textContent = page.title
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
})()
