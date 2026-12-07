const escapeXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// The bundle's Info.plist. Keys are written in sorted order so two builds give the same bytes.
export function infoPlist(values) {
    const rows = Object.keys(values).sort()
        .map(key => `\t<key>${escapeXml(key)}</key>\n\t<string>${escapeXml(values[key])}</string>`)
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${rows.join('\n')}
</dict>
</plist>
`
}
