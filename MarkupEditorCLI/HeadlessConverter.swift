//
//  HeadlessConverter.swift
//  MarkupEditorApp
//

import Foundation
import ArgumentParser

/// Runs the app's executable in its headless export mode, fed through pipes, so the app need not be running.
struct HeadlessConverter {

    /// What the `html` mode writes: the document body and its local image sources as the editor reports them.
    struct HTMLReply: Decodable {
        let html: String
        let srcs: [String]
        let css: String?
    }

    let executable: URL

    /// Uses the app at `appPath` when given, else the app this CLI is part of, which must be its version.
    init(appPath: String?) throws {
        let appURL: URL?
        if let appPath {
            appURL = URL(fileURLWithPath: appPath)
        } else {
            appURL = MarkupEditorCLI.appURL()
            if let appURL, let mismatch = MarkupEditorCLI.versionMismatch(of: appURL) {
                throw ValidationError(mismatch)
            }
        }
        guard let executable = appURL.flatMap({ Bundle(url: $0)?.executableURL }) else {
            throw ValidationError("MarkupEditor is not installed")
        }
        self.executable = executable
    }

    func html(fromMarkdown markdown: Data, styled: Bool = false) throws -> HTMLReply {
        try JSONDecoder().decode(HTMLReply.self, from: convert(markdown, arguments: [styled ? "styled-html" : "html"]))
    }

    private static let timeout: TimeInterval = 120

    /// Runs the executable with `input` on its standard input and returns what it writes to standard output.
    /// `arguments` follow the headless flag: a mode, and for a plugin the exporter's name.
    func convert(_ input: Data, arguments: [String]) throws -> Data {
        let process = Process()
        process.executableURL = executable
        process.arguments = ["--headless-export"] + arguments
        let stdin = Pipe(), stdout = Pipe(), stderr = Pipe()
        process.standardInput = stdin
        process.standardOutput = stdout
        process.standardError = stderr
        signal(SIGPIPE, SIG_IGN)
        try process.run()
        // A conversion that never completes (the app failing to load its editor) is stopped.
        nonisolated(unsafe) var timedOut = false
        let watchdog = DispatchWorkItem { timedOut = true; process.terminate() }
        DispatchQueue.global().asyncAfter(deadline: .now() + Self.timeout, execute: watchdog)
        defer { watchdog.cancel() }
        // Output and errors are read concurrently so a full pipe cannot stall the child.
        nonisolated(unsafe) var result = Data()
        nonisolated(unsafe) var errors = Data()
        let group = DispatchGroup()
        for (pipe, isOutput) in [(stdout, true), (stderr, false)] {
            group.enter()
            DispatchQueue.global().async {
                let data = pipe.fileHandleForReading.readDataToEndOfFile()
                if isOutput { result = data } else { errors = data }
                group.leave()
            }
        }
        try stdin.fileHandleForWriting.write(contentsOf: input)
        try stdin.fileHandleForWriting.close()
        group.wait()
        process.waitUntilExit()
        let messages = String(decoding: errors, as: UTF8.self)
        if !messages.isEmpty { FileHandle.standardError.write(Data(messages.utf8)) }
        if timedOut { throw ValidationError("The conversion did not finish within \(Int(Self.timeout)) seconds") }
        guard process.terminationStatus == 0 else {
            throw ExitCode(process.terminationStatus)
        }
        return result
    }
}
