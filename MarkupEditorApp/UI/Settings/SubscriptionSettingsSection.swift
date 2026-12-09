//
//  SubscriptionSettingsSection.swift
//  MarkupEditorApp
//

import SwiftUI
import AppKit
import MarkupEditorAppLib

/// Connection to a markupeditor.app account, whose subscription enables in-app updates.
struct SubscriptionSettingsSection: View {

    @State private var isConnecting = false

    private let model = SubscriptionModel.shared

    var body: some View {
        Group {
            switch model.state {
            case .unknown:
                LabeledContent("Account:") {
                    ProgressView()
                        .controlSize(.small)
                }
            case .disconnected, .awaitingCode:
                LabeledContent("Account:", value: "Not connected")
                LabeledContent("") {
                    Button("Connect…", action: connect)
                }
            case .expired(let email):
                LabeledContent("Account:", value: "Connection expired for \(email)")
                LabeledContent("") {
                    Button("Reconnect…", action: connect)
                }
            case .unavailable(let email):
                LabeledContent("Account:", value: "Couldn't reach markupeditor.app to confirm \(email)")
                LabeledContent("") {
                    HStack {
                        Button("Try Again", action: retry)
                        Button("Disconnect", action: disconnect)
                    }
                }
            case .connected(let member):
                LabeledContent("Account:", value: member.email)
                LabeledContent("Subscription:", value: member.isPaid ? "Active" : "None")
                LabeledContent("") {
                    HStack {
                        if !member.isPaid {
                            Button("Subscribe…", action: subscribe)
                        }
                        Button("Disconnect", action: disconnect)
                    }
                }
            }
            // The connect sheet shows its own errors while it is open.
            if let error = model.error, !isConnecting {
                LabeledContent("") {
                    Text(error.localizedDescription)
                        .font(.subheadline)
                        .foregroundStyle(.red)
                        .frame(width: 320, alignment: .leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            LabeledContent("") {
                Text("A paid markupeditor.app subscription lets this app install updates.")
                    .font(.subheadline)
                    .frame(width: 320, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.bottom, 8)
        }
        .disabled(model.isWorking)
        .sheet(isPresented: $isConnecting) {
            ConnectSubscriptionSheet()
        }
    }

    private func connect() {
        isConnecting = true
    }

    private func retry() {
        Task { await model.refresh() }
    }

    private func disconnect() {
        Task { await model.disconnect() }
    }

    private func subscribe() {
        if let url = URL(string: "https://www.markupeditor.app/downloads/") {
            NSWorkspace.shared.open(url)
        }
    }
}
