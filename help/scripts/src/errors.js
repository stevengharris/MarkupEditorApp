// A problem in the book's source. The message starts with `file:line:` so it can be shown as is.
export class BookError extends Error {
    constructor(file, line, message) {
        super(line ? `${file}:${line}: ${message}` : `${file}: ${message}`)
        this.name = 'BookError'
        this.file = file
        this.line = line
    }
}

// A tool or runtime the build needs is missing or unusable; the build exits 2 rather than 1.
export class PrerequisiteError extends Error {
    constructor(message) {
        super(message)
        this.name = 'PrerequisiteError'
    }
}
