//
//  Export.swift
//  MarkupEditorApp
//

import Foundation
import ArgumentParser
import MarkupEditorAppLib

/// `markup export`: convert a Markdown file to HTML, PDF or the format of an installed exporter plugin without
/// opening the app's UI. The app's executable does the conversion in a headless launch, fed through pipes, so the
/// app need not be running. The app reports which local images the document uses; this command embeds them,
/// using the same `ImageEmbedder` as the app's HTML export.
struct Export: AsyncParsableCommand {

    static let configuration = CommandConfiguration(
        commandName: "export",
        abstract: "Convert a Markdown file to HTML, PDF or the format of an installed exporter.",
        discussion: """
            HTML is the document body, with the front matter removed and list items written tight; \
            with --styled it is a complete page that carries the editor's styles. \
            Local images stay relative references by default (--images link); --images embed inlines those \
            in the input file's folder. A PDF or an exporter's file always has them embedded. \
            The format can also be the name or extension of an exporter plugin installed in the app, \
            such as docx or epub. With no --output, the result goes next to the input with \
            the extension of the format; use --output - for standard output. An existing output file \
            is not overwritten unless --force is given.
            """)

    enum Format: String {
        case html
        case pdf
    }

    /// What the format option names: a built-in format, or an installed exporter plugin.
    private enum Kind {
        case builtIn(Format)
        case plugin(InstalledExporter)

        var isHtml: Bool {
            if case .builtIn(.html) = self { return true }
            return false
        }

        var fileExtension: String {
            switch self {
            case .builtIn(let format): format.rawValue
            case .plugin(let exporter): exporter.ext
            }
        }
    }

    @Option(name: [.short, .long], help: "The output format: html, pdf, or the name or extension of an installed exporter, such as docx or epub.")
    var format: String

    enum Images: String, ExpressibleByArgument, CaseIterable {
        case link
        case embed
    }

    @Option(name: .long, help: "For HTML: leave local images as relative references (link) or embed them as data URIs (embed). A PDF or an exporter's file always has them embedded.")
    var images: Images = .link

    @Flag(name: .long, help: "For HTML: write a complete page with the editor's styles, as the document looks in the editor, instead of only the body.")
    var styled = false

    @Option(name: [.short, .long], help: "Where to write the result. Use - for standard output.")
    var output: String?

    @Flag(name: .long, help: "Overwrite the output file if it exists.")
    var force = false

    @Option(name: .long, help: "Path of the MarkupEditor app to convert with. Defaults to the app this CLI is part of.")
    var app: String?

    @Argument(help: "The Markdown file to convert.")
    var filename: String

    func run() async throws {
        guard let input = FileManager.default.contents(atPath: filename) else {
            throw ValidationError("Cannot read \(filename)")
        }
        let converter = try HeadlessConverter(appPath: app)
        let kind = try resolveKind(with: converter)
        if styled, !kind.isHtml { throw ValidationError("--styled applies only to the html format") }
        let destination = output == "-" ? nil : (output.map { URL(fileURLWithPath: $0) }
            ?? URL(fileURLWithPath: filename).deletingPathExtension().appendingPathExtension(kind.fileExtension))
        if let destination {
            let input = URL(fileURLWithPath: filename).resolvingSymlinksInPath().standardizedFileURL
            if destination.resolvingSymlinksInPath().standardizedFileURL == input {
                throw ValidationError("The output would overwrite the input file \(filename)")
            }
            if !force, FileManager.default.fileExists(atPath: destination.path) {
                throw ValidationError("\(destination.path) already exists; use --force to overwrite it")
            }
        }
        let reply = try converter.html(fromMarkdown: input, styled: styled)
        let folder = URL(fileURLWithPath: filename).deletingLastPathComponent()
        var embed = images == .embed
        if case .builtIn(.pdf) = kind { embed = true }
        if case .plugin = kind { embed = true }
        var html = reply.html
        if embed {
            let embedded = ImageEmbedder.embed(reply.srcs, in: reply.html, baseURL: folder)
            html = embedded.html
            for src in embedded.skipped {
                FileHandle.standardError.write(Data("Warning: \(src) was not embedded; it is missing, not an image, or outside \(folder.path)\n".utf8))
            }
        }
        let result: Data
        switch kind {
        case .builtIn(.html):
            if styled, let css = reply.css {
                let title = URL(fileURLWithPath: filename).deletingPathExtension().lastPathComponent
                result = Data(StyledPage.make(body: html, css: css, title: title).utf8)
            } else {
                result = Data(html.utf8)
            }
        case .builtIn(.pdf): result = try converter.convert(Data(html.utf8), arguments: ["pdf"])
        case .plugin(let exporter): result = try converter.convert(Data(html.utf8), arguments: ["plugin", exporter.name])
        }
        if let destination {
            try result.write(to: destination)
        } else {
            try FileHandle.standardOutput.write(contentsOf: result)
        }
    }

    /// The built-in format or installed exporter that `format` names. An exporter is looked up through the app, which
    /// is the only one that knows what is installed.
    private func resolveKind(with converter: HeadlessConverter) throws -> Kind {
        if let builtIn = Format(rawValue: format.lowercased()) { return .builtIn(builtIn) }
        let list = try converter.convert(Data(), arguments: ["list"])
        let installed = try JSONDecoder().decode([InstalledExporter].self, from: list)
        guard let exporter = InstalledExporter.find(format, in: installed) else {
            throw ValidationError(InstalledExporter.notInstalledMessage(format, installed: installed))
        }
        return .plugin(exporter)
    }
}
